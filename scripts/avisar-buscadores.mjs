/* Avisa o Bing e os outros buscadores do IndexNow quais páginas mudaram na publicação.
   O Google não participa do IndexNow: ele continua usando o sitemap e o Search Console.
   Uso: node scripts/avisar-buscadores.mjs <commit anterior> [--ver]   (--ver só mostra a lista)
   A chave abaixo é pública por definição: serve para o buscador confirmar que o aviso é do próprio site. */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const SITE = 'https://universosegpub.com.br/', CHAVE = '67c5755a21ceb5a9277374f3b6a8b225';
export const enderecosDoSitemap = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
/* Só entram páginas que estão no sitemap; admin, 404 e páginas ocultas ficam de fora. */
export const paginasAlteradas = (arquivos, sitemap) => {
  const publicas = new Set(enderecosDoSitemap(sitemap));
  return [...new Set(arquivos.filter(a => a.endsWith('.html')).map(a => SITE + a.replace(/(^|\/)index\.html$/, '$1')))].filter(u => publicas.has(u));
};
/* Trocar a versão de um CSS ou JS (?v=…) mexe em todas as páginas sem mudar o que a pessoa lê: não gera aviso. */
export const mudouConteudo = (antes, depois) => antes.replace(/\?v=[\w.-]+/g, '') !== depois.replace(/\?v=[\w.-]+/g, '');
const pausa = s => new Promise(r => setTimeout(r, s * 1000));
/* O GitHub Pages leva alguns minutos: espera a versão nova aparecer antes de chamar os buscadores. */
async function noAr(url, arquivo) {
  const esperado = fs.readFileSync(arquivo, 'utf8');
  for (let i = 0; i < 40; i++) {
    const texto = await fetch(url, { headers: { 'cache-control': 'no-cache' } }).then(r => r.ok ? r.text() : '').catch(() => '');
    if (texto === esperado) return true;
    await pausa(15);
  }
  return false;
}
async function avisar(urlList) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(SITE).host, key: CHAVE, keyLocation: `${SITE}${CHAVE}.txt`, urlList })
    }).catch(() => null);
    if (r?.ok) return console.log(`${urlList.length} páginas avisadas (resposta ${r.status}).`);
    // Pedido recusado por configuração não melhora com nova tentativa.
    if (r && r.status < 500 && r.status !== 429) throw Error(`O IndexNow recusou o aviso (${r.status}): confira a chave e os endereços.`);
    await pausa(30 * (i + 1));
  }
  console.log('::warning::O IndexNow não respondeu agora. A publicação do site não foi afetada.');
}
async function principal([anterior, ver]) {
  const desde = /^[0-9a-f]{7,40}$/.test(anterior || '') && !/^0+$/.test(anterior) ? anterior : 'HEAD~1';
  const arquivos = execFileSync('git', ['diff', '--name-only', '--diff-filter=AM', desde, 'HEAD'], { encoding: 'utf8' }).split('\n').filter(a => a.endsWith('.html'));
  const antes = a => { try { return execFileSync('git', ['show', `${desde}:${a}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 2 ** 25 }); } catch { return ''; } };
  const urls = paginasAlteradas(arquivos.filter(a => mudouConteudo(antes(a), fs.readFileSync(a, 'utf8'))), fs.readFileSync('sitemap.xml', 'utf8'));
  if (!urls.length) return console.log('Nenhuma página pública mudou.');
  if (ver) return console.log(urls.join('\n'));
  const arquivo = urls[0].slice(SITE.length).replace(/(^|\/)$/, '$1index.html');
  if (!await noAr(urls[0], arquivo)) return console.log('::warning::A versão nova ainda não apareceu no ar; o aviso não foi enviado.');
  await avisar(urls);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal(process.argv.slice(2));
