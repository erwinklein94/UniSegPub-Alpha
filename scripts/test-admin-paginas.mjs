import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* As telas do painel só abrem com login, então um id trocado passaria despercebido até alguém entrar. */
const raiz = new URL('../', import.meta.url), ler = caminho => fs.readFileSync(new URL(caminho, raiz), 'utf8');
const TELAS = { 'admin.html': ['admin', 'admin-hotmart', 'admin-sessao'], 'admin-google-analytics.html': ['admin-google-analytics'], 'admin-produtos.html': ['admin-produtos', 'admin-shopee', 'admin-aprovados', 'admin-sessao'] };
const modulos = fs.readdirSync(new URL('js/pages/', raiz)).filter(f => /^admin.*\.js$/.test(f));

test('todo id que o código do painel procura existe na tela, uma vez só', () => {
  for (const [tela, scripts] of Object.entries(TELAS)) {
    const ids = [...ler(tela).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, tela + ': id repetido');
    for (const nome of scripts) {
      const codigo = ler(`js/pages/${nome}.js`);
      const usados = [...codigo.matchAll(/['"`]#([a-z][a-z0-9-]*[a-z0-9])(?=['"` .\[])/g), ...codigo.matchAll(/\$\('([a-z][a-z0-9-]*)'\)/g), ...codigo.matchAll(/getElementById\('([a-z0-9-]+)'\)/g)].map(m => m[1]);
      assert.ok(usados.length >= 5, nome);
      for (const id of new Set(usados)) assert.ok(ids.includes(id), `${tela}: ${nome}.js procura #${id}`);
    }
  }
});

test('as três telas têm as mesmas abas, os mesmos estilos e não entram no Google', () => {
  const abas = tela => [...ler(tela).matchAll(/<nav class="admin-abas"[\s\S]*?<\/nav>/g)][0][0].replaceAll(' aria-current="page"', '');
  for (const tela of Object.keys(TELAS)) {
    assert.equal(abas(tela), abas('admin.html'), tela);
    assert.match(ler(tela), /<meta name="robots" content="noindex, nofollow"/);
    assert.equal(ler(tela).match(/css\/pages\/admin\.css\?v=([\w]+)/)[1], ler('admin.html').match(/css\/pages\/admin\.css\?v=([\w]+)/)[1], tela);
    assert.ok(ler(tela).includes(`href="${tela}" aria-current="page"`), tela);
  }
});

test('cada módulo do painel é carregado por um endereço só', () => {
  const enderecos = new Map();
  for (const arquivo of modulos) for (const [, alvo, versao = ''] of ler('js/pages/' + arquivo).matchAll(/from '\.\/([\w-]+\.js)(\?v=[\w]+)?'/g)) enderecos.set(alvo, (enderecos.get(alvo) || new Set()).add(versao));
  for (const [alvo, versoes] of enderecos) assert.equal(versoes.size, 1, `${alvo}: ${[...versoes].join(' e ')}`);
});

test('filtro de aparelho oferece computador e nenhuma opção fica quebrada', () => {
  for (const tela of Object.keys(TELAS)) assert.doesNotMatch(ler(tela), /<\/option\s+[^>]/, tela);
  assert.match(ler('admin-google-analytics.html'), /<option value="desktop">Computador<\/option>/);
});
