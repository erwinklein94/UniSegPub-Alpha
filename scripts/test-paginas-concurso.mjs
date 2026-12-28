import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CONFERIDO, EDITAIS, treinoDoEdital } from './lib/editais.mjs';
import { faixaConcurso } from './lib/blocos.mjs';
import { GUIAS } from './lib/guias-salariais.mjs';
import { paginasConcurso } from './lib/paginas-concurso.mjs';
const ler = id => JSON.parse(fs.readFileSync(`data/remuneracao/${id}.json`, 'utf8'));
const paginas = paginasConcurso({ guias: GUIAS, lerDados: ler }), html = p => fs.readFileSync('artigos/' + p.arquivo, 'utf8');
const texto = h => h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');

test('cada página de concurso tem um H1, título e descrição que cabem no Google e endereço próprio', () => {
  assert.equal(paginas.length, 9);
  assert.equal(new Set(paginas.map(p => p.titulo)).size, paginas.length); assert.equal(new Set(paginas.map(p => p.desc)).size, paginas.length);
  for (const p of paginas) {
    const h = html(p);
    assert.equal((h.match(/<h1>/g) || []).length, 1, p.arquivo);
    assert.ok(p.titulo.length <= 62, `${p.titulo.length}: ${p.titulo}`); assert.ok(p.desc.length >= 110 && p.desc.length <= 160, `${p.desc.length}: ${p.arquivo}`);
    assert.ok(h.includes(`rel="canonical" href="https://universosegpub.com.br/artigos/${p.arquivo}"`));
    assert.match(h, /"BreadcrumbList"/); assert.match(h, /"@type":"Article"/);
  }
});
test('nenhum dado que faltou vira texto na página', () => {
  for (const p of paginas) assert.doesNotMatch(texto(html(p)), /undefined|NaN|\bnull\b|\[object|Infinity/, p.arquivo);
});
test('publicidade vem identificada e depois da resposta, com fontes e data da conferência', () => {
  for (const p of paginas) {
    const h = html(p);
    assert.ok(h.indexOf('class="guia-resumo"') > 0 && h.indexOf('class="guia-resumo"') < h.indexOf('data-ofertas'), p.arquivo);
    assert.match(h, /Publicidade · links de afiliado/); assert.match(h, /Podemos receber comissão/);
    assert.match(texto(h), /[Cc]onferido em \d{2}\/\d{2}\/\d{4}|[Cc]onferidos? em \d{2}\/\d{2}\/\d{4}/, p.arquivo);
    assert.match(h, /id="fontes"[\s\S]*?href="https:/, p.arquivo);
    assert.match(h, /data-compartilhar href="https:\/\/wa\.me\//);
    assert.doesNotMatch(texto(h), /últimas unidades|só hoje|vaga garantida|aprovação garantida/i);
  }
});
test('os índices do teste físico vêm de editais com endereço e regra registrados', () => {
  const taf = html(paginas.find(p => p.arquivo.startsWith('taf-')));
  for (const [id, ed] of Object.entries(EDITAIS)) {
    assert.match(ed.url, /^https:\/\//, id); assert.ok(ed.nome && ed.cargo && ed.ano && ed.prova?.questoes && ed.prova?.minimo && ed.taf?.regra, id);
    for (const prova of ['barra', 'corrida', 'abdominal', 'natacao']) if (ed.taf[prova]) assert.equal(ed.taf[prova].length, 2, `${id}: ${prova}`);
    assert.ok(taf.includes(ed.url.replace(/&/g, '&amp;')), `${id} sem fonte na página do TAF`);
  }
  assert.equal(treinoDoEdital('pcmg').treino, 'corrida'); assert.equal(treinoDoEdital('pmerj').treino, 'treino');
  assert.equal(treinoDoEdital('inexistente').texto, '');
});
test('a faixa só fica verde com a inscrição aberta no dia da conferência', () => {
  const base = { id: 'x', faixa: 'inscrições até 10/01/2027.', situacao: 'inscricoes', fim: '2027-01-10T23:59:00-03:00' };
  const aberta = inicio => faixaConcurso({ ...base, inicio }, 'da PMXX', '2026-12-28').includes('guia-situacao--aberta');
  assert.equal(aberta('2026-12-01T10:00:00-03:00'), true); assert.equal(aberta('2027-01-05T10:00:00-03:00'), false);
  assert.equal(faixaConcurso({ ...base, inicio: '2026-01-01T10:00:00-03:00', fim: '2026-02-01T10:00:00-03:00' }, 'da PMXX', '2026-12-28').includes('--aberta'), false);
  assert.equal(faixaConcurso(null, 'da PMXX', '2026-12-28'), '');
});
test('nenhuma página convida a salvar na agenda um prazo vencido na data da conferência', () => {
  const salvos = paginas.flatMap(p => [...html(p).matchAll(/calendar\/render[^"]*?dates=(\d{8})/g)].map(m => [p.arquivo, m[1]]));
  for (const [arquivo, dia] of salvos) assert.ok(dia >= CONFERIDO.replaceAll('-', ''), `${arquivo}: ${dia}`);
});
test('quem procura concurso chega às páginas novas pelo índice, pelos guias e pelos concursos', () => {
  const indice = fs.readFileSync('artigos/index.html', 'utf8');
  for (const p of paginas) assert.ok(indice.includes(`href="${p.arquivo}"`), p.arquivo);
  for (const sigla of ['pmmg', 'pcmg', 'pmpr', 'pmerj', 'pppe', 'pcto']) {
    const guia = GUIAS.find(g => g.id === sigla), h = fs.readFileSync('artigos/' + guia.arquivo, 'utf8');
    assert.ok(h.includes(`href="concurso-${sigla}.html"`), sigla);
    assert.ok(fs.readFileSync('concursos.html', 'utf8').includes(`href="artigos/concurso-${sigla}.html"`), sigla);
  }
});
