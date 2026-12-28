/* Lê a página pública de um produto da Hotmart (o robots.txt dela permite) e diz se ele está à venda.
   Não usa conta nem senha. Nas sessões do Claude na nuvem, rode com NODE_USE_ENV_PROXY=1. */
const CABECALHOS = { 'User-Agent': 'Mozilla/5.0 (compatible; verificacao-de-links)', 'Accept-Language': 'pt-BR' };
const texto = valor => String(valor || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// O painel usa a mesma regra para aceitar um link.
export { linkAfiliado } from '../../js/pages/admin-aprovados-modelo.js';

export function interpretar(html) {
  let perfil;
  try { perfil = JSON.parse(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html)[1]).props.pageProps.profile; } catch { return null; }
  const p = perfil?.product, notas = perfil?.customerReview;
  if (!p) return null;
  return { vende: perfil.salesEnabled, referencia: p.producerReferenceCode, nome: texto(p.name), produtor: texto(p.hotmarter?.name),
    nota: notas?.totalReviews ? [Math.round(notas.rating * 10) / 10, notas.totalReviews] : null, alunos: perfil.totalUsers || 0,
    publicado: String(p.publicationDate || '').slice(0, 10), garantia: p.dataSheet?.warranty || null, imagem: p.avatar || '',
    modulos: (perfil.productSummary?.modules || []).map(m => `${texto(m.title)} (${(m.content || []).length})`), texto: texto(p.copy) };
}

/* situacao: "à venda", "venda desligada", "sem página" ou "desconhecida". Só as três primeiras são certeza. */
export async function consultar(url, buscar = fetch) {
  try {
    const resposta = await buscar(url, { headers: CABECALHOS, signal: AbortSignal.timeout(30000) });
    if ([404, 410].includes(resposta.status)) return { situacao: 'sem página' };
    if (!resposta.ok) return { situacao: 'desconhecida', motivo: 'HTTP ' + resposta.status };
    const dados = interpretar(await resposta.text());
    if (typeof dados?.vende !== 'boolean') return { situacao: 'desconhecida', motivo: 'a página não informa se vende' };
    return { situacao: dados.vende ? 'à venda' : 'venda desligada', ...dados };
  } catch (erro) { return { situacao: 'desconhecida', motivo: erro.cause?.code || erro.message }; }
}

/* Executa `tarefa` para cada item, poucos por vez, para não pesar no site consultado. */
export async function porPartes(itens, tarefa, juntos = 5) {
  const respostas = new Array(itens.length);
  let proximo = 0;
  await Promise.all(Array.from({ length: Math.min(juntos, itens.length) }, async () => {
    while (proximo < itens.length) { const i = proximo++; respostas[i] = await tarefa(itens[i], i); }
  }));
  return respostas;
}
