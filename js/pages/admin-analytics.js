/* Cálculos compartilhados pelo painel e pelos testes. Nenhum acesso ao DOM. */
export const FUSO = 'America/Sao_Paulo';
export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DIA_MS = 86400000;
const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });
const formatoHora = new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hour: '2-digit', hourCycle: 'h23' });

export function diaSP(data = new Date()) {
  const partes = Object.fromEntries(formatoDia.formatToParts(new Date(data)).map(p => [p.type, p.value]));
  return `${partes.year}-${partes.month}-${partes.day}`;
}

export function somarDias(iso, quantidade) {
  return new Date(Date.parse(iso + 'T12:00:00Z') + quantidade * DIA_MS).toISOString().slice(0, 10);
}

export function criarPeriodo(inicio, fim, hoje = diaSP()) {
  const valido = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso) && Number.isFinite(Date.parse(iso + 'T12:00:00Z')) && somarDias(iso, 0) === iso;
  if (!valido(inicio) || !valido(fim)) throw new Error('Informe as duas datas do período.');
  if (inicio > fim) throw new Error('A data inicial deve ser anterior ou igual à data final.');
  if (fim > hoje) throw new Error('Escolha uma data final até hoje.');
  const dias = Math.round((Date.parse(fim) - Date.parse(inicio)) / DIA_MS) + 1;
  if (dias > 366) throw new Error('Selecione um intervalo de até 366 dias.');
  if (inicio < '1971-01-01') throw new Error('Selecione uma data a partir de 1971.');
  return { inicio, fim, dias, anteriorInicio: somarDias(inicio, -dias), anteriorFim: somarDias(inicio, -1) };
}

/* Converte meia-noite civil de Brasília para UTC, inclusive para datas históricas. */
export function inicioDiaSP(iso) {
  const utc = Date.parse(iso + 'T00:00:00Z');
  const formato = new Intl.DateTimeFormat('en-US', { timeZone: FUSO, timeZoneName: 'longOffset' });
  let instante = utc;
  for (let i = 0; i < 3; i++) {
    const zona = formato.formatToParts(new Date(instante)).find(p => p.type === 'timeZoneName').value;
    const partes = zona.match(/GMT([+-])(\d{2}):(\d{2})/);
    const minutos = partes ? (Number(partes[2]) * 60 + Number(partes[3])) * (partes[1] === '+' ? 1 : -1) : 0;
    const proximo = utc - minutos * 60000;
    if (instante === proximo) break;
    instante = proximo;
  }
  return new Date(instante).toISOString();
}

export function classificarOrigem(referencia) {
  if (!referencia || !referencia.trim()) return 'Direto / digitado';
  let host;
  try { host = new URL(referencia).hostname.toLowerCase().replace(/^www\./, ''); } catch { return 'Outros'; }
  const dominio = nome => host === nome || host.endsWith('.' + nome);
  if (host !== 'gemini.google.com' && (dominio('google.com') || dominio('google.com.br') || dominio('google.pt'))) return 'Google';
  if (dominio('instagram.com')) return 'Instagram';
  if (dominio('facebook.com') || dominio('fb.watch')) return 'Facebook';
  if (dominio('bing.com')) return 'Bing';
  if (dominio('youtube.com') || dominio('youtu.be')) return 'YouTube';
  if (dominio('whatsapp.com') || dominio('wa.me')) return 'WhatsApp';
  if (dominio('t.co') || dominio('twitter.com') || dominio('x.com')) return 'X / Twitter';
  for (const [nome, sites] of Object.entries({ Yahoo: ['yahoo.com'], DuckDuckGo: ['duckduckgo.com'], Ecosia: ['ecosia.org'], Brave: ['search.brave.com'], ChatGPT: ['chatgpt.com', 'chat.openai.com'], Gemini: ['gemini.google.com'], Copilot: ['copilot.microsoft.com'], Perplexity: ['perplexity.ai'], Claude: ['claude.ai'], Telegram: ['t.me', 'web.telegram.org'], TikTok: ['tiktok.com'] })) if (sites.some(dominio)) return nome;
  if (dominio('universosegpub.com.br')) return 'Navegação interna';
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return 'Testes locais';
  return host || 'Outros';
}

export function agregarAcessos(registros, inicio, fim) {
  const dias = new Map();
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) dias.set(dia, { dia, total: 0, sessoes: new Set() });
  const sessoes = new Set(), paginas = new Map(), primeiras = new Map();
  const horas = Array(24).fill(0), semana = Array(7).fill(0);
  let total = 0, comSessao = 0;
  for (const registro of registros) {
    const data = new Date(registro.criado_em);
    if (!Number.isFinite(data.getTime())) continue;
    const dia = diaSP(data);
    if (!dias.has(dia)) continue;
    total++;
    dias.get(dia).total++;
    horas[Number(formatoHora.format(data))]++;
    semana[new Date(dia + 'T12:00:00Z').getUTCDay()]++;
    const pagina = String(registro.pagina || '(sem página)');
    if (!paginas.has(pagina)) paginas.set(pagina, { pagina, total: 0, sessoes: new Set() });
    paginas.get(pagina).total++;
    const sessao = String(registro.sessao || '').trim();
    if (sessao) {
      comSessao++;
      sessoes.add(sessao);
      dias.get(dia).sessoes.add(sessao);
      paginas.get(pagina).sessoes.add(sessao);
      const primeira = primeiras.get(sessao);
      if (!primeira || data.getTime() < primeira.instante || (data.getTime() === primeira.instante && BigInt(registro.id || 0) < BigInt(primeira.id || 0))) {
        primeiras.set(sessao, { instante: data.getTime(), id: registro.id, origem: classificarOrigem(registro.referencia) });
      }
    }
  }
  const origens = new Map();
  for (const { origem } of primeiras.values()) origens.set(origem, (origens.get(origem) || 0) + 1);
  const listaDias = [...dias.values()].map(d => ({ dia: d.dia, total: d.total, visitantes: d.sessoes.size }));
  const pico = listaDias.reduce((maior, dia) => dia.total > (maior?.total || 0) ? dia : maior, null);
  return {
    total, visitantes: sessoes.size, profundidade: sessoes.size ? comSessao / sessoes.size : 0,
    media: total / listaDias.length, dias: listaDias, horas, semana, pico,
    paginas: [...paginas.values()].map(p => ({ pagina: p.pagina, total: p.total, visitantes: p.sessoes.size })).sort((a, b) => b.total - a.total || a.pagina.localeCompare(b.pagina)),
    origens: [...origens].map(([origem, sessoes]) => ({ origem, sessoes })).sort((a, b) => b.sessoes - a.sessoes || a.origem.localeCompare(b.origem))
  };
}

/* Lê todas as páginas da API: o limite do servidor pode ser menor que o solicitado. */
export async function carregarRegistros(requisitar, periodo, agora = new Date(), progresso = () => {}, filtro = {}) {
  const parametros = new URLSearchParams({ select: 'id,pagina,sessao,referencia,criado_em', order: 'criado_em.asc,id.asc', limit: '1000' });
  parametros.append('criado_em', 'gte.' + inicioDiaSP(periodo.anteriorInicio));
  parametros.append('criado_em', 'lt.' + new Date(Math.min(Date.parse(inicioDiaSP(somarDias(periodo.fim, 1))), agora.getTime())).toISOString());
  for (const [campo, valor] of Object.entries(filtro)) parametros.append(campo, valor);
  const registros = [];
  let esperado = null;
  while (true) {
    parametros.set('offset', String(registros.length));
    const resposta = await requisitar('acessos?' + parametros, registros.length === 0 ? { Prefer: 'count=exact' } : {});
    const lote = await resposta.json();
    if (!Array.isArray(lote)) throw new Error('Resposta inválida ao consultar os acessos.');
    if (esperado === null) {
      const total = resposta.headers.get('content-range')?.split('/')[1];
      if (total && /^\d+$/.test(total)) esperado = Number(total);
    }
    if (lote.length === 0) {
      if (esperado !== null && registros.length < esperado) throw new Error('A consulta retornou dados incompletos. Atualize o painel.');
      break;
    }
    registros.push(...lote);
    progresso(registros.length);
    if (esperado !== null && registros.length >= esperado) break;
  }
  return registros;
}

export const TITULOS_PAGINAS = {
  'index.html': 'Página inicial', 'remuneracao.html': 'Remuneração', 'concursos.html': 'Concursos',
  'direitos.html': 'Direitos e vantagens', 'brasoes.html': 'Brasões e história', 'guia-instituicoes.html': 'Guia de instituições',
  'acoes-judiciais.html': 'Ações judiciais', 'comparar-carreiras.html': 'Comparar carreiras', 'produtos.html': 'Livros e materiais',
  'noticias.html': 'Notícias', 'base-legal.html': 'Base legal', 'poderes-deveres.html': 'Poderes e deveres',
  'associacoes-sindicatos.html': 'Associações e sindicatos', 'anuncie.html': 'Anuncie no portal', '404.html': 'Página não encontrada',
  'contato.html': 'Contato', 'cookies.html': 'Cookies', 'metodologia.html': 'Metodologia', 'privacidade.html': 'Privacidade',
  'sobre.html': 'Sobre o portal', 'termos.html': 'Termos de uso', 'artigos/': 'Lista de artigos', 'artigos/index.html': 'Lista de artigos',
  'artigos/como-comparar-remuneracao.html': 'Como comparar remuneração',
  'artigos/enxoval-curso-de-formacao-policia-militar.html': 'Enxoval do curso de formação',
  'artigos/prova-concurso-policial-quantas-questoes.html': 'Prova: quantas questões',
  'artigos/taf-policia-tabela-de-indices.html': 'TAF: tabela de índices',
  'artigos/salario-soldado-pm-por-estado-2026.html': 'Salário de soldado por estado',
  'artigos/salario-brigada-militar-rs-2026-tabela-completa.html': 'Salário Brigada Militar (RS)'
};
/* O Google Analytics devolve o endereço com barra na frente; o portal grava sem ela. */
export const enderecoPagina = pagina => String(pagina).replace(/^\//, '') || 'index.html';
/* Página nova em artigos/ ganha nome sozinha: concurso-pmmg.html vira "Concurso PMMG". */
export function tituloPagina(pagina) {
  const endereco = enderecoPagina(pagina);
  if (Object.hasOwn(TITULOS_PAGINAS, endereco)) return TITULOS_PAGINAS[endereco];
  const guia = endereco.match(/^artigos\/(concurso|salario)-(.+?)(?:-20\d{2})?(?:-tabela-completa)?\.html$/);
  if (guia) return (guia[1] === 'concurso' ? 'Concurso ' : 'Salário ') + (guia[2].includes('-') ? guia[2].replaceAll('-', ' ') : guia[2].toUpperCase());
  const outro = endereco.match(/^(?:artigos|novidades)\/([a-z0-9-]+)\.html$/);
  return outro ? outro[1].charAt(0).toUpperCase() + outro[1].slice(1).replaceAll('-', ' ') : endereco;
}
export function grupoPagina(pagina) {
  const e = enderecoPagina(pagina);
  if (e === 'index.html') return 'Página inicial';
  if (/^(artigos\/concurso-|novidades\/|concursos\.html$)/.test(e)) return 'Concursos';
  if (/^(artigos\/(salario-|como-comparar)|remuneracao\.html$|comparar-carreiras\.html$)/.test(e)) return 'Salários';
  if (/^artigos\/(enxoval|prova|taf)-/.test(e)) return 'Preparação';
  if (e === 'produtos.html') return 'Livros e materiais';
  return 'Outras páginas';
}

/* Cliques em produtos ficam na mesma tabela dos acessos, com o prefixo "clique/" (js/ui/analytics.js).
   Antes do primeiro dia de contagem o painel mostra "sem contagem", nunca zero. */
export const INICIO_CLIQUES = '2026-12-28';
const PREFIXO_CLIQUE = 'clique/';
export const LUGARES_CLIQUE = {
  oferta_guia: 'Cartões do artigo', oferta_texto: 'Link no meio do texto', oferta_fixa: 'Barra fixa no rodapé', oferta_servico: 'Itens da rotina',
  anuncio_conteudo: 'Anúncio no conteúdo', anuncio_mobile: 'Anúncio no celular', anuncio_lateral: 'Anúncio na lateral',
  vitrine_inicio: 'Vitrine da página inicial', vitrine: 'Página Livros e materiais', link_produto: 'Outros links'
};
export function separarCliques(registros) {
  const acessos = [], cliques = [];
  for (const registro of registros) (String(registro.pagina || '').startsWith(PREFIXO_CLIQUE) ? cliques : acessos).push(registro);
  return { acessos, cliques };
}
export function agregarCliques(cliques, acessos, inicio, fim, desde = INICIO_CLIQUES) {
  if (fim < desde) return null;
  const de = inicio < desde ? desde : inicio;
  const noPeriodo = lista => lista.map(r => ({ ...r, dia: Number.isFinite(Date.parse(r.criado_em)) ? diaSP(r.criado_em) : '', sessao: String(r.sessao || '').trim() })).filter(r => r.dia >= de && r.dia <= fim);
  const produtos = new Map(), paginas = new Map(), lugares = new Map(), dias = new Map(), comClique = new Set();
  const somar = (mapa, chave, sessao) => {
    if (!mapa.has(chave)) mapa.set(chave, { chave, total: 0, sessoes: new Set() });
    const item = mapa.get(chave);
    item.total++;
    if (sessao) item.sessoes.add(sessao);
    return item;
  };
  const lista = noPeriodo(cliques);
  for (const { pagina, referencia, sessao, dia } of lista) {
    const [endereco, lugar] = String(referencia || '').split('#');
    const produto = somar(produtos, pagina.slice(PREFIXO_CLIQUE.length), sessao);
    produto.paginas ??= new Map();
    produto.paginas.set(endereco, (produto.paginas.get(endereco) || 0) + 1);
    somar(paginas, endereco || '(sem página)', sessao);
    somar(lugares, Object.hasOwn(LUGARES_CLIQUE, lugar || '') ? lugar : 'link_produto');
    dias.set(dia, (dias.get(dia) || 0) + 1);
    if (sessao) comClique.add(sessao);
  }
  const visitas = new Set(noPeriodo(acessos).map(r => r.sessao).filter(Boolean)).size;
  const ordenar = mapa => [...mapa.values()].map(({ chave, total, sessoes, paginas }) => ({
    chave, total, visitas: sessoes.size, ...(paginas ? { pagina: [...paginas].sort((a, b) => b[1] - a[1])[0][0] } : {})
  })).sort((a, b) => b.total - a.total || a.chave.localeCompare(b.chave));
  return { de, parcial: inicio < desde, total: lista.length, visitas, comClique: comClique.size, taxa: visitas ? Math.min(1, comClique.size / visitas) : 0,
    dias: Object.fromEntries(dias), produtos: ordenar(produtos), paginas: ordenar(paginas), lugares: ordenar(lugares) };
}

export const semAcento = texto => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* Filtro da consulta quando só os cliques interessam (aba Produtos). */
export const SO_CLIQUES = { pagina: `like.${PREFIXO_CLIQUE}*` };

/* Mesmo código que js/ui/analytics.js grava: o endereço da loja leva o código do afiliado, por isso não aparece aqui. */
export function idProduto({ href, titulo }) {
  try {
    const url = new URL(href), loja = { 'go.hotmart.com': 'hotmart', 's.shopee.com.br': 'shopee', 'shope.ee': 'shopee' }[url.hostname];
    if (loja && url.protocol === 'https:' && /^\/[a-zA-Z0-9]+\/?$/.test(url.pathname)) return loja + ':' + url.pathname.replace(/\//g, '');
    return 'loja:' + semAcento(titulo).replace(/[^a-z0-9]+/g, '-').slice(0, 60);
  } catch { return ''; }
}
export function identificarProdutos(catalogo) {
  return new Map(Object.values(catalogo || {}).flatMap(itens => Array.isArray(itens) ? itens : []).map(p => [idProduto(p), p.titulo]));
}

/* Junta os dois períodos por página: quem subiu, quem caiu e quem é novidade. */
export function compararPaginas(atual, anterior) {
  const antes = new Map(anterior.paginas.map(p => [p.pagina, p.total]));
  const lista = atual.paginas.map(p => ({ ...p, anterior: antes.get(p.pagina) || 0 }));
  for (const p of anterior.paginas) if (!atual.paginas.some(a => a.pagina === p.pagina)) lista.push({ pagina: p.pagina, total: 0, visitantes: 0, anterior: p.total });
  return lista.map(p => ({ ...p, diferenca: p.total - p.anterior }));
}
export function agruparAssuntos(paginas) {
  const grupos = new Map();
  for (const p of paginas) {
    const nome = grupoPagina(p.pagina);
    if (!grupos.has(nome)) grupos.set(nome, { nome, total: 0, anterior: 0 });
    grupos.get(nome).total += p.total;
    grupos.get(nome).anterior += p.anterior;
  }
  return [...grupos.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}
export const escapar = texto => String(texto).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Qualquer visitante pode gravar um "endereço" na tabela de acessos. Só vira link o que tem formato de página
   do portal, sempre a partir da raiz; "javascript:", outro site ou texto estranho aparece como texto. */
export function linkPagina(pagina) {
  const endereco = enderecoPagina(pagina), nome = escapar(tituloPagina(endereco));
  return /^[\w-]+(?:\/[\w-]+)*(?:\.html|\/)?$/.test(endereco) ? `<a href="/${endereco}" target="_blank" rel="noopener">${nome}</a>` : nome;
}

/* Evita fórmulas ao abrir textos de origem externa em planilhas. */
export function celulaCSV(valor) {
  let texto = String(valor ?? '');
  if (/^[\s]*[=+@-]/.test(texto) || /^[\t\r\n]/.test(texto)) texto = "'" + texto;
  return '"' + texto.replace(/"/g, '""') + '"';
}

export function gerarCSV(dados, anterior, periodo, cliques = null, nomeProduto = id => id) {
  const linhas = [
    ['Universo Segurança Pública — audiência'], ['Período', periodo.inicio, periodo.fim],
    ['Comparação', periodo.anteriorInicio, periodo.anteriorFim], ['Fuso', FUSO], [],
    ['Indicador', 'Período selecionado', 'Período anterior'],
    ['Acessos', dados.total, anterior.total], ['Sessões únicas', dados.visitantes, anterior.visitantes],
    ['Páginas por sessão identificada', dados.profundidade, anterior.profundidade],
    ['Média diária', dados.media, anterior.media], ['Páginas distintas', dados.paginas.length, anterior.paginas.length],
    ['Cliques em produtos' + (cliques?.parcial ? ' (contagem desde ' + cliques.de + ')' : ''), cliques ? cliques.total : 'sem contagem no período'], [],
    ['Dia', 'Sessões diárias', 'Acessos'], ...dados.dias.map(d => [d.dia, d.visitantes, d.total]), [],
    ['Página', 'Sessões', 'Acessos', 'Participação (%)', 'Acessos no período anterior', 'Nome da página', 'Cliques em produtos'],
    ...compararPaginas(dados, anterior).map(p => [p.pagina, p.visitantes, p.total, dados.total ? 100 * p.total / dados.total : 0, p.anterior, tituloPagina(p.pagina), cliques ? cliques.paginas.find(c => c.chave === p.pagina)?.total || 0 : '']), [],
    ['Produto aberto', 'Cliques', 'Página que mais levou a ele'], ...(cliques?.produtos || []).map(p => [nomeProduto(p.chave), p.total, tituloPagina(p.pagina)]), [],
    ['Origem observada no período', 'Sessões'], ...dados.origens.map(o => [o.origem, o.sessoes]), [],
    ['Hora de Brasília', 'Acessos'], ...dados.horas.map((v, i) => [i + ':00', v]), [],
    ['Dia da semana', 'Acessos'], ...dados.semana.map((v, i) => [DIAS_SEMANA[i], v])
  ];
  return '\uFEFF' + linhas.map(linha => linha.map(v => celulaCSV(typeof v === 'number' ? String(v).replace('.', ',') : v)).join(';')).join('\r\n');
}
