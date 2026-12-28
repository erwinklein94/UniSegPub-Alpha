import { criarPainelHotmart } from './admin-hotmart.js?v=20261228painel1';
import { FUSO, DIAS_SEMANA, INICIO_CLIQUES, LUGARES_CLIQUE, diaSP, somarDias, criarPeriodo, separarCliques, agregarAcessos, agregarCliques, agruparAssuntos, compararPaginas, carregarRegistros, linkPagina, tituloPagina, identificarProdutos, semAcento, escapar, gerarCSV } from './admin-analytics.js?v=20261228painel1';
import { frasesDoPeriodo, movimento, mudancaRelevante, situacaoConcursos } from './admin-resumo.js?v=20261228painel1';
import { graficoColunas, graficoLinhas, barras } from './admin-graficos.js?v=20261228painel1';
import { simularAdSense } from './admin-adsense.js';
import { SUPABASE_URL, CHAVE, sessaoSalva, encerrarSessao, entrar } from './admin-sessao.js?v=20261228rev1';

const $ = seletor => document.querySelector(seletor);
const fmt = n => Number(n || 0).toLocaleString('pt-BR');
const decimal = n => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const fmtDia = iso => iso.split('-').reverse().join('/');
const diaMes = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const plural = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`;
let periodo = criarPeriodo(somarDias(diaSP(), -29), diaSP());
let dadosAtuais = null, dadosAnteriores = null, cliques = null, cliquesAnteriores = null;
let nomes = new Map(), metrica = 'visitantes', ordem = 'total', paginaRanking = 0;
let controle = null, versao = 0;
const nomeProduto = id => nomes.get(id) || id.replace(/^loja:/, '').replace(':', ' ');

const painelHotmart = criarPainelHotmart(sessaoSalva, ({ estado, vendas = 0, comissao = '', detalhe = '' }) => {
  $('#tile-comissao').textContent = estado === 'ok' ? comissao || 'R$ 0,00' : '—';
  $('#tile-vendas').textContent = estado === 'ok' ? plural(vendas, 'venda', 'vendas') : estado === 'conferindo' ? 'Conferindo…' : 'Sem conexão';
  $('#tile-comissao-detalhe').textContent = detalhe;
});

function sair(mensagem = '') {
  painelHotmart.limpar();
  controle?.abort();
  versao++;
  encerrarSessao();
  dadosAtuais = dadosAnteriores = cliques = cliquesAnteriores = null;
  $('#conteudo-painel').hidden = true;
  $('#tela-dashboard').hidden = true;
  $('#tela-login').hidden = false;
  $('#login-senha').value = '';
  $('#login-erro').textContent = mensagem;
}

async function api(caminho, headers, signal) {
  const s = sessaoSalva();
  if (!s) { sair('Sua sessão expirou. Entre novamente.'); throw new Error('Sessão expirada.'); }
  const resposta = await fetch(SUPABASE_URL + '/rest/v1/' + caminho, {
    headers: { apikey: CHAVE, Authorization: 'Bearer ' + s.token, Accept: 'application/json', ...headers }, signal, cache: 'no-store'
  });
  if (resposta.status === 401) { sair('Sua sessão expirou. Entre novamente.'); throw new Error('Sessão expirada.'); }
  if (!resposta.ok) throw new Error(resposta.status === 403 ? 'Sua conta não tem permissão para consultar os acessos.' : 'Falha na consulta dos acessos (HTTP ' + resposta.status + '). Tente novamente.');
  return resposta;
}

$('#form-login').addEventListener('submit', async evento => {
  evento.preventDefault();
  $('#login-erro').textContent = '';
  $('#login-botao').disabled = true;
  try {
    await entrar($('#login-email').value, $('#login-senha').value);
    try { localStorage.setItem('usp_nao_contar', '1'); } catch { /* Armazenamento opcional. */ }
    $('#login-senha').value = '';
    if (new URLSearchParams(location.search).get('retorno') === 'analytics') location.assign('admin-google-analytics.html');
    else abrirPainel();
  } catch (e) {
    $('#login-erro').textContent = e.message || 'Não foi possível conectar. Tente novamente.';
  } finally { $('#login-botao').disabled = false; }
});
$('#botao-sair').addEventListener('click', () => sair());
$('#botao-tema').addEventListener('click', () => {
  const tema = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = tema;
  document.documentElement.style.colorScheme = tema;
  try { localStorage.setItem('theme', tema); } catch { /* Tema continua funcional. */ }
});

function sincronizarFiltro(rapido = null) {
  $('#data-inicio').value = periodo.inicio;
  $('#data-fim').value = periodo.fim;
  $('#data-inicio').max = $('#data-fim').max = diaSP();
  document.querySelectorAll('[data-periodo]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.periodo) === rapido)));
  $('#periodo-legenda').textContent = periodo.dias === 1 ? fmtDia(periodo.inicio) : `${fmtDia(periodo.inicio)} a ${fmtDia(periodo.fim)}`;
  $('#comparacao-legenda').textContent = `Comparado com ${periodo.dias === 1 ? fmtDia(periodo.anteriorInicio) : fmtDia(periodo.anteriorInicio) + ' a ' + fmtDia(periodo.anteriorFim)}${periodo.fim === diaSP() ? '. Hoje ainda está incompleto.' : '.'}`;
  $('#erro-periodo').hidden = true;
}

document.querySelectorAll('[data-periodo]').forEach(botao => botao.addEventListener('click', () => {
  const dias = Number(botao.dataset.periodo);
  periodo = criarPeriodo(somarDias(diaSP(), 1 - dias), diaSP());
  sincronizarFiltro(dias);
  atualizar();
}));
$('#form-periodo').addEventListener('submit', evento => {
  evento.preventDefault();
  try {
    periodo = criarPeriodo($('#data-inicio').value, $('#data-fim').value);
    sincronizarFiltro();
    atualizar();
  } catch (e) {
    $('#erro-periodo').textContent = e.message;
    $('#erro-periodo').hidden = false;
  }
});
$('#botao-atualizar').addEventListener('click', () => atualizar());
$('#botao-tentar').addEventListener('click', () => atualizar());

async function atualizar() {
  controle?.abort();
  controle = new AbortController();
  const { signal } = controle;
  const minhaVersao = ++versao;
  const selecionado = { ...periodo };
  painelHotmart.atualizar(selecionado);
  mostrarConcursos();
  const primeiraVez = $('#conteudo-painel').hidden;
  $('#conteudo-painel').setAttribute('aria-busy', 'true');
  $('#erro-painel').hidden = true;
  $('#estado-painel').hidden = !primeiraVez;
  $('#estado-painel').textContent = 'Carregando os dados do período…';
  $('#botao-exportar').disabled = true;
  try {
    const buscar = (caminho, headers) => api(caminho, headers, signal);
    const [registros] = await Promise.all([
      carregarRegistros(buscar, selecionado, new Date(), quantidade => {
        if (minhaVersao === versao) $('#estado-painel').textContent = `Consultando as visitas… ${fmt(quantidade)} registros.`;
      }), carregarNomes(buscar)]);
    if (signal.aborted || minhaVersao !== versao) return;
    const separados = separarCliques(registros), { inicio, fim, anteriorInicio, anteriorFim } = selecionado;
    dadosAtuais = agregarAcessos(separados.acessos, inicio, fim);
    dadosAnteriores = agregarAcessos(separados.acessos, anteriorInicio, anteriorFim);
    cliques = agregarCliques(separados.cliques, separados.acessos, inicio, fim);
    cliquesAnteriores = agregarCliques(separados.cliques, separados.acessos, anteriorInicio, anteriorFim);
    $('#conteudo-painel').hidden = false;
    renderizar();
    $('#conteudo-painel').setAttribute('aria-busy', 'false');
    $('#botao-exportar').disabled = false;
    $('#ultima-atualizacao').textContent = 'Atualizado em ' + new Date().toLocaleString('pt-BR', { timeZone: FUSO });
  } catch (e) {
    if (signal.aborted || minhaVersao !== versao) return;
    // Número antigo com o período novo no topo enganaria: some até a consulta dar certo.
    dadosAtuais = dadosAnteriores = null;
    $('#conteudo-painel').hidden = true;
    $('#erro-detalhe').textContent = e.message || 'Verifique sua conexão e tente novamente.';
    $('#erro-painel').hidden = false;
  } finally {
    if (minhaVersao === versao) $('#estado-painel').hidden = true;
  }
}

/* Sem o catálogo o painel continua: os produtos aparecem pelo código. */
async function carregarNomes(buscar) {
  if (nomes.size) return;
  try {
    const catalogo = (await (await buscar('datasets?chave=eq.UNISEGPUB_PRODUTOS&select=conteudo')).json())[0]?.conteudo;
    nomes = identificarProdutos(window.UNISEGPUB_LINKS_PRODUTOS?.completar(catalogo) || catalogo);
  } catch { /* Nome é complemento. */ }
}

async function mostrarConcursos() {
  try {
    const resposta = await fetch('data/concursos/destaques.json', { cache: 'no-cache' });
    if (!resposta.ok) throw new Error();
    const s = situacaoConcursos(await resposta.json());
    const quando = s.dias <= 0 ? 'hoje' : s.dias === 1 ? 'ontem' : `há ${s.dias} dias`;
    $('#concursos-revisao').textContent = `${s.total} concursos, conferidos pela última vez em ${fmtDia(s.revisadoEm)} (${quando}). ${s.atrasada ? 'Passou de 14 dias: o site avisa ao visitante que a informação está a conferir.' : 'A revisão automática abre toda segunda e refaz a conferência a cada duas semanas.'}`;
    $('#concursos-situacao').hidden = false;
    $('#concursos-situacao').textContent = s.atrasada ? 'Revisão atrasada' : 'Em dia';
    $('#concursos-situacao').className = 'etiqueta ' + (s.atrasada ? 'atencao' : 'bom');
    $('#concursos-prazos').innerHTML = s.proximos.slice(0, 5).map(p => `<li><time>${new Date(p.instante).toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' })}</time><span><a href="${escapar(p.pagina)}">${escapar(p.nome)}</a><small>${p.texto} ${p.faltam <= 1 ? 'em menos de 1 dia' : `em ${p.faltam} dias`}</small></span></li>`).join('') || '<li class="sem-dados">Nenhum prazo de inscrição pela frente.</li>';
  } catch {
    $('#concursos-revisao').textContent = 'Não foi possível ler a lista de concursos agora.';
    $('#concursos-situacao').hidden = true;
  }
}

function variacao(id, atual, anterior) {
  const elemento = $(id), rumo = movimento(atual, anterior);
  elemento.className = 'variacao';
  if (rumo && rumo.direcao !== 'estável') elemento.classList.add(rumo.direcao === 'subiu' ? 'positiva' : 'negativa');
  elemento.textContent = !rumo ? 'Poucos dados' : rumo.direcao === 'estável' ? 'Estável' : `${rumo.direcao === 'subiu' ? '↗ +' : '↘ −'}${decimal(Math.abs(rumo.variacao))}%`;
}

function renderizar() {
  const d = dadosAtuais, a = dadosAnteriores;
  $('#tile-total').textContent = fmt(d.total);
  $('#tile-visitantes').textContent = fmt(d.visitantes);
  $('#tile-visitantes-detalhe').textContent = `Antes: ${fmt(a.visitantes)}`;
  $('#tile-total-detalhe').textContent = `Antes: ${fmt(a.total)}${d.visitantes ? ` · ${decimal(d.profundidade)} por visita` : ''}`;
  variacao('#delta-total', d.total, a.total);
  variacao('#delta-visitantes', d.visitantes, a.visitantes);
  $('#tile-cliques').textContent = cliques ? fmt(cliques.total) : '—';
  const comparavel = cliquesAnteriores && !cliquesAnteriores.parcial;
  $('#tile-cliques-detalhe').textContent = !cliques ? 'Ainda não eram contados nestas datas' : `${comparavel ? `Antes: ${fmt(cliquesAnteriores.total)} · ` : ''}${decimal(cliques.taxa * 100)}% das visitas`;
  if (comparavel) variacao('#delta-cliques', cliques.total, cliquesAnteriores.total);
  else { $('#delta-cliques').className = 'variacao'; $('#delta-cliques').textContent = 'Desde ' + fmtDia(INICIO_CLIQUES); }

  $('#frases').innerHTML = frasesDoPeriodo({ atual: d, anterior: a, cliques, periodo, hoje: diaSP(), nomeProduto })
    .map(f => `<li class="${f.tom}"><strong>${escapar(f.titulo)}</strong><span>${escapar(f.texto)}</span></li>`).join('');
  renderizarEvolucao();
  $('#tabela-dias').innerHTML = d.dias.slice().reverse().map(l => `<tr><td>${fmtDia(l.dia)}</td><td>${fmt(l.visitantes)}</td><td>${fmt(l.total)}</td><td>${l.dia < INICIO_CLIQUES ? '—' : fmt(cliques?.dias[l.dia])}</td></tr>`).join('');

  $('#nota-produtos').textContent = !cliques ? `A contagem de cliques começou em ${fmtDia(INICIO_CLIQUES)}.` : cliques.parcial ? `Cliques contados desde ${fmtDia(cliques.de)}.` : 'Vezes que o link da loja foi aberto.';
  const semClique = cliques ? 'Nenhum clique em produto no período.' : 'Sem contagem nestas datas.';
  barras('#lista-produtos', (cliques?.produtos || []).slice(0, 8).map(p => ({ nome: nomeProduto(p.chave), valor: p.total, detalhe: 'Mais aberto em ' + tituloPagina(p.pagina) })), semClique);
  barras('#lista-paginas-clique', (cliques?.paginas || []).slice(0, 5).map(p => ({ nome: tituloPagina(p.chave), valor: p.total })), semClique);
  barras('#lista-lugares', (cliques?.lugares || []).slice(0, 5).map(p => ({ nome: LUGARES_CLIQUE[p.chave], valor: p.total })), '');

  const comparadas = compararPaginas(d, a), total = soma => soma ? soma : 1;
  barras('#lista-assuntos', agruparAssuntos(comparadas).filter(g => g.total).map(g => ({ nome: g.nome, valor: g.total, detalhe: `${decimal(g.total / total(d.total) * 100)}% do total · antes ${fmt(g.anterior)}` })), 'Nenhuma página vista no período.');
  const principais = d.origens.slice(0, 6), resto = d.origens.slice(6).reduce((s, o) => s + o.sessoes, 0);
  barras('#lista-origens', [...principais, ...(resto ? [{ origem: 'Outros sites', sessoes: resto }] : [])].map(o => ({ nome: o.origem, valor: o.sessoes, detalhe: decimal(o.sessoes / total(d.visitantes) * 100) + '% das visitas' })), 'Nenhuma visita identificada no período.');

  const hora = d.horas.indexOf(Math.max(...d.horas)), ordemSemana = [1, 2, 3, 4, 5, 6, 0];
  const melhorDia = d.semana.indexOf(Math.max(...d.semana));
  $('#nota-horas').textContent = d.total ? `Mais movimento entre ${hora}h e ${hora + 1}h.` : '';
  $('#nota-semana').textContent = d.total ? `${DIAS_SEMANA[melhorDia]} teve mais páginas vistas.` : '';
  $('#tabela-horas').innerHTML = d.horas.map((v, i) => `<tr><td>${String(i).padStart(2, '0')}:00</td><td>${fmt(v)}</td></tr>`).join('');
  $('#tabela-semana').innerHTML = ordemSemana.map(i => `<tr><td>${DIAS_SEMANA[i]}</td><td>${fmt(d.semana[i])}</td></tr>`).join('');
  desenharColunas = () => {
    graficoColunas('#grafico-horas', d.horas.map((v, i) => ({ rotulo: i + 'h', mostrar: i % 4 === 0, valor: v, texto: `${i}h: ${plural(v, 'página vista', 'páginas vistas')}` })), 'Páginas vistas por hora de Brasília');
    graficoColunas('#grafico-semana', ordemSemana.map(i => ({ rotulo: DIAS_SEMANA[i].slice(0, 3), mostrar: true, valor: d.semana[i], texto: `${DIAS_SEMANA[i]}: ${plural(d.semana[i], 'página vista', 'páginas vistas')}` })), 'Páginas vistas por dia da semana');
  };
  desenharColunas();
  paginaRanking = 0;
  renderizarPaginas();
  renderizarSimulador();
}
let desenharColunas = () => {};

function renderizarEvolucao() {
  if (!dadosAtuais) return;
  const rotulo = { visitantes: 'visitas', total: 'páginas vistas', cliques: 'cliques' }[metrica], semCliques = metrica === 'cliques';
  const valor = (linha, fonte) => !semCliques ? linha[metrica] : linha.dia < INICIO_CLIQUES ? null : fonte?.dias[linha.dia] || 0;
  const pontos = dadosAtuais.dias.map((l, i) => ({ rotulo: diaMes(l.dia), nome: fmtDia(l.dia), valor: valor(l, cliques), anterior: valor(dadosAnteriores.dias[i], cliquesAnteriores), nomeAnterior: fmtDia(dadosAnteriores.dias[i].dia) }));
  const comAnterior = pontos.some(p => p.anterior !== null) && pontos.length > 1;
  $('#subtitulo-dias').textContent = pontos.length > 1 ? `Total de ${rotulo} em cada dia.` : 'Escolha 7 dias ou mais para ver a linha do tempo.';
  graficoLinhas('#grafico-dias', pontos, { rotulo, parcial: periodo.fim === diaSP(), vazio: semCliques && !cliques ? `A contagem de cliques começou em ${fmtDia(INICIO_CLIQUES)}.` : `Nenhum registro de ${rotulo} nestas datas.` });
  $('#legenda-dias').hidden = !comAnterior || !$('#grafico-dias svg');
}
document.querySelectorAll('[data-metrica]').forEach(b => b.addEventListener('click', () => {
  metrica = b.dataset.metrica;
  document.querySelectorAll('[data-metrica]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
  renderizarEvolucao();
}));
let largura = innerWidth;
addEventListener('resize', () => { if (innerWidth !== largura && dadosAtuais) { largura = innerWidth; renderizarEvolucao(); desenharColunas(); } });

function renderizarPaginas() {
  if (!dadosAtuais) return;
  const busca = semAcento($('#busca-pagina').value.trim());
  const lista = compararPaginas(dadosAtuais, dadosAnteriores)
    .filter(p => (ordem === 'subiram' ? p.diferenca > 0 : ordem === 'cairam' ? p.diferenca < 0 : p.total > 0) && semAcento(`${tituloPagina(p.pagina)} ${p.pagina}`).includes(busca))
    .sort((a, b) => ordem === 'total' ? b.total - a.total || a.pagina.localeCompare(b.pagina) : ordem === 'subiram' ? b.diferenca - a.diferenca : a.diferenca - b.diferenca);
  const quantidade = 10, totalPaginas = Math.max(1, Math.ceil(lista.length / quantidade));
  paginaRanking = Math.max(0, Math.min(paginaRanking, totalPaginas - 1));
  const inicio = paginaRanking * quantidade, porPagina = new Map(cliques?.paginas.map(p => [p.chave, p.total]));
  // Cor só quando a mudança pesa; diferença de uma ou duas visitas fica neutra.
  const mudanca = p => `<span class="variacao ${!mudancaRelevante(p) ? '' : p.diferenca > 0 ? 'positiva' : 'negativa'}">${!p.anterior ? 'nova' : !p.diferenca ? 'igual' : (p.diferenca > 0 ? '+' : '−') + fmt(Math.abs(p.diferenca))}</span>`;
  $('#tabela-paginas').innerHTML = lista.slice(inicio, inicio + quantidade).map(p => `<tr><td>${linkPagina(p.pagina)}<small>${decimal(p.total / (dadosAtuais.total || 1) * 100)}% do total</small></td><td><strong>${fmt(p.total)}</strong></td><td>${mudanca(p)}</td><td>${cliques ? fmt(porPagina.get(p.pagina)) : '—'}</td></tr>`).join('')
    || `<tr><td colspan="4" class="sem-dados">${busca ? 'Nenhuma página encontrada para esta busca.' : ordem === 'subiram' ? 'Nenhuma página cresceu no período.' : ordem === 'cairam' ? 'Nenhuma página caiu no período.' : 'Nenhuma página vista no período.'}</td></tr>`;
  $('#paginas-contagem').textContent = lista.length ? `${inicio + 1} a ${Math.min(inicio + quantidade, lista.length)} de ${fmt(lista.length)}` : '';
  $('#paginas-paginacao').textContent = `${paginaRanking + 1} / ${totalPaginas}`;
  $('#paginas-anterior').disabled = paginaRanking === 0;
  $('#paginas-proxima').disabled = paginaRanking + 1 >= totalPaginas;
}

const moeda = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function renderizarSimulador() {
  if (!dadosAtuais) return;
  $('#adsense-base').textContent = `Usa as ${fmt(dadosAtuais.total)} páginas vistas de ${fmtDia(periodo.inicio)} a ${fmtDia(periodo.fim)}.`;
  const parametros = {
    acessos: dadosAtuais.total, dias: periodo.dias,
    rpm: $('#adsense-rpm').valueAsNumber,
    percentualMonetizado: $('#adsense-percentual').valueAsNumber,
    ctr: $('#adsense-ctr').valueAsNumber
  };
  try {
    const s = simularAdSense(parametros);
    $('#adsense-receita').textContent = moeda(s.receita);
    $('#adsense-diaria').textContent = moeda(s.diaria);
    $('#adsense-projecao').textContent = moeda(s.projecao30);
    $('#adsense-paginas').textContent = decimal(s.paginas);
    $('#adsense-cliques').textContent = decimal(s.cliques);
    $('#adsense-formula').textContent = `${decimal(s.paginas)} páginas × ${moeda(parametros.rpm)} ÷ 1.000`;
    $('#adsense-cenarios').innerHTML = [2, 5, 10].map(rpm => {
      const cenario = simularAdSense({ ...parametros, rpm });
      return `<tr><td>${moeda(rpm)}</td><td>${moeda(cenario.receita)}</td><td>${moeda(cenario.projecao30)}</td></tr>`;
    }).join('');
    $('#adsense-erro').hidden = true;
  } catch (e) {
    for (const id of ['receita', 'diaria', 'projecao', 'paginas', 'cliques']) $('#adsense-' + id).textContent = '—';
    $('#adsense-formula').textContent = '';
    $('#adsense-cenarios').replaceChildren();
    $('#adsense-erro').textContent = e.message;
    $('#adsense-erro').hidden = false;
  }
  for (const input of $('#form-adsense').querySelectorAll('input')) {
    input.setAttribute('aria-invalid', String(!input.validity.valid));
  }
}
$('#form-adsense').addEventListener('input', renderizarSimulador);
$('#form-adsense').addEventListener('submit', evento => { evento.preventDefault(); renderizarSimulador(); });
$('#busca-pagina').addEventListener('input', () => { paginaRanking = 0; renderizarPaginas(); });
document.querySelectorAll('[data-ordem]').forEach(b => b.addEventListener('click', () => {
  ordem = b.dataset.ordem;
  document.querySelectorAll('[data-ordem]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
  paginaRanking = 0;
  renderizarPaginas();
}));
$('#paginas-anterior').addEventListener('click', () => { paginaRanking--; renderizarPaginas(); });
$('#paginas-proxima').addEventListener('click', () => { paginaRanking++; renderizarPaginas(); });
$('#botao-exportar').addEventListener('click', () => {
  if (!dadosAtuais || !dadosAnteriores) return;
  const url = URL.createObjectURL(new Blob([gerarCSV(dadosAtuais, dadosAnteriores, periodo, cliques, nomeProduto)], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `audiencia-${periodo.inicio}-a-${periodo.fim}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

function abrirPainel() {
  try { localStorage.setItem('usp_nao_contar', '1'); } catch { /* Preserva exclusão do administrador quando possível. */ }
  $('#tela-login').hidden = true;
  $('#tela-dashboard').hidden = false;
  sincronizarFiltro(30);
  atualizar();
}
if (sessaoSalva()) {
  if (new URLSearchParams(location.search).get('retorno') === 'analytics') location.assign('admin-google-analytics.html');
  else abrirPainel();
}
