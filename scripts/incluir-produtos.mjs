/* Põe na loja os cursos da Hotmart dos links de afiliado recebidos, sem passar pelo painel. Se o mesmo link já
   estiver no painel, só junta a ele o texto próprio e o prazo do curso.
     node scripts/incluir-produtos.mjs LINK [LINK...]        inclui, ou troca o link de um já incluído
     node scripts/incluir-produtos.mjs --retirar CODIGO...   tira um produto que entrou por aqui
   O programa descobre qual curso é cada link. O texto do anúncio precisa estar em data/produtos/candidatos.json.
   Passo a passo em docs/REVISAO-PRODUTOS.md. */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { consultar, linkAfiliado, porPartes } from './lib/hotmart.mjs';
import { baixarFoto, codigoDe, gravarDados, lerCatalogo, lerDados, produtosDe, vitrine } from './lib/catalogo.mjs';

export const nomeDeArquivo = titulo => titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');

/* Diz por que um link não pode entrar, ou monta o produto do jeito que o site espera. */
export function montar({ link, pagina, candidatos, noPainel = new Map() }) {
  if (!link) return { recusado: 'não é um link de afiliado da Hotmart (precisa ser go.hotmart.com/CÓDIGO)' };
  if (pagina.situacao !== 'à venda') return { recusado: `${pagina.situacao}${pagina.motivo ? ` (${pagina.motivo})` : ''}` };
  if (codigoDe(link) === pagina.referencia.toLowerCase()) return { recusado: `é o link do próprio produtor de "${pagina.nome}": não rende comissão. Peça a afiliação e copie o seu link` };
  const salvo = noPainel.get(pagina.referencia);
  if (salvo && codigoDe(salvo.href) !== codigoDe(link)) return { recusado: `"${pagina.nome}" já está no painel como "${salvo.titulo}", com outro link` };
  const pronto = candidatos[pagina.referencia];
  if (!pronto) return { recusado: `falta o texto do anúncio de "${pagina.nome}" (${pagina.produtor}) em data/produtos/candidatos.json, na chave ${pagina.referencia}` };
  const { categoria, titulo, descricao, ficha, destaque, ate, noLugarDe } = pronto;
  return { produto: { categoria, referencia: pagina.referencia, ...(ate && { ate }), ...(noLugarDe && { noLugarDe }), ...(destaque && { destaque }), titulo, descricao, href: link,
    imagem: { src: `img/HOTMART/${nomeDeArquivo(titulo)}.webp`, alt: titulo }, ficha } };
}

/* Em quais páginas o produto aparece entre as ofertas, e se é a principal. */
function ondeAparece(href, catalogo) {
  const { links, relevancia } = vitrine(), completo = links.prepararVitrine(catalogo), paginas = [];
  for (const arquivo of fs.readdirSync('artigos').filter(nome => nome.endsWith('.html'))) {
    const secao = /<section[^>]*\bdata-ofertas\b[^>]*>/.exec(fs.readFileSync('artigos/' + arquivo, 'utf8'))?.[0];
    if (!secao) continue;
    const dado = nome => new RegExp(`data-${nome}="([^"]*)"`).exec(secao)?.[1] || undefined;
    const ofertas = relevancia.selecionar(completo, { inst: dado('inst'), limite: Number(dado('limite')) || 3, treino: dado('treino'), tema: dado('tema'), permitido: links.permitido });
    const posicao = ofertas.findIndex(p => p.href === href);
    if (posicao >= 0) paginas.push(arquivo.replace('.html', '') + (posicao ? '' : ' (principal)'));
  }
  return paginas;
}

async function principal([opcao, ...resto]) {
  const dados = lerDados();
  if (opcao === '--retirar') {
    const codigos = new Set(resto.map(valor => codigoDe(valor))), saem = dados.incluidos.filter(p => codigos.has(codigoDe(p.href)) || codigos.has(p.referencia.toLowerCase()));
    gravarDados({ ...dados, incluidos: dados.incluidos.filter(p => !saem.includes(p)) });
    console.log(saem.length ? saem.map(p => `Retirado: ${p.titulo}. A foto ${p.imagem.src} pode ser apagada.`).join('\n') : 'Nenhum produto incluído por aqui tem esse código.');
    return;
  }
  const catalogo = await lerCatalogo(), { candidatos } = JSON.parse(fs.readFileSync('data/produtos/candidatos.json', 'utf8'));
  const doPainel = produtosDe('go.hotmart.com', catalogo, { incluidos: [] });
  const noPainel = new Map((await porPartes(doPainel, async p => [(await consultar(linkAfiliado(p.href) || p.href)).referencia, p])).filter(([referencia]) => referencia));
  const prontos = [];
  for (const valor of [opcao, ...resto].filter(Boolean)) {
    const link = linkAfiliado(valor), { produto, recusado } = montar({ link, pagina: link && await consultar(link), candidatos, noPainel });
    if (recusado) { console.log(`✗ ${valor}: ${recusado}.`); process.exitCode = 1; continue; }
    if (!fs.existsSync(produto.imagem.src)) console.log(`Foto ${produto.imagem.src}: ${await baixarFoto((await consultar(link)).imagem, produto.imagem.src)}`);
    dados.incluidos = [...dados.incluidos.filter(p => p.referencia !== produto.referencia), produto];
    prontos.push(produto);
  }
  if (!prontos.length) return console.log('Nada foi incluído.');
  gravarDados(dados);
  for (const p of prontos) console.log(`✓ ${p.titulo}\n  ${ondeAparece(p.href, catalogo).join(', ') || 'só na página de produtos'}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal(process.argv.slice(2));
