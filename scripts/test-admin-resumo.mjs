import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { movimento, mudancaRelevante, frasesDoPeriodo, situacaoConcursos } from '../js/pages/admin-resumo.js';
import { escala } from '../js/pages/admin-graficos.js';

const acessos = (visitantes, paginas = [], origens = []) => ({ visitantes, total: paginas.reduce((s, p) => s + p.total, 0), paginas, origens });
const pagina = (nome, total, visitantes = total) => ({ pagina: nome, total, visitantes });
const periodo = { inicio: '2027-02-01', fim: '2027-03-02', dias: 30 };
const titulos = opcoes => frasesDoPeriodo({ periodo, hoje: '2027-03-10', cliques: null, ...opcoes }).map(f => `${f.tom}: ${f.titulo}`);

test('com pouca visita o painel não anuncia subida nem queda', () => {
  assert.equal(movimento(9, 40), null); assert.equal(movimento(40, 9), null);
  assert.equal(movimento(103, 100).direcao, 'estável'); assert.equal(movimento(120, 100).direcao, 'subiu'); assert.equal(movimento(80, 100).direcao, 'caiu');
  assert.equal(mudancaRelevante({ diferenca: 4, anterior: 3 }), false); assert.equal(mudancaRelevante({ diferenca: -6, anterior: 200 }), false); assert.equal(mudancaRelevante({ diferenca: -25, anterior: 200 }), true);
  assert.ok(titulos({ atual: acessos(4, [pagina('index.html', 5)]), anterior: acessos(2) }).includes('neutro: Ainda é cedo para comparar'));
});

test('sem visitas há uma frase só; no dia de hoje não há comparação injusta com o dia inteiro de ontem', () => {
  assert.deepEqual(titulos({ atual: acessos(0), anterior: acessos(50) }), ['neutro: Sem visitas no período']);
  const hoje = titulos({ atual: acessos(20, [pagina('index.html', 25)]), anterior: acessos(90, [pagina('index.html', 120)]), periodo: { inicio: '2027-03-10', fim: '2027-03-10', dias: 1 } });
  assert.ok(hoje.includes('neutro: O dia ainda não acabou')); assert.ok(!hoje.some(t => /caíram|perderam/.test(t)));
});

test('subida, queda e página parada aparecem com o tom certo', () => {
  const atual = acessos(300, [pagina('artigos/concurso-pmmg.html', 200, 150), pagina('remuneracao.html', 90, 80), pagina('direitos.html', 40, 35)], [{ origem: 'Google', sessoes: 270 }]);
  const anterior = acessos(200, [pagina('artigos/concurso-pmmg.html', 100), pagina('remuneracao.html', 140)]);
  const cliques = { de: '2027-02-01', parcial: false, total: 6, visitas: 300, comClique: 5, taxa: 5 / 300, dias: {}, lugares: [], produtos: [{ chave: 'hotmart:A', total: 6, pagina: 'artigos/concurso-pmmg.html' }], paginas: [{ chave: 'artigos/concurso-pmmg.html', total: 4 }, { chave: 'remuneracao.html', total: 2 }] };
  const frases = frasesDoPeriodo({ atual, anterior, cliques, periodo, hoje: '2027-03-10', nomeProduto: () => 'Curso A' }), lista = frases.map(f => `${f.tom}: ${f.titulo}`);
  for (const esperado of ['bom: As visitas subiram 50%', 'bom: 5 visitas abriram algum produto', 'neutro: Concurso PMMG é a página mais vista', 'bom: Páginas que mais cresceram', 'atencao: Páginas que mais perderam visitas', 'atencao: Muita visita e nenhum clique em produto', 'neutro: Google trouxe 90% das visitas']) assert.ok(lista.includes(esperado), esperado + '\n' + lista.join('\n'));
  assert.match(frases.find(f => /algum produto/.test(f.titulo)).texto, /Curso A \(6 vezes\), principalmente em Concurso PMMG/);
  assert.match(frases.find(f => /nenhum clique/.test(f.titulo)).texto, /Direitos e vantagens \(35 visitas\)/);
  // Com a contagem recém-iniciada ainda não dá para dizer que uma página não vende.
  assert.ok(!titulos({ atual, anterior, cliques: { ...cliques, parcial: true } }).some(t => /nenhum clique/.test(t)));
  assert.ok(!/NaN|undefined/.test(JSON.stringify(frases)));
});

test('situação dos concursos segue a regra de 14 dias do site e lista só prazos de inscrição pela frente', () => {
  const itens = [{ instituicao: 'PMXX', situacao: 'inscricoes', inicio: '2027-01-01T10:00:00-03:00', fim: '2027-01-20T23:59:00-03:00', pagina: 'concurso-pmxx.html' }, { instituicao: 'PCYY', situacao: 'inscricoes', inicio: '2027-01-15T10:00:00-03:00', fim: '2027-02-20T23:59:00-03:00' },
    { instituicao: 'Encerrado', situacao: 'inscricoes', inicio: '2026-01-01T10:00:00-03:00', fim: '2026-02-01T10:00:00-03:00' }, { instituicao: 'Sem data', situacao: 'previsto' }];
  const s = situacaoConcursos({ itens, revisadoEm: '2026-12-28' }, new Date('2027-01-11T12:00:00-03:00'));
  assert.equal(s.dias, 14); assert.equal(s.atrasada, false); assert.equal(s.total, 4);
  assert.deepEqual(s.proximos.map(p => [p.nome, p.texto, p.pagina, p.faltam]), [['PCYY', 'Inscrições abrem', 'concursos.html', 4], ['PMXX', 'Inscrições terminam', 'artigos/concurso-pmxx.html', 10]]);
  assert.equal(situacaoConcursos({ itens, revisadoEm: '2026-12-28' }, new Date('2027-01-12T12:00:00-03:00')).atrasada, true);
  assert.equal(situacaoConcursos({ itens }, new Date()).atrasada, true); // Sem data de revisão não pode aparecer "Em dia".
  const real = situacaoConcursos(JSON.parse(fs.readFileSync(new URL('../data/concursos/destaques.json', import.meta.url), 'utf8')), new Date('2026-12-28T12:00:00-03:00'));
  assert.ok(real.total > 0 && real.proximos.length > 0 && real.proximos.every(p => Number.isFinite(p.instante) && p.faltam > 0));
});

test('escala do gráfico usa números redondos e no máximo cinco marcas', () => {
  for (const maximo of [1, 2, 3, 5, 9, 11, 47, 100, 152, 999, 4123, 120000]) {
    const { teto, marcas } = escala(maximo);
    assert.ok(teto >= maximo && marcas.length <= 5 && marcas[0] === 0 && marcas.at(-1) === teto && marcas.every(Number.isInteger), String(maximo));
  }
});
