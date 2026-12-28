/* Dados da loja para os scripts de produtos: o catálogo do painel, pela mesma leitura pública que o site faz,
   e a parte automática de js/services/produtos-disponibilidade.js. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
const ARQUIVO = 'js/services/produtos-disponibilidade.js', MARCAS = /(\/\*<dados>\*\/)([\s\S]*?)(\/\*<\/dados>\*\/)/;
export const lerDados = () => JSON.parse(MARCAS.exec(fs.readFileSync(ARQUIVO, 'utf8'))[2]);
export function gravarDados(dados) {
  fs.writeFileSync(ARQUIVO, fs.readFileSync(ARQUIVO, 'utf8').replace(MARCAS, (_, abre, __, fecha) => abre + JSON.stringify(dados, null, 2) + fecha));
}
export async function lerCatalogo() {
  const codigo = fs.readFileSync('js/services/dados-portal.js', 'utf8');
  const [base, chave] = [/SUPABASE_URL = '([^']+)'/, /SUPABASE_PUBLISHABLE_KEY = '([^']+)'/].map(padrao => padrao.exec(codigo)[1]);
  const resposta = await fetch(`${base}/rest/v1/datasets?select=conteudo&chave=eq.UNISEGPUB_PRODUTOS`, { headers: { apikey: chave, Authorization: 'Bearer ' + chave }, signal: AbortSignal.timeout(30000) });
  const conteudo = resposta.ok && (await resposta.json())[0]?.conteudo;
  if (!conteudo) throw Error(`O catálogo do painel não abriu (HTTP ${resposta.status}).`);
  return conteudo;
}
export const semCampanha = href => href.split(/[?#]/)[0].replace(/\/+$/, '');
export const codigoDe = href => semCampanha(href).split('/').pop().toLowerCase();
/* Produtos do painel e os incluídos, uma vez cada, só os da loja pedida. */
export function produtosDe(hospedeiro, catalogo, dados) {
  const todos = [...Object.values(catalogo).filter(Array.isArray).flat(), ...dados.incluidos].filter(p => String(p.href).startsWith(`https://${hospedeiro}/`));
  return [...new Map(todos.map(p => [semCampanha(p.href), p])).values()];
}
/* Na rotina do GitHub, o resumo vira a mensagem do commit e o texto da execução. */
export function anotarResumo(linhas) {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, linhas.join('\n') + '\n');
  if (process.env.RUNNER_TEMP) fs.appendFileSync(path.join(process.env.RUNNER_TEMP, 'resumo.txt'), linhas.join('\n') + '\n');
}
/* As mesmas regras de vitrine que rodam no navegador, com os dados que estão no disco agora. */
export function vitrine() {
  const janela = { URL };
  janela.window = janela;
  vm.createContext(janela);
  for (const nome of ['produtos-disponibilidade', 'produtos-relevancia']) vm.runInContext(fs.readFileSync(`js/services/${nome}.js`, 'utf8'), janela);
  return { links: janela.UNISEGPUB_LINKS_PRODUTOS, relevancia: janela.UNISEGPUB_RELEVANCIA };
}
/* Baixa a foto e guarda em WebP. Devolve as medidas. */
export async function baixarFoto(endereco, destino) {
  if (new URL(endereco).protocol !== 'https:') throw Error('endereço da foto sem https');
  const resposta = await fetch(endereco, { signal: AbortSignal.timeout(30000) });
  if (!resposta.ok || !/^image\//.test(resposta.headers.get('content-type') || '')) throw Error(`a foto não abriu (HTTP ${resposta.status})`);
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'foto-'));
  try {
    const original = path.join(pasta, 'original');
    fs.writeFileSync(original, Buffer.from(await resposta.arrayBuffer()));
    return execFileSync('python3', ['-I', 'scripts/lib/imagem.py', original, destino], { encoding: 'utf8' }).trim();
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}
