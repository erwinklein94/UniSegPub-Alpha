import { categorias, dinheiro, ganho, legendaGanho, listar, linkSeguro, chaveSimulacao, somarSimulacao, filtrarProdutos } from './admin-produtos-modelo.js?v=20261228painel1';
import { agregarCliques, carregarRegistros, diaSP, idProduto, somarDias, tituloPagina, INICIO_CLIQUES, SO_CLIQUES } from './admin-analytics.js?v=20261228painel1';
import { montarSelecaoShopee } from './admin-shopee.js?v=20261228painel1';
import { montarAprovados } from './admin-aprovados.js?v=20261229espera1';
import { fonteDoCurso, linkAfiliado, problemaDoLink, semLinkDeAfiliado, separar } from './admin-aprovados-modelo.js?v=20261228aprovados1';
import { SUPABASE_URL as URL_BASE, CHAVE, sessaoSalva as sessao, encerrarSessao, pedir, ligarFormulario } from './admin-sessao.js?v=20261229login1';

const $ = s => document.querySelector(s);
const fmt = n => Number(n || 0).toLocaleString('pt-BR');
const data = d => d.split('-').reverse().join('/');
const POR_VEZ = 15;
let catalogo = {}, comissoes = [], aprovados = [], versao = null, cliques = null, repetidos = new Map();
let selecionado = null, carregando = false, mostrando = POR_VEZ;
let simulacao = {};
try { simulacao = JSON.parse(sessionStorage.getItem('usp_simulacao_mensal') || '{}'); if (!simulacao || typeof simulacao !== 'object') simulacao = {}; } catch { /* Simulação é opcional. */ }

function mensagem(texto, erro = false) { $('#estado-produtos').hidden = !texto; $('#estado-produtos').textContent = texto; $('#estado-produtos').classList.toggle('erro', erro); }
function criar(tag, texto = '', classe = '') { const e = document.createElement(tag); e.textContent = texto; e.className = classe; return e; }

const SESSAO_VENCIDA = 'Sua sessão expirou. Entre novamente.';
function sair(motivo = '') {
  encerrarSessao(); selecaoShopee.limpar(); secaoAprovados.limpar();
  catalogo = {}; comissoes = []; versao = null; cliques = null; selecionado = null;
  $('#linhas-produtos').replaceChildren(); $('#simulacao-linhas').replaceChildren();
  $('#form-produto').reset(); $('#editor-produto').hidden = true;
  $('#shopee-selecao').value = ''; $('#shopee-estado').textContent = '';
  $('#tela-dashboard').hidden = true; $('#tela-login').hidden = false; $('#login-erro').textContent = motivo;
}

async function buscar(caminho, headers = {}, opcoes = {}) {
  const s = sessao(); if (!s) { sair(SESSAO_VENCIDA); throw Error(SESSAO_VENCIDA); }
  const r = await pedir(URL_BASE + '/rest/v1/' + caminho, { ...opcoes, headers: { apikey: CHAVE, Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json', ...headers } });
  if (r.status === 401) { sair(SESSAO_VENCIDA); throw Error(SESSAO_VENCIDA); }
  if (!r.ok) { let e = {}; try { e = await r.json(); } catch { /* Resposta sem detalhe. */ } throw Error(r.status === 403 ? 'Acesso restrito ao administrador.' : e.message || 'Não foi possível salvar/consultar. Tente novamente.'); }
  return r;
}
const api = async (caminho, opcoes) => (await buscar(caminho, {}, opcoes)).json();

/* Sem a contagem a lista continua: só os cliques aparecem como "—". */
async function carregarCliques() {
  const hoje = diaSP(), inicio = somarDias(hoje, -29);
  try { return agregarCliques(await carregarRegistros(buscar, { anteriorInicio: inicio, fim: hoje }, new Date(), undefined, SO_CLIQUES), [], inicio, hoje); }
  catch { return null; }
}

/* Cursos já aprovados pela pessoa dona do site. Sem o arquivo, só a seção deles some. */
async function carregarAprovados() {
  try { return Object.entries((await (await fetch('data/produtos/candidatos.json', { cache: 'no-cache' })).json()).candidatos).filter(([, c]) => c.aprovado).map(([codigo, c]) => ({ codigo, ...c })); }
  catch { return []; }
}

async function carregar() {
  if (carregando) return;
  carregando = true; $('#atualizar-produtos').disabled = true; $('#novo-produto').disabled = true;
  mensagem('Carregando os produtos…');
  try {
    const [dados, privados, contagem, escolhidos] = await Promise.all([api('datasets?chave=eq.UNISEGPUB_PRODUTOS&select=conteudo,updated_at'), api('produtos_comissoes?select=*&limit=5000'), carregarCliques(), carregarAprovados()]);
    if (!dados[0]) throw Error('Catálogo não encontrado.');
    // Entram também os produtos que a revisão pôs no site sem passar pelo painel.
    catalogo = window.UNISEGPUB_LINKS_PRODUTOS?.completar(dados[0].conteudo) || dados[0].conteudo; versao = dados[0].updated_at; comissoes = privados;
    repetidos = window.UNISEGPUB_LINKS_PRODUTOS?.repetidos(catalogo) || new Map(); cliques = contagem; aprovados = escolhidos;
    renderizar(); mensagem(''); $('#novo-produto').disabled = false;
    $('#produtos-ultima').textContent = 'Atualizado em ' + new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  } catch (e) { mensagem(e.message, true); }
  finally { carregando = false; $('#atualizar-produtos').disabled = false; }
}

function bloqueado(p) { return !window.UNISEGPUB_LINKS_PRODUTOS?.permitido(p.href); }
function situacao(p) { return window.UNISEGPUB_LINKS_PRODUTOS?.vencido(p.href) ? 'Prova encerrada' : bloqueado(p) ? 'Link indisponível' : p.ativo === false ? 'Pausado' : repetidos.has(p) ? 'Repetido' : 'Publicado'; }
const NOMES_SITUACAO = { Publicado: ['No site', 'bom'], Pausado: ['Pausado', 'neutra'], 'Link indisponível': ['Link fora do ar', 'atencao'], 'Prova encerrada': ['A prova já passou', 'neutra'], Repetido: ['Repetido', 'neutra'] };
const separados = () => separar(aprovados, listar(catalogo, comissoes), comissoes, window.UNISEGPUB_LINKS_PRODUTOS?.referencia);
function todosOsItens() {
  const porProduto = new Map(cliques?.produtos.map(p => [p.chave, p]));
  return separados().catalogo.map(i => {
    const contagem = porProduto.get(idProduto(i.produto));
    return { ...i, situacao: situacao(i.produto), cliques: cliques ? contagem?.total || 0 : null, pagina: contagem?.pagina };
  });
}

function renderizar() {
  const todos = todosOsItens(), noSite = todos.filter(i => i.situacao === 'Publicado');
  const pausados = todos.filter(i => i.situacao === 'Pausado').length, fora = todos.filter(i => i.situacao === 'Link indisponível').length, iguais = todos.filter(i => i.situacao === 'Repetido').length;
  $('#total-produtos').textContent = fmt(noSite.length);
  $('#total-detalhe').textContent = [pausados && `${pausados} pausados`, fora && `${fora} com link fora do ar`, iguais && `${iguais} ${iguais === 1 ? 'repetido' : 'repetidos'}, fora da loja`].filter(Boolean).join(' · ') || 'Nenhum pausado';
  const desde = !cliques ? 'Não foi possível contar agora' : cliques.parcial ? 'Contagem desde ' + data(INICIO_CLIQUES) : 'Vezes que alguém abriu a loja';
  $('#total-cliques').textContent = cliques ? fmt(cliques.total) : '—';
  $('#cliques-detalhe').textContent = desde;
  $('#total-abertos').textContent = cliques ? fmt(noSite.filter(i => i.cliques).length) : '—';
  $('#abertos-detalhe').textContent = `Dos ${fmt(noSite.length)} no site, com ao menos um clique`;
  $('#sem-comissao').textContent = fmt(noSite.filter(i => ganho(i.comissao) == null).length);
  renderizarLista(todos); renderizarSimulacao(); secaoAprovados.renderizar(separados().pendentes, aprovados);
}

function renderizarLista(todos = todosOsItens()) {
  const itens = filtrarProdutos(todos, { busca: $('#busca-produto').value, categoria: $('#categoria-filtro').value, mostrar: $('#status-filtro').value, ordem: $('#ordem-produtos').value });
  $('#linhas-produtos').replaceChildren(...itens.slice(0, mostrando).map(linha));
  $('#resultado-produtos').textContent = itens.length === 1 ? '1 produto.' : fmt(itens.length) + ' produtos.';
  $('#vazio-produtos').hidden = itens.length > 0;
  const faltam = itens.length - mostrando;
  $('#mostrar-mais').hidden = faltam <= 0;
  $('#mostrar-mais').textContent = `Mostrar mais ${Math.min(POR_VEZ, faltam)} de ${faltam}`;
}

function linha(item) {
  const { produto: p, comissao: c } = item, li = document.createElement('li');
  const nome = criar('div', '', 'produto-nome'), complemento = criar('small', categorias[item.categoria] + (p.destaque ? ' · com prioridade' : '') + (p.incluido ? ' · incluído pela revisão' : '') + ' · ');
  if (linkSeguro(p.href)) {
    const host = new URL(p.href).hostname, a = criar('a', ({ 'go.hotmart.com': 'Hotmart', 's.shopee.com.br': 'Shopee', 'shope.ee': 'Shopee' }[host] || host) + ' ↗');
    a.href = p.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Abrir a loja: ' + p.titulo); complemento.append(a);
  } else complemento.append('sem link válido');
  nome.append(criar('strong', p.titulo), complemento);
  if (item.situacao === 'Repetido') complemento.append(` · a loja mostra “${repetidos.get(p).titulo}” no lugar`);
  const numero = (valor, legenda) => { const d = document.createElement('div'); d.append(criar('strong', valor), criar('small', legenda)); return d; };
  const [estado, tom] = NOMES_SITUACAO[item.situacao], dados = criar('div', '', 'produto-dados'), valor = ganho(c);
  dados.append(criar('span', estado, 'etiqueta ' + tom), numero(item.cliques == null ? '—' : fmt(item.cliques), item.cliques === 1 ? 'clique' : 'cliques'),
    numero(valor == null ? '—' : legendaGanho(c), valor == null ? 'comissão não anotada' : 'por venda' + (c.conferido_em ? ', em ' + data(c.conferido_em) : '')));
  if (item.pagina) dados.children[1].title = 'Mais aberto em ' + tituloPagina(item.pagina);
  const editarBotao = criar('button', 'Editar', 'btn-suave');
  editarBotao.type = 'button'; editarBotao.dataset.chave = chaveSimulacao(item); editarBotao.setAttribute('aria-label', 'Editar ' + p.titulo);
  editarBotao.onclick = () => editar(item);
  li.append(nome, dados, editarBotao);
  return li;
}

/* Simulação: só produtos no site com ganho conhecido; os outros não têm como entrar na conta. */
const itensSimulacao = () => filtrarProdutos(todosOsItens(), { mostrar: 'Publicado', ordem: 'ganho' }).filter(i => ganho(i.comissao) != null);
function guardarSimulacao() { try { sessionStorage.setItem('usp_simulacao_mensal', JSON.stringify(simulacao)); } catch { /* Continua valendo nesta tela. */ } }
function atualizarSoma(itens = itensSimulacao()) {
  const t = somarSimulacao(itens, simulacao);
  $('#simulacao-total').textContent = dinheiro(t.total);
  $('#simulacao-resumo').textContent = !itens.length ? 'Anote o ganho por venda de algum produto para simular.' : t.vendas ? `${fmt(t.vendas)} vendas por mês em ${fmt(t.produtos)} produtos. Usa o ganho anotado em cada um, que pode ser o máximo.` : 'Escreva quantas vendas por mês você imagina em cada produto.';
}
function renderizarSimulacao() {
  const itens = itensSimulacao();
  $('#simulacao-linhas').replaceChildren(...itens.map(item => {
    const chave = chaveSimulacao(item), valor = ganho(item.comissao), tr = document.createElement('tr'), nome = criar('td', item.produto.titulo), campo = document.createElement('td'), total = document.createElement('td');
    nome.append(criar('small', legendaGanho(item.comissao) + ' por venda'));
    const input = document.createElement('input');
    Object.assign(input, { type: 'number', inputMode: 'numeric', min: '0', max: '100000', step: '1', value: Number(simulacao[chave] || 0), className: 'vendas-mensais' });
    input.setAttribute('aria-label', 'Vendas por mês de ' + item.produto.titulo);
    const mostrar = () => { total.textContent = dinheiro(valor * (simulacao[chave] || 0)); };
    input.addEventListener('input', () => {
      const q = Number(input.value), valido = input.value !== '' && Number.isInteger(q) && q >= 0 && q <= 100000;
      input.toggleAttribute('aria-invalid', !valido);
      if (valido) { simulacao[chave] = q; mostrar(); } else { delete simulacao[chave]; total.textContent = 'De 0 a 100.000'; }
      guardarSimulacao(); atualizarSoma(itens);
    });
    mostrar(); campo.append(input); tr.append(nome, campo, total);
    return tr;
  }));
  atualizarSoma(itens);
}

function editar(item = null) {
  selecionado = item; $('#form-produto').reset(); $('#categoria-produto').disabled = !!item;
  const p = item?.produto || {}, c = item?.comissao || {}, esperando = semLinkDeAfiliado(p.href);
  $('#editor-titulo').textContent = esperando ? 'Pôr o seu link de afiliado' : item ? 'Editar produto' : 'Novo produto'; $('#aviso-incluido').hidden = !p.incluido;
  for (const [id, valor] of Object.entries({ 'categoria-produto': item?.categoria || 'cursosGerais', 'titulo-produto': p.titulo || '', 'descricao-produto': p.descricao || '', 'href-produto': p.href || '', 'imagem-produto': p.imagem?.src || '', 'preco-produto': c.preco ?? '', 'comissao-produto': c.comissao ?? '', 'percentual-produto': c.percentual ?? '', 'tipo-comissao': c.tipo || 'maxima', 'data-comissao': c.conferido_em || '', 'fonte-comissao': c.fonte || (item?.curso ? fonteDoCurso(item.curso) : ''), 'notas-comissao': c.observacoes || '' })) $('#' + id).value = valor;
  $('#ativo-produto').checked = p.ativo !== false || esperando; $('#destaque-produto').checked = !!p.destaque;
  $('#erro-editor').textContent = ''; $('#editor-produto').hidden = false;
  $('#editor-produto').scrollIntoView({ behavior: 'smooth', block: 'start' });
  const campo = $(esperando ? '#href-produto' : item?.curso ? '#comissao-produto' : '#titulo-produto'); campo.focus({ preventScroll: true }); if (esperando) campo.select();
}
/* Ao fechar, a tela volta para a linha de onde a edição saiu. */
function fecharEditor() {
  const chave = selecionado && chaveSimulacao(selecionado);
  $('#editor-produto').hidden = true; selecionado = null;
  const botao = [...document.querySelectorAll('[data-chave]')].find(b => b.dataset.chave === chave) || $('#novo-produto');
  botao.focus({ preventScroll: true }); botao.scrollIntoView({ block: 'center' });
}
function conferirEditorShopee() {
  if (!sessao()) throw Error('Entre novamente no admin.');
  if (carregando || !versao) throw Error('Aguarde o carregamento do catálogo antes de preparar o anúncio.');
  if (!$('#editor-produto').hidden) throw Error('Feche ou salve o editor atual antes de abrir outra seleção.');
}
/* Grava um produto e guarda a nova versão do catálogo, que o banco exige no salvamento seguinte. */
async function salvarProduto(item, categoria, produto, comissao) {
  const original = item && !item.produto.incluido && !item.produto.novo ? item.produto.href : '';
  versao = await api('rpc/admin_salvar_produto', { method: 'POST', body: JSON.stringify({ p_categoria: categoria, p_href_original: original, p_produto: produto, p_comissao: comissao, p_versao: versao }) });
}
const secaoAprovados = montarAprovados({ editar, editorAberto: () => !$('#editor-produto').hidden,
  salvar: (item, { produto, comissao }) => salvarProduto(item, item.categoria, produto, comissao),
  recarregar: async (texto, erro) => { await carregar(); if (!$('#estado-produtos').classList.contains('erro')) mensagem(texto, erro); }
});
const selecaoShopee = montarSelecaoShopee({ sessao, aoExpirar: () => sair(SESSAO_VENCIDA), listarAtuais: () => listar(catalogo, comissoes),
  revisar: item => { conferirEditorShopee(); editar(item); },
  preparar: item => {
    conferirEditorShopee(); editar();
    for (const [campo, id] of Object.entries({ categoria: 'categoria-produto', titulo: 'titulo-produto', descricao: 'descricao-produto', href: 'href-produto', imagem: 'imagem-produto', preco: 'preco-produto', percentual: 'percentual-produto', comissao: 'comissao-produto', tipo: 'tipo-comissao', conferido_em: 'data-comissao', fonte: 'fonte-comissao' })) $('#' + id).value = item[campo] ?? '';
    $('#ativo-produto').checked = false; $('#destaque-produto').checked = false;
    $('#notas-comissao').value = item.observacoes || 'Seleção assistida Shopee. Referência para canal externo/Redes sociais; conferir vigência e condições antes de publicar.';
    $('#editor-titulo').textContent = 'Revisar produto da Shopee';
  }
});

$('#form-produto').addEventListener('submit', async e => {
  e.preventDefault(); if (!$('#form-produto').reportValidity()) return;
  const p = { titulo: $('#titulo-produto').value.trim(), descricao: $('#descricao-produto').value.trim(), href: $('#href-produto').value.trim(), imagem: $('#imagem-produto').value.trim(), ativo: $('#ativo-produto').checked, destaque: $('#destaque-produto').checked };
  // Curso novo da Hotmart: grava o link curto, que abre a página do produto na própria Hotmart.
  if (selecionado?.curso) p.href = linkAfiliado(p.href) || p.href;
  const problema = p.ativo && problemaDoLink(p.href, selecionado?.curso);
  if (problema) { $('#erro-editor').textContent = problema; return; }
  if (!linkSeguro(p.href) || !linkSeguro(p.imagem, true)) { $('#erro-editor').textContent = 'Use um link HTTPS e uma imagem HTTPS ou em img/.'; return; }
  if (p.ativo && bloqueado(p)) { $('#erro-editor').textContent = (situacao(p) === 'Prova encerrada' ? 'A prova deste curso já passou.' : 'Este link foi confirmado como indisponível.') + ' Troque o link ou desmarque “Mostrar no site”.'; return; }
  const igual = p.ativo && listar(catalogo, comissoes).find(i => i.produto !== selecionado?.produto && situacao(i.produto) === 'Publicado' && window.UNISEGPUB_LINKS_PRODUTOS.mesmoProduto(i.produto, { ...p, imagem: { src: p.imagem } }));
  if (igual) { $('#erro-editor').textContent = `Este produto já está na loja como “${igual.produto.titulo}”, em ${categorias[igual.categoria]}. Edite aquele ou desmarque “Mostrar no site”.`; return; }
  const c = {}; for (const [campo, id] of Object.entries({ preco: 'preco-produto', comissao: 'comissao-produto', percentual: 'percentual-produto', tipo: 'tipo-comissao', conferido_em: 'data-comissao', fonte: 'fonte-comissao', observacoes: 'notas-comissao' })) c[campo] = $('#' + id).value || null;
  $('#salvar-produto').disabled = true; $('#erro-editor').textContent = '';
  try {
    await salvarProduto(selecionado, $('#categoria-produto').value, p, c);
    await carregar(); fecharEditor();
    if (!$('#estado-produtos').classList.contains('erro')) mensagem('Produto salvo. O site mostra a mudança quando a página for aberta de novo.');
  } catch (e) { $('#erro-editor').textContent = e.message; } finally { $('#salvar-produto').disabled = false; }
});
function abrir() { $('#tela-login').hidden = true; $('#tela-dashboard').hidden = false; try { localStorage.setItem('usp_nao_contar', '1'); } catch { /* Preserva a exclusão quando possível. */ } carregar(); }
$('#botao-sair').onclick = () => sair();
$('#botao-tema').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; document.documentElement.style.colorScheme = t;
  try { localStorage.setItem('theme', t); } catch { /* Tema continua funcional. */ }
};
$('#atualizar-produtos').onclick = () => { if (!$('#editor-produto').hidden) { mensagem('Feche o editor antes de atualizar, para não perder o que você escreveu.', true); return; } carregar(); };
$('#novo-produto').onclick = () => editar(); $('#cancelar-produto').onclick = fecharEditor;
$('#mostrar-mais').onclick = () => { const primeiro = mostrando; mostrando += POR_VEZ; renderizarLista(); $('#linhas-produtos').children[primeiro]?.querySelector('button').focus({ preventScroll: true }); };
$('#aplicar-vendas').onclick = () => { const q = Number($('#quantidade-vendas').value); if (!$('#quantidade-vendas').reportValidity() || !Number.isInteger(q)) return; for (const item of itensSimulacao()) simulacao[chaveSimulacao(item)] = q; guardarSimulacao(); renderizarSimulacao(); };
$('#zerar-simulacao').onclick = () => { simulacao = {}; guardarSimulacao(); renderizarSimulacao(); };
for (const id of ['busca-produto', 'categoria-filtro', 'status-filtro', 'ordem-produtos']) $('#' + id).addEventListener('input', () => { mostrando = POR_VEZ; renderizarLista(); });
ligarFormulario(abrir);
if (sessao()) abrir();
