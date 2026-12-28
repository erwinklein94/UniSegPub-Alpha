/* Conversa com a API oficial de afiliados da Shopee: confere os itens do site, procura novos e inclui os escolhidos.
     node scripts/shopee-produtos.mjs            confere e procura
     node scripts/shopee-produtos.mjs --gravar   também inclui os itens de data/produtos/shopee.json
   Roda no GitHub (.github/workflows/conferir-produtos.yml), onde ficam guardados SHOPEE_APP_ID e SHOPEE_APP_SECRET.
   Sem os dois, só avisa. Os registros do GitHub são públicos: comissão nunca é impressa. */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { autorizacao, filtrosOfertas, normalizarOferta, urlProduto } from '../supabase/functions/shopee-integration/handler.js';
import { anotarResumo, baixarFoto, gravarDados, lerCatalogo, lerDados, produtosDe } from './lib/catalogo.mjs';
import { porPartes } from './lib/hotmart.mjs';
import { nomeDeArquivo } from './incluir-produtos.mjs';

const ENDERECO = 'https://open-api.affiliate.shopee.com.br/graphql';
const CAMPOS = 'itemId shopId productName imageUrl productLink sales ratingStar priceMin priceMax commissionRate commission shopName';
const numeros = endereco => /\/(\d+)\/(\d+)\/?$/.exec(new URL(endereco).pathname)?.slice(1) || null;

export function criarCliente({ appId, segredo, buscar = fetch }) {
  async function pedir(query) {
    const corpo = JSON.stringify({ query });
    const resposta = await buscar(ENDERECO, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json', Authorization: await autorizacao(appId, segredo, corpo) }, body: corpo });
    // A Shopee devolve erro com HTTP 200. Só o código vai para o registro, que é público.
    const dados = resposta.ok ? await resposta.json() : { errors: [{ extensions: { code: 'HTTP ' + resposta.status } }] };
    if (dados.errors?.length) throw Error(`a Shopee recusou o pedido (código ${dados.errors.map(e => e.extensions?.code ?? '?').join(', ')})`);
    return dados.data;
  }
  const ofertas = async filtro => (await pedir(`{productOfferV2(${filtro}){nodes{${CAMPOS}}}}`)).productOfferV2.nodes.map(normalizarOferta);
  return {
    procurar: palavras => { const { keyword } = filtrosOfertas(new URL('https://x/?' + new URLSearchParams({ busca: palavras }))); return ofertas(`keyword:${JSON.stringify(keyword)},sortType:2,page:1,limit:20`); },
    item: async ([loja, item]) => (await ofertas(`shopId:${loja},itemId:${item},page:1,limit:1`)).find(o => o.itemId === item) || null,
    async link(produto) {
      const { shortLink } = (await pedir(`mutation{generateShortLink(input:{originUrl:${JSON.stringify(urlProduto(produto))},subIds:["universosegpub"]}){shortLink}}`)).generateShortLink;
      if (!/^https:\/\/(s\.shopee\.com\.br|shope\.ee)\/[a-zA-Z0-9]+\/?$/.test(shortLink)) throw Error('a Shopee devolveu um link inesperado');
      return shortLink;
    }
  };
}

/* Só o que já vendeu bastante e foi bem avaliado, do mais vendido para o menos. */
export const melhores = ofertas => ofertas.filter(o => o.avaliacao >= 4.6 && o.vendas >= 500).sort((a, b) => b.vendas - a.vendas).slice(0, 8);

/* Sem a comissão, que é informação da conta. */
export const linhaOferta = o => `  ${o.vendas} vendas · nota ${o.avaliacao} · R$ ${o.preco} · ${o.titulo.slice(0, 90)}\n    ${o.produto}`;

/* O link curto da Shopee aponta para o endereço que tem o número da loja e do item. */
async function numerosDoLink(href) {
  try { return numeros((await fetch(href, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20000) })).headers.get('location')); } catch { return null; }
}

async function principal() {
  const { SHOPEE_APP_ID: appId, SHOPEE_APP_SECRET: segredo } = process.env;
  if (!appId || !segredo) return console.log('Shopee: ainda sem AppID e senha nos segredos do GitHub. Nada foi conferido.');
  const cliente = criarCliente({ appId, segredo }), dados = lerDados(), pedido = JSON.parse(fs.readFileSync('data/produtos/shopee.json', 'utf8'));
  const itens = produtosDe('s.shopee.com.br', await lerCatalogo(), dados).filter(p => p.ativo !== false);
  const respostas = await porPartes(itens, async p => {
    const n = await numerosDoLink(p.href);
    return { titulo: p.titulo, situacao: !n ? 'não deu para ler o link' : await cliente.item(n) ? 'na loja' : 'fora da API' };
  }, 3);
  // Item ausente da API pode só ter saído do programa de afiliados: fica para uma pessoa conferir.
  const ausentes = respostas.filter(r => r.situacao !== 'na loja');
  console.log(`Shopee: ${respostas.length} itens do site, ${ausentes.length} para conferir.`);
  for (const r of ausentes) console.log(`  ${r.situacao}: ${r.titulo}`);
  for (const palavras of pedido.procurar) {
    console.log(`\nMais vendidos em "${palavras}":`);
    for (const o of melhores(await cliente.procurar(palavras))) console.log(linhaOferta(o));
  }
  if (!process.argv.includes('--gravar')) return;
  const novos = pedido.incluir.filter(p => !dados.incluidos.some(i => i.referencia === numeros(p.produto).join('/')));
  for (const { produto, ...texto } of novos) {
    const n = numeros(produto), oferta = await cliente.item(n);
    if (!oferta) { console.log(`✗ ${texto.titulo}: não está na API da Shopee.`); process.exitCode = 1; continue; }
    const src = `img/SHOPEE/${nomeDeArquivo(texto.titulo)}.webp`;
    await baixarFoto(oferta.imagem, src);
    dados.incluidos.push({ referencia: n.join('/'), ...texto, href: await cliente.link(produto), imagem: { src, alt: texto.titulo } });
    anotarResumo([`Entrou no site: ${texto.titulo} (Shopee).`]);
    console.log(`✓ ${texto.titulo}`);
  }
  if (novos.length) gravarDados(dados);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
