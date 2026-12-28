import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { enderecosDoSitemap, mudouConteudo, paginasAlteradas } from './avisar-buscadores.mjs';
const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
test('avisa só páginas públicas que mudaram, sem repetir', () => {
  assert.deepEqual(paginasAlteradas(['index.html', 'artigos/index.html', 'remuneracao.html', 'remuneracao.html', 'admin.html', '404.html', 'css/site.css', 'partials/pages/index/head.html'], sitemap),
    ['https://universosegpub.com.br/', 'https://universosegpub.com.br/artigos/', 'https://universosegpub.com.br/remuneracao.html']);
  assert.ok(enderecosDoSitemap(sitemap).length > 50);
});
test('troca de versão de CSS e JS não conta como página alterada', () => {
  const antes = '<link href="a.css?v=20261228vendas3"><h1>Salários</h1>';
  assert.equal(mudouConteudo(antes, antes.replace('vendas3', 'vendas4')), false);
  assert.equal(mudouConteudo(antes, antes.replace('Salários', 'Salários 2027')), true); assert.equal(mudouConteudo('', antes), true);
});
test('o arquivo da chave está na raiz e confere com o código', () => {
  const chave = fs.readFileSync('scripts/avisar-buscadores.mjs', 'utf8').match(/CHAVE = '([0-9a-f]{32})'/)[1];
  assert.equal(fs.readFileSync(`${chave}.txt`, 'utf8'), chave);
});
