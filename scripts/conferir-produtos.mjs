/* Confere na página pública da Hotmart se cada produto do site ainda está à venda.
     node scripts/conferir-produtos.mjs            só mostra
     node scripts/conferir-produtos.mjs --gravar   tira do site o que parou, devolve o que voltou e atualiza as notas
   Roda todo dia em .github/workflows/conferir-produtos.yml. Na dúvida, não muda nada.
   Com --forcar, aceita uma mudança grande depois que alguém conferiu. */
import { pathToFileURL } from 'node:url';
import { consultar, linkAfiliado, porPartes } from './lib/hotmart.mjs';
import { anotarResumo, codigoDe, gravarDados, lerCatalogo, lerDados, produtosDe, semCampanha } from './lib/catalogo.mjs';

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

async function principal() {
  const dados = lerDados(), catalogo = await lerCatalogo(), produtos = produtosDe('go.hotmart.com', catalogo, dados);
  const titulos = new Map(produtos.map(p => [semCampanha(p.href), p]));
  const enderecos = [...new Set([...titulos.keys(), ...dados.fora.filter(e => e.startsWith('https://go.hotmart.com/'))])];
  const ler = async endereco => {
    const p = titulos.get(endereco);
    return { endereco, titulo: p?.titulo || 'produto que já saiu do catálogo', pausado: p?.ativo === false, ...await consultar(linkAfiliado(endereco) || endereco) };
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
  const d = decidir(dados, respostas, process.argv.includes('--forcar'));
  const resumo = [...d.sairam.map(r => `Saiu do site: ${r.titulo} (${r.situacao} na Hotmart).`), ...d.voltaram.map(r => `Voltou a vender: ${r.titulo}${r.pausado ? ' (continua pausado no painel)' : ''}.`)];
  console.log(`\n${respostas.length} conferidos; ${d.sairam.length} pararam, ${d.voltaram.length} voltaram, ${d.duvidas.length} sem resposta clara.`);
  console.log(resumo.join('\n') || 'Nenhum produto saiu ou voltou.');
  if (d.travou) { console.error('\nNada foi mudado: a diferença é grande demais para ser verdade sem conferir. Veja docs/REVISAO-PRODUTOS.md.'); process.exitCode = 1; return; }
  if (!d.mudou || !process.argv.includes('--gravar')) return;
  gravarDados(d.dados);
  anotarResumo(resumo.length ? resumo : ['Notas da Hotmart atualizadas.']);
  console.log('Lista do site atualizada.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
