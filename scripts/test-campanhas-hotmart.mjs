import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/services/campanhas-hotmart.js';
const { campanha } = globalThis.UNISEGPUB_CAMPANHAS;
test('preserva afiliado, oferta, fragmento e identifica página, posição e produto', () => {
  const url = new URL(campanha('https://go.hotmart.com/C105562969M?dp=1&off=abc#oferta', '/remuneracao.html', 'lat1'));
  assert.equal(url.pathname, '/C105562969M'); assert.equal(url.searchParams.get('dp'), '1');
  assert.equal(url.searchParams.get('off'), 'abc'); assert.equal(url.hash, '#oferta');
  assert.equal(url.searchParams.get('src'), 'usp|rem|lat1|c105562969m');
  assert.ok(url.searchParams.get('src').length <= 30);
});
test('página e posição distinguem campanhas e a aplicação é idempotente', () => {
  const link = 'https://go.hotmart.com/C105562969M';
  const a = campanha(link, '/produtos', 'vitr1'), b = campanha(link, '/concursos.html', 'mob1');
  assert.notEqual(a, b); assert.equal(campanha(a, '/produtos', 'vitr1'), a);
  assert.equal(campanha(link + '?SRC=anterior', '/', 'out'), link + '?SRC=anterior');
});
test('páginas de concurso e de assunto têm código próprio, sem confundir com o guia de salário', () => {
  const src = (arquivo, posicao) => new URL(campanha('https://go.hotmart.com/C105562969M', '/artigos/' + arquivo, posicao)).searchParams.get('src');
  assert.equal(src('concurso-pcmg.html', 'art1'), 'usp|cpcmg|art1|c105562969m');
  assert.equal(src('salario-pcmg-2026-tabela-completa.html', 'art1'), 'usp|pcmg|art1|c105562969m');
  assert.equal(src('taf-policia-tabela-de-indices.html', 'txt1'), 'usp|taf|txt1|c105562969m');
  assert.equal(src('prova-concurso-policial-quantas-questoes.html', 'fix1'), 'usp|prova|fix1|c105562969m');
  assert.equal(src('enxoval-curso-de-formacao-policia-militar.html', 'srv1'), 'usp|enxova|srv1|c105562969m');
  assert.equal(src('concurso-pmerj.html', 'inventada'), 'usp|cpmerj|out|c105562969m');
  for (const arquivo of ['concurso-pmerj.html', 'enxoval-curso-de-formacao-policia-militar.html']) assert.ok(src(arquivo, 'art9').length <= 30);
});
test('não altera outras plataformas, links inválidos ou domínios parecidos', () => {
  for (const link of ['https://s.shopee.com.br/abc', 'https://go.hotmart.com.evil.test/ABC', 'javascript:alert(1)', 'https://pay.hotmart.com/ABC', 'inválido']) assert.equal(campanha(link, '/', 'out'), link);
});
