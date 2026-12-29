import { diaSP, somarDias, criarPeriodo, linkPagina } from './admin-analytics.js?v=20261228painel1';
import { movimento, mudancaRelevante } from './admin-resumo.js?v=20261228painel1';
import { graficoLinhas, barras } from './admin-graficos.js?v=20261228painel1';
import { CANAIS, compararPaginasGoogle, nomeCanal, nomePais, preencherDias } from './admin-google-analytics-modelo.js?v=20261228painel1';
import { SUPABASE_URL as BASE, CHAVE, sessaoSalva as sessao, encerrarSessao } from './admin-sessao.js?v=20261229login1';

const $ = s => document.querySelector(s);
const fmt = n => Number(n || 0).toLocaleString('pt-BR');
const decimal = n => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const data = d => d.split('-').reverse().join('/');
const dataGoogle = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const FILTROS = ['dispositivo', 'pais', 'canal', 'pagina'];
let dias = null, diasAntes = null, metrica = 'activeUsers', controlador = null, versao = 0;

function exigirLogin() {
  controlador?.abort(); versao++; dias = diasAntes = null;
  $('#ga-resultados').hidden = true; $('#ga-config').hidden = true;
  $('#ga-dashboard').hidden = true; $('#ga-login').hidden = false;
  for (const id of ['ga-diario', 'ga-dias-linhas', 'ga-canais', 'ga-paises', 'ga-paginas-linhas']) $('#' + id).replaceChildren();
}
function mensagem(texto, erro = false) { $('#ga-status').hidden = !texto; $('#ga-status').textContent = texto; $('#ga-status').classList.toggle('erro', erro); }
function periodoRapido(quantos) {
  $('#ga-inicio').value = somarDias(diaSP(), 1 - quantos); $('#ga-fim').value = diaSP();
  marcarPeriodo(quantos);
}
function marcarPeriodo(quantos) { document.querySelectorAll('[data-ga-dias]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.gaDias) === quantos))); }

async function consultar(filtros, token, signal) {
  const r = await fetch(BASE + '/functions/v1/google-analytics?' + new URLSearchParams(filtros), { headers: { apikey: CHAVE, Authorization: 'Bearer ' + token }, signal, cache: 'no-store' });
  const dados = await r.json();
  if (!r.ok) throw Object.assign(Error(dados.erro || 'Não foi possível consultar o Google Analytics.'), { status: r.status, codigo: dados.codigo });
  return dados;
}

function comparar(id, atual, antes) {
  const chip = $('#ga-delta-' + id), rumo = antes === null ? null : movimento(atual, antes);
  chip.hidden = antes === null;
  chip.className = 'variacao' + (!rumo || rumo.direcao === 'estável' ? '' : rumo.direcao === 'subiu' ? ' positiva' : ' negativa');
  chip.textContent = !rumo ? 'Poucos dados' : rumo.direcao === 'estável' ? 'Estável' : `${rumo.direcao === 'subiu' ? '↗ +' : '↘ −'}${decimal(Math.abs(rumo.variacao))}%`;
  $('#ga-antes-' + id).textContent = antes === null ? '' : 'Antes: ' + fmt(antes);
}
function desenharDias() {
  if (!dias) return;
  const rotulo = { activeUsers: 'pessoas', sessions: 'visitas', screenPageViews: 'páginas vistas' }[metrica];
  const pontos = dias.map((l, i) => ({ rotulo: dataGoogle(l.date).slice(0, 5), nome: dataGoogle(l.date), valor: l[metrica], anterior: diasAntes ? diasAntes[i][metrica] : null, nomeAnterior: diasAntes ? dataGoogle(diasAntes[i].date) : '' }));
  graficoLinhas('#ga-diario', pontos, { rotulo, parcial: dias.at(-1).date === diaSP().replaceAll('-', ''), vazio: 'Nenhum dado para estes filtros.' });
  $('#ga-legenda').hidden = !diasAntes || pontos.length < 2 || !$('#ga-diario svg');
}

function renderizar(r, antes, periodo) {
  const resumo = r.resumo.linhas[0] || {}, resumoAntes = antes ? antes.resumo.linhas[0] || {} : null;
  for (const [id, campo] of [['usuarios', 'activeUsers'], ['sessoes', 'sessions'], ['views', 'screenPageViews']]) {
    $('#ga-' + id).textContent = fmt(resumo[campo]);
    comparar(id, resumo[campo] || 0, resumoAntes && (resumoAntes[campo] || 0));
  }
  $('#ga-engajamento').textContent = Number(resumo.engagementRate || 0).toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 0 });
  dias = preencherDias(r.diario.linhas, periodo.inicio, periodo.fim);
  diasAntes = antes && preencherDias(antes.diario.linhas, periodo.anteriorInicio, periodo.anteriorFim);
  $('#ga-resultados').hidden = false;
  desenharDias();
  $('#ga-dias-linhas').innerHTML = dias.slice().reverse().map(l => `<tr><td>${dataGoogle(l.date)}</td><td>${fmt(l.activeUsers)}</td><td>${fmt(l.sessions)}</td><td>${fmt(l.screenPageViews)}</td></tr>`).join('');
  const total = (linhas, campo) => linhas.reduce((s, l) => s + l[campo], 0) || 1;
  barras('#ga-canais', r.canais.linhas.map(l => ({ nome: nomeCanal(l.sessionDefaultChannelGroup), valor: l.sessions, detalhe: decimal(l.sessions / total(r.canais.linhas, 'sessions') * 100) + '% das visitas' })), 'Nenhum dado para estes filtros.');
  barras('#ga-paises', r.paises.linhas.slice(0, 8).map(l => ({ nome: nomePais(l.country), valor: l.activeUsers })), 'Nenhum dado para estes filtros.');
  $('#ga-paginas-linhas').innerHTML = compararPaginasGoogle(r.paginas, antes?.paginas).map(p => `<tr><td>${linkPagina(p.pagina)}</td><td><strong>${fmt(p.total)}</strong></td><td>${p.diferenca === null ? '—' : `<span class="variacao ${!mudancaRelevante(p) ? '' : p.diferenca > 0 ? 'positiva' : 'negativa'}">${!p.anterior ? 'nova' : !p.diferenca ? 'igual' : (p.diferenca > 0 ? '+' : '−') + fmt(Math.abs(p.diferenca))}</span>`}</td><td>${fmt(p.pessoas)}</td></tr>`).join('') || '<tr><td colspan="4" class="sem-dados">Nenhuma página para estes filtros.</td></tr>';
  $('#ga-paginas-nota').textContent = r.paginas.totalLinhas > r.paginas.linhas.length ? `As ${r.paginas.linhas.length} primeiras de ${fmt(r.paginas.totalLinhas)}.` : '';
  for (const { country } of r.paises.linhas) if (country && country !== '(not set)' && ![...$('#ga-pais').options].some(o => o.value === country)) $('#ga-pais').add(new Option(nomePais(country), country));
  const metas = [r.resumo, r.diario, r.paginas, r.canais, r.paises].map(d => d.metadata), avisos = [];
  if (metas.some(m => m.subjectToThresholding)) avisos.push('O Google escondeu parte dos dados por privacidade, porque há poucas pessoas neste recorte.');
  if (metas.some(m => m.dataLossFromOtherRow)) avisos.push('Parte dos dados foi agrupada pelo Google como “outros”.');
  if (metas.some(m => m.samplingMetadatas?.length)) avisos.push('Parte dos relatórios usa amostragem do Google.');
  $('#ga-qualidade').textContent = avisos.join(' ');
  $('#ga-ultima').textContent = 'Consultado em ' + new Date(r.consultadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

async function atualizar(evento) {
  evento?.preventDefault();
  const s = sessao(); if (!s) { exigirLogin(); return; }
  let periodo; try { periodo = criarPeriodo($('#ga-inicio').value, $('#ga-fim').value); } catch (e) { mensagem(e.message, true); return; }
  const filtros = Object.fromEntries(FILTROS.map(id => [id, $('#ga-' + id).value.trim()]));
  controlador?.abort(); controlador = new AbortController(); const atual = ++versao, { signal } = controlador;
  $('#ga-atualizar').disabled = true; $('#ga-config').hidden = true;
  $('#ga-resultados').setAttribute('aria-busy', 'true');
  if ($('#ga-resultados').hidden) mensagem('Consultando o Google Analytics…');
  try {
    // Sem o período anterior a tela continua útil: só perde a comparação.
    const [r, antes] = await Promise.all([consultar({ inicio: periodo.inicio, fim: periodo.fim, ...filtros }, s.token, signal),
      consultar({ inicio: periodo.anteriorInicio, fim: periodo.anteriorFim, ...filtros }, s.token, signal).catch(() => null)]);
    if (atual !== versao) return;
    if (!sessao()) { exigirLogin(); return; }
    renderizar(r, antes, periodo);
    const ativos = FILTROS.filter(id => filtros[id]).map(id => id === 'pagina' ? `página com “${filtros.pagina}”` : $('#ga-' + id).selectedOptions[0].textContent);
    $('#ga-contexto').textContent = (periodo.dias === 1 ? data(periodo.inicio) : `${data(periodo.inicio)} a ${data(periodo.fim)}`) + (ativos.length ? ' · só ' + ativos.join(', ') : '');
    $('#ga-comparacao').textContent = antes ? `Comparado com ${periodo.dias === 1 ? data(periodo.anteriorInicio) : `${data(periodo.anteriorInicio)} a ${data(periodo.anteriorFim)}`}.` : 'Sem comparação com o período anterior desta vez.';
    mensagem(r.resumo.linhas.length ? '' : 'Nenhum dado encontrado para estes filtros.');
  } catch (e) {
    if (atual !== versao || e.name === 'AbortError') return;
    if (!sessao()) { exigirLogin(); return; }
    $('#ga-resultados').hidden = true; dias = null;
    $('#ga-config').hidden = e.codigo !== 'CONFIGURACAO_PENDENTE';
    // Login ainda válido: pedir a entrada de novo só faria a pessoa andar em círculo.
    mensagem(e.status === 401 ? 'O servidor do Google Analytics não reconheceu seu login desta vez. Espere um minuto e toque em “Atualizar”. Se continuar, toque em “Sair” e entre de novo.' : e instanceof TypeError ? 'Não foi possível acessar o servidor. Confira a conexão e tente de novo.' : e.message, true);
  } finally { if (atual === versao) { $('#ga-atualizar').disabled = false; $('#ga-resultados').setAttribute('aria-busy', 'false'); } }
}

for (const [valor, nome] of Object.entries(CANAIS)) $('#ga-canal').add(new Option(nome, valor));
$('#ga-form').addEventListener('submit', atualizar);
document.querySelectorAll('[data-ga-dias]').forEach(b => b.addEventListener('click', () => { periodoRapido(Number(b.dataset.gaDias)); atualizar(); }));
document.querySelectorAll('[data-ga-metrica]').forEach(b => b.addEventListener('click', () => {
  metrica = b.dataset.gaMetrica;
  document.querySelectorAll('[data-ga-metrica]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
  desenharDias();
}));
for (const id of ['inicio', 'fim']) $('#ga-' + id).addEventListener('input', () => marcarPeriodo(null));
$('#ga-limpar').addEventListener('click', () => { periodoRapido(30); for (const id of FILTROS) $('#ga-' + id).value = ''; atualizar(); });
$('#ga-sair').addEventListener('click', () => { encerrarSessao(); exigirLogin(); });
$('#ga-tema').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; document.documentElement.style.colorScheme = t;
  try { localStorage.setItem('theme', t); } catch { /* Tema continua funcional. */ }
});
let largura = innerWidth;
addEventListener('resize', () => { if (innerWidth !== largura) { largura = innerWidth; desenharDias(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sessao()) exigirLogin(); });

periodoRapido(30); $('#ga-inicio').max = $('#ga-fim').max = diaSP();
if (sessao()) { $('#ga-dashboard').hidden = false; atualizar(); } else exigirLogin();
