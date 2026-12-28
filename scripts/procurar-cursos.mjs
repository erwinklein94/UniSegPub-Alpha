/* Procura os melhores cursos da Hotmart sobre um assunto. Só lê e imprime.
     node scripts/procurar-cursos.mjs pmmg militar-de-minas -- cfo oficial
   Antes do "--", trechos que o endereço do produto deve ter (basta um); depois, trechos a evitar.
   Usa o índice público de produtos da Hotmart, não a busca do site, que o robots.txt dela não permite. */
import { consultar, porPartes } from './lib/hotmart.mjs';
const [buscar, evitar = []] = process.argv.slice(2).join(' ').split(/\s*--\s*/).map(p => p.split(/\s+/).filter(Boolean));
if (!buscar?.length) { console.log('Uso: node scripts/procurar-cursos.mjs PALAVRA... [-- EVITAR...]'); process.exit(1); }
const LIMITE = Number(process.env.LIMITE || 800);
const tem = (endereco, palavras) => palavras.some(p => new RegExp(`(^|[/-])${p}([/-]|$)`).test(endereco));

const indice = await (await fetch('https://hotmart.com/product-page/public/sitemap/sitemap_index.xml')).text();
const mapas = [...indice.matchAll(/<loc>([^<]+\.xml)<\/loc>/g)].map(m => m[1]);
const achados = (await porPartes(mapas, async mapa => {
  const xml = await (await fetch(mapa)).text().catch(() => '');
  return [...xml.matchAll(/<loc>(https:\/\/hotmart\.com\/pt-br\/marketplace\/produtos\/([^/<]+)\/([A-Z]\d+[A-Z]))<\/loc>/g)]
    .filter(([, , nome]) => tem(nome, buscar) && !tem(nome, evitar)).map(([, url, , referencia]) => [referencia, url]);
})).flat();
// Número maior no código = produto mais novo. Os mais novos vêm primeiro se houver mais que o limite.
const unicos = [...new Map(achados)].sort(([a], [b]) => Number(b.slice(1, -1)) - Number(a.slice(1, -1)));
console.log(`${unicos.length} produtos no índice; lendo ${Math.min(unicos.length, LIMITE)}.`);

const lidos = await porPartes(unicos.slice(0, LIMITE), async ([, url]) => ({ url, ...await consultar(url) }));
/* Média ponderada: poucas avaliações puxam a nota para 3,5, e quem tem mais alunos desempata. */
const peso = p => { const [nota, total] = p.nota || [0, 0]; return (nota * total + 3.5 * 5) / (total + 5) + Math.log10(1 + p.alunos) / 10; };
const vende = lidos.filter(p => p.situacao === 'à venda').sort((a, b) => peso(b) - peso(a));
console.log(`À venda: ${vende.length}. Venda desligada ou sem página: ${lidos.filter(p => ['venda desligada', 'sem página'].includes(p.situacao)).length}. Não deu para ler: ${lidos.filter(p => p.situacao === 'desconhecida').length}.\n`);
for (const p of vende.slice(0, Number(process.env.MOSTRAR || 15)))
  console.log(`${p.referencia} · ${p.nota ? `nota ${p.nota[0].toFixed(1)} (${p.nota[1]})` : 'sem nota'} · ${p.alunos || '?'} alunos · ${p.publicado || 'sem data'} · ${p.modulos.length || '?'} módulos\n  ${p.nome.slice(0, 110)} | ${p.produtor.slice(0, 50)}\n  ${p.url}`);
