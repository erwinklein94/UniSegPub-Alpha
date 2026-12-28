import { somarDias, enderecoPagina } from './admin-analytics.js?v=20261228painel1';

export function preencherDias(linhas, inicio, fim) {
  const mapa = new Map(linhas.map(l => [l.date, l]));
  const dias = [];
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) dias.push({ date: dia.replaceAll('-', ''), activeUsers: 0, sessions: 0, screenPageViews: 0, ...mapa.get(dia.replaceAll('-', '')) });
  return dias;
}

/* Nomes que o Google usa para os canais, em linguagem comum. Canal desconhecido aparece como veio. */
export const CANAIS = {
  'Organic Search': 'Busca (Google, Bing…)', Direct: 'Direto ou origem não informada', Referral: 'Links em outros sites',
  'Organic Social': 'Redes sociais', 'Organic Video': 'Vídeos', 'Paid Search': 'Anúncio pago na busca', 'Paid Social': 'Anúncio pago em rede social',
  Email: 'E-mail', Display: 'Anúncio em outros sites', 'Cross-network': 'Anúncio do Google em vários canais', Unassigned: 'Não identificado'
};
export const nomeCanal = canal => Object.hasOwn(CANAIS, canal) ? CANAIS[canal] : canal || 'Não identificado';

/* O Google devolve o país em inglês; a tradução vem do próprio navegador. */
let paises = null;
export function nomePais(pais) {
  if (!paises) {
    paises = new Map();
    const ingles = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }), portugues = new Intl.DisplayNames('pt-BR', { type: 'region', fallback: 'none' });
    for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) { const codigo = String.fromCharCode(a, b), nome = ingles.of(codigo); if (nome && !paises.has(nome)) paises.set(nome, portugues.of(codigo)); }
  }
  return paises.get(pais) || (!pais || pais === '(not set)' ? 'Não identificado' : pais);
}

/* O relatório traz só as 50 primeiras páginas: ausência na lista anterior só é novidade quando a lista estava completa. */
export function compararPaginasGoogle(atual, anterior) {
  const antes = new Map((anterior?.linhas || []).map(l => [enderecoPagina(l.pagePath), l.screenPageViews]));
  const completa = !!anterior && anterior.totalLinhas <= anterior.linhas.length;
  return atual.linhas.map(l => {
    const pagina = enderecoPagina(l.pagePath), conhecida = antes.has(pagina);
    return { pagina, total: l.screenPageViews, pessoas: l.activeUsers, anterior: conhecida ? antes.get(pagina) : completa ? 0 : null, diferenca: conhecida ? l.screenPageViews - antes.get(pagina) : completa ? l.screenPageViews : null };
  });
}
