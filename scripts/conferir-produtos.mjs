/* Confere na página pública da Hotmart se cada produto do site ainda está à venda.
     node scripts/conferir-produtos.mjs            só mostra
     node scripts/conferir-produtos.mjs --gravar   tira do site o que parou, devolve o que voltou e atualiza as notas
   Também junta o texto próprio ao curso aprovado que a pessoa pôs no ar pelo painel, e avisa se o link abre outro.
   Roda todo dia em .github/workflows/conferir-produtos.yml. Na dúvida, não muda nada.
   Com --forcar, aceita uma mudança grande depois que alguém conferiu. */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { consultar, linkAfiliado, porPartes } from './lib/hotmart.mjs';
import { anotarResumo, codigoDe, gravarDados, lerCatalogo, lerDados, produtosDe, semCampanha, vitrine } from './lib/catalogo.mjs';
import { montar } from './incluir-produtos.mjs';

const PAROU = ['venda desligada', 'sem página'], LIMITE = 5;

/* Recebe a parte automática e as respostas da loja; devolve os dados novos e o que mudou. */
export function decidir(dados, respostas, forcar = false) {
  const fora = new Set(dados.fora), notas = { ...dados.notas };
  const sairam = respostas.filter(r => PAROU.includes(r.situacao) && !fora.has(r.endereco));
  const voltaram = respostas.filter(r => r.situacao === 'à venda' && fora.has(r.endereco));
  const duvidas = respostas.filter(r => r.situacao === 'desconhecida');
  // Muita coisa caindo de uma vez, ou quase nada respondendo, costuma ser defeito da consulta e não da loja.
  const travou = !forcar && (sairam.length > LIMITE || duvidas.length > respostas.length / 2);
  for (const r of sairam) fora.add(r.endereco);
  for (const r of voltaram) fora.delete(r.endereco);
  // Nota nova só entra se a média mudou ou se há 10% mais avaliações: evita publicar o site todo dia por quase nada.
  for (const { endereco, situacao, nota } of respostas) {
    const antiga = notas[codigoDe(endereco)];
    if (situacao === 'à venda' && nota?.[1] >= 5 && (!antiga || antiga[0] !== nota[0] || nota[1] >= antiga[1] * 1.1)) notas[codigoDe(endereco)] = nota;
  }
  const novos = travou ? dados : { ...dados, fora: [...fora], notas: Object.fromEntries(Object.entries(notas).sort(([a], [b]) => a.localeCompare(b))) };
  return { sairam, voltaram, duvidas, travou, dados: novos, mudou: JSON.stringify(novos) !== JSON.stringify(dados) };
}

/* Link salvo no painel que leva a um curso com texto pronto: o site ganha a ficha e o prazo dele. O painel continua
   mandando no nome e na pausa. Se o nome é de um curso e o link é de outro, só avisa. */
export function ligarFichas(dados, respostas, candidatos) {
  const ligados = [], trocados = []; let { incluidos } = dados;
  for (const r of respostas) {
    if (!r.noPainel || r.situacao !== 'à venda') continue;
    const esperado = Object.keys(candidatos).find(codigo => candidatos[codigo].titulo === r.titulo);
    if (esperado && esperado !== r.referencia) { trocados.push(r); continue; }
    const { produto } = montar({ link: linkAfiliado(r.endereco), pagina: r, candidatos });
    if (!produto || incluidos.some(p => p.referencia === produto.referencia && codigoDe(p.href) === codigoDe(produto.href))) continue;
    incluidos = [...incluidos.filter(p => p.referencia !== produto.referencia), produto]; ligados.push(produto);
  }
  return { dados: { ...dados, incluidos }, ligados, trocados };
}

/* O site já não repete link, nome e foto. Aqui aparece o que só se vê pela página de venda: o mesmo curso em dois
   links, e as instituições com mais de um curso, para quem revisa decidir se é a mesma prova. */
export function parecidos(catalogo, respostas, { links, relevancia: R } = vitrine()) {
  const referencia = new Map(respostas.map(r => [codigoDe(r.endereco), r.referencia]));
  const noSite = Object.entries(links.prepararVitrine(catalogo)).filter(([, lista]) => Array.isArray(lista))
    .flatMap(([categoria, lista]) => lista.map(p => ({ ...p, categoria }))).filter(p => p.ativo !== false && links.permitido(p.href));
  const juntar = chaves => { const grupos = new Map(); for (const p of noSite) for (const c of chaves(p)) grupos.set(c, [...(grupos.get(c) || []), p.titulo]); return [...grupos].filter(([, nomes]) => nomes.length > 1); };
  return { iguais: juntar(p => [referencia.get(codigoDe(p.href))].filter(Boolean)), daInstituicao: juntar(p => R.tipo(p, p.categoria) === 'curso' ? R.classificar(p).instituicoes : []) };
}

async function principal() {
  const dados = lerDados(), { candidatos } = JSON.parse(fs.readFileSync('data/produtos/candidatos.json', 'utf8'));
  const porEndereco = (catalogo, incluidos) => new Map(produtosDe('go.hotmart.com', catalogo, { incluidos }).map(p => [semCampanha(p.href), p]));
  const catalogo = await lerCatalogo(), doPainel = porEndereco(catalogo, []), titulos = new Map([...porEndereco({}, dados.incluidos), ...doPainel]);
  const enderecos = [...new Set([...titulos.keys(), ...dados.fora.filter(e => e.startsWith('https://go.hotmart.com/'))])];
  const ler = async endereco => {
    const p = titulos.get(endereco);
    return { endereco, titulo: p?.titulo || 'produto que já saiu do catálogo', pausado: p?.ativo === false, noPainel: doPainel.has(endereco), ...await consultar(linkAfiliado(endereco) || endereco) };
  };
  let respostas = await porPartes(enderecos, ler);
  // Antes de tirar um produto do ar, pergunta de novo.
  const suspeitos = respostas.filter(r => PAROU.includes(r.situacao) && !dados.fora.includes(r.endereco));
  if (suspeitos.length) {
    await new Promise(seguir => setTimeout(seguir, 15000));
    const outraVez = new Map((await porPartes(suspeitos, r => ler(r.endereco))).map(r => [r.endereco, r]));
    respostas = respostas.map(r => outraVez.get(r.endereco) || r);
  }
  for (const r of respostas) console.log(`${r.situacao.padEnd(15)} ${r.nota ? `${r.nota[0].toFixed(1)} (${r.nota[1]})`.padEnd(10) : '—'.padEnd(10)} ${codigoDe(r.endereco)}  ${r.titulo.slice(0, 80)}${r.pausado ? ' [pausado no painel]' : ''}${r.motivo ? ` [${r.motivo}]` : ''}`);
  const d = decidir(dados, respostas, process.argv.includes('--forcar')), l = ligarFichas(d.dados, respostas, candidatos);
  const p = parecidos(catalogo, respostas);
  for (const [inst, nomes] of p.daInstituicao) console.log(`Mais de um curso no site para ${inst.toUpperCase()}: ${nomes.join(' | ')}`);
  const resumo = [...p.iguais.map(([, nomes]) => `CONFIRA NO PAINEL: é o mesmo curso, com links diferentes: ${nomes.map(n => `"${n}"`).join(' e ')}.`), ...l.trocados.map(r => `CONFIRA NO PAINEL: "${r.titulo}" abre outro curso, "${r.nome}".`), ...l.ligados.map(p => `Texto próprio ligado ao link do painel: ${p.titulo}.`), ...d.sairam.map(r => `Saiu do site: ${r.titulo} (${r.situacao} na Hotmart).`), ...d.voltaram.map(r => `Voltou a vender: ${r.titulo}${r.pausado ? ' (continua pausado no painel)' : ''}.`)];
  console.log(`\n${respostas.length} conferidos; ${d.sairam.length} pararam, ${d.voltaram.length} voltaram, ${d.duvidas.length} sem resposta clara.`);
  console.log(resumo.join('\n') || 'Nenhum produto saiu ou voltou.');
  if (d.travou) { console.error('\nNada foi mudado: a diferença é grande demais para ser verdade sem conferir. Veja docs/REVISAO-PRODUTOS.md.'); process.exitCode = 1; return; }
  if (!(d.mudou || l.ligados.length) || !process.argv.includes('--gravar')) return;
  gravarDados(l.dados);
  anotarResumo(resumo.length ? resumo : ['Notas da Hotmart atualizadas.']);
  console.log('Lista do site atualizada.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
