/* Mostra o que conferir na revisão dos concursos: idade da última revisão, prazos, arquivos que o
   Cebraspe publicou desde então e fontes que não abrem. Só lê e imprime; não altera arquivos.
   Passo a passo da revisão: docs/REVISAO-CONCURSOS.md. Com --tudo, mostra mesmo com a revisão em dia. */
import fs from 'node:fs';
import { situacaoInicio } from '../js/pages/inicio-modelo.js';
import { EDITAIS } from './lib/editais.mjs';
const { itens, revisadoEm } = JSON.parse(fs.readFileSync('data/concursos/destaques.json', 'utf8'));
const agora = new Date(), hoje = new Date(agora - 3 * 3600000).toISOString().slice(0, 10); // horário de Brasília
const br = iso => iso.slice(0, 10).split('-').reverse().join('/');
const diasEntre = (de, ate) => Math.round((Date.parse(ate.slice(0, 10)) - Date.parse(de.slice(0, 10))) / 86400000);
const abrir = url => fetch(url, { signal: AbortSignal.timeout(30000) });

const idade = diasEntre(revisadoEm, hoje);
console.log(`Hoje: ${br(hoje)}. Última revisão: ${br(revisadoEm)}, há ${idade} dias.`);
/* Depois de 14 dias o site troca "inscrições abertas" por "atualização a conferir". A tarefa abre uma vez
   por semana: com mais de 7 dias, esperar a próxima semana deixaria a revisão vencer. */
console.log(idade > 7 ? 'HORA DE REVISAR.' : 'EM DIA: não há revisão a fazer hoje.');
if (idade <= 7 && !process.argv.includes('--tudo')) process.exit();

async function novidadesCebraspe(evento) {
  const resposta = await abrir('https://apis.cebraspe.org.br/cebraspe/eventos/' + evento);
  if (resposta.status !== 200) return [`A consulta do Cebraspe respondeu ${resposta.status}: confira a página do concurso.`];
  const dados = await resposta.json();
  const novos = [...(dados.arquivosEdital || []), ...(dados.arquivosGabarito || [])]
    .filter(a => a.dataArquivoObj >= revisadoEm && a.nomeArquivo.toLowerCase().endsWith('.pdf')).sort((a, b) => b.dataArquivoObj.localeCompare(a.dataArquivoObj));
  return [`Cebraspe: ${dados.periodoInscricao || 'sem período de inscrição'} · inscrição aberta agora: ${dados.isInscricaoAberta ? 'sim' : 'não'}`,
    novos.length ? `Arquivos desde a última revisão: ${novos.length}` : 'Nenhum arquivo novo desde a última revisão.',
    ...novos.slice(0, 12).map(a => `  ${br(a.dataArquivoObj)} ${a.descricaoArquivo} → https://cdn.cebraspe.org.br/concursos/${evento}/arquivos/${a.nomeArquivo}`)];
}
function prazo(item) {
  if (!item.fim) return 'sem prazo de inscrição registrado';
  const dias = diasEntre(hoje, item.fim);
  return `inscrição até ${br(item.fim)} (${dias < 0 ? `terminou há ${-dias} dias` : dias ? `faltam ${dias} dias` : 'termina hoje'})`;
}
const blocos = await Promise.all(itens.map(async item => {
  const evento = /^https:\/\/www\.cebraspe\.org\.br\/concursos\/([\w-]+)$/.exec(item.fonte)?.[1];
  const linhas = evento ? await novidadesCebraspe(evento).catch(erro => [`A consulta do Cebraspe falhou (${erro.message}): confira a página do concurso.`]) : ['Conferir à mão na fonte oficial.'];
  // A situação de hoje sai sem a trava dos 14 dias, para mostrar o que os prazos dizem de fato.
  return [`\n■ ${item.id} · ${situacaoInicio({ ...item, revisadoEm: hoje }, agora).texto} · ${prazo(item)}${item.pagina ? ` · página artigos/${item.pagina}` : ''}`, item.fonte, ...linhas].join('\n  ');
}));
console.log(blocos.join('\n'));

const fontes = [...new Set([...itens.flatMap(i => [i.fonte, i.fonteConfirmacao, ...(i.fontesComplementares || [])]), ...Object.values(EDITAIS).map(ed => ed.url)].filter(Boolean))];
const codigos = await Promise.all(fontes.map(url => abrir(url).then(r => { r.body?.cancel(); return r.status; }, erro => erro.cause?.code || erro.name)));
const falhas = fontes.map((url, i) => [codigos[i], url]).filter(([codigo]) => codigo !== 200);
console.log(`\n${fontes.length} fontes testadas; ${falhas.length} não abriram por aqui${falhas.length ? ':' : '.'}`);
for (const [codigo, url] of falhas) console.log(`  ${codigo} ${url}`);
