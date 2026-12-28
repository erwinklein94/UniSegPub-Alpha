import test from 'node:test';
import assert from 'node:assert/strict';
import { agregarAcessos, agregarCliques, agruparAssuntos, compararPaginas, criarPeriodo, carregarRegistros, diaSP, grupoPagina, identificarProdutos, inicioDiaSP, separarCliques, somarDias, classificarOrigem, gerarCSV, escapar, linkPagina, tituloPagina, SO_CLIQUES } from '../js/pages/admin-analytics.js';

const registros = [
  { id: 1, criado_em: '2026-10-10T15:00:00Z', pagina: 'index.html', sessao: 'antiga', referencia: '' },
  { id: 2, criado_em: '2026-10-12T02:59:59Z', pagina: 'index.html', sessao: 'anterior', referencia: '' },
  { id: 3, criado_em: '2026-10-12T03:00:00Z', pagina: 'index.html', sessao: 'a', referencia: 'https://www.google.com.br/search?q=portal' },
  { id: 4, criado_em: '2026-10-12T16:00:00Z', pagina: 'concursos.html', sessao: 'a', referencia: 'https://universosegpub.com.br/' },
  { id: 5, criado_em: '2026-10-14T03:05:00Z', pagina: 'concursos.html', sessao: 'a', referencia: 'https://universosegpub.com.br/' },
  { id: 6, criado_em: '2026-10-16T22:00:00Z', pagina: 'remuneracao.html', sessao: 'b', referencia: 'https://l.instagram.com/' },
  { id: 7, criado_em: '2026-10-18T02:59:59Z', pagina: 'index.html', sessao: null, referencia: null },
  { id: 8, criado_em: '2026-10-19T03:00:00Z', pagina: 'fora.html', sessao: 'fora', referencia: '' }
];

test('datas civis usam Brasília mesmo se o computador estiver em outro fuso', () => {
  assert.equal(diaSP('2026-10-18T02:59:59Z'), '2026-10-17');
  assert.equal(diaSP('2026-10-18T03:00:00Z'), '2026-10-18');
  assert.equal(inicioDiaSP('2026-10-18'), '2026-10-18T03:00:00.000Z');
  assert.equal(inicioDiaSP('2018-12-01'), '2018-12-01T02:00:00.000Z');
  assert.equal(inicioDiaSP('2018-11-04'), '2018-11-04T03:00:00.000Z');
  assert.equal(somarDias('2024-03-01', -1), '2024-02-29');
  assert.equal(somarDias('2026-01-01', -1), '2025-12-31');
});

test('intervalo é inclusivo, com comparação anterior de igual duração', () => {
  assert.deepEqual(criarPeriodo('2026-10-12', '2026-10-18', '2026-10-18'), {
    inicio: '2026-10-12', fim: '2026-10-18', dias: 7, anteriorInicio: '2026-10-05', anteriorFim: '2026-10-11'
  });
  assert.equal(criarPeriodo('2026-10-18', '2026-10-18', '2026-10-18').dias, 1);
  for (const [inicio, fim] of [['2026-10-19', '2026-10-18'], ['2026-10-18', '2026-10-19'], ['', '2026-10-18'], ['2026-02-30', '2026-10-18'], ['2024-01-01', '2026-10-18']]) {
    assert.throws(() => criarPeriodo(inicio, fim, '2026-10-18'));
  }
});

test('todos os recortes e métricas mudam juntos; sessões são distintas em todo o período', () => {
  const d = agregarAcessos(registros.slice().reverse(), '2026-10-12', '2026-10-18');
  assert.equal(d.total, 5);
  assert.equal(d.visitantes, 2); // A mesma sessão em dois dias não soma duas vezes.
  assert.equal(d.profundidade, 2); // 4 acessos identificados / 2 sessões.
  assert.equal(d.media, 5 / 7); // Não divide só pelos dias com acesso.
  assert.equal(d.dias.length, 7);
  assert.equal(d.dias[1].total, 0);
  assert.equal(d.dias.reduce((s, l) => s + l.visitantes, 0), 3);
  assert.deepEqual(d.pico, { dia: '2026-10-12', total: 2, visitantes: 1 });
  assert.equal(d.horas[0], 2);
  assert.equal(d.horas[23], 1);
  assert.equal(d.semana[1], 2);
  assert.equal(d.horas.reduce((a, b) => a + b), 5);
  assert.equal(d.semana.reduce((a, b) => a + b), 5);
  assert.deepEqual(d.origens, [{ origem: 'Google', sessoes: 1 }, { origem: 'Instagram', sessoes: 1 }]);
  assert.equal(d.paginas.length, 3);
  assert.equal(d.paginas.reduce((s, p) => s + p.total, 0), 5);
  assert.equal(d.paginas.find(p => p.pagina === 'concursos.html').visitantes, 1);
  const curto = agregarAcessos(registros, '2026-10-16', '2026-10-18');
  assert.equal(curto.total, 2);
  assert.equal(curto.visitantes, 1);
  assert.equal(curto.paginas.length, 2);
  assert.deepEqual(curto.origens, [{ origem: 'Instagram', sessoes: 1 }]);
  assert.equal(curto.horas[0], 0);
});

test('período vazio zera todos os indicadores e preserva os dias sem dados', () => {
  const d = agregarAcessos(registros, '2026-10-18', '2026-10-18');
  assert.equal(d.total, 0);
  assert.equal(d.visitantes, 0);
  assert.equal(d.media, 0);
  assert.equal(d.profundidade, 0);
  assert.equal(d.pico, null);
  assert.deepEqual(d.origens, []);
  assert.deepEqual(d.paginas, []);
  assert.equal(d.dias.length, 1);
});

test('origem usa o primeiro acesso observado na janela e ignora URLs que imitam domínio', () => {
  const d = agregarAcessos(registros, '2026-10-14', '2026-10-14');
  assert.deepEqual(d.origens, [{ origem: 'Navegação interna', sessoes: 1 }]);
  assert.equal(classificarOrigem('https://google.com.evil.example/'), 'google.com.evil.example');
  assert.equal(classificarOrigem('https://example.com/?google.com'), 'example.com');
  assert.equal(classificarOrigem('<svg onload=alert(1)>'), 'Outros');
  assert.equal(classificarOrigem('https://www.facebook.com/post'), 'Facebook');
  assert.equal(classificarOrigem('https://br.search.yahoo.com'), 'Yahoo');
  assert.equal(classificarOrigem('https://gemini.google.com'), 'Gemini');
  assert.equal(classificarOrigem('https://chatgpt.com/'), 'ChatGPT');
});

test('paginação não trunca em 1000 registros nem quando o servidor impõe um limite menor', async () => {
  const todos = Array.from({ length: 2307 }, (_, id) => ({ id }));
  const chamadas = [];
  const requisitar = async (caminho, headers) => {
    const url = new URL('https://example.com/' + caminho);
    const offset = Number(url.searchParams.get('offset'));
    const lote = todos.slice(offset, offset + 400);
    chamadas.push({ url, headers });
    return new Response(JSON.stringify(lote), { headers: { 'Content-Range': `${offset}-${offset + lote.length - 1}/${headers.Prefer ? todos.length : '*'}` } });
  };
  const resultado = await carregarRegistros(requisitar, criarPeriodo('2026-10-12', '2026-10-18', '2026-10-18'), new Date('2026-10-18T15:00:00Z'));
  assert.equal(resultado.length, 2307);
  assert.equal(chamadas.length, 6);
  assert.deepEqual(chamadas.map(c => Number(c.url.searchParams.get('offset'))), [0, 400, 800, 1200, 1600, 2000]);
  assert.deepEqual(chamadas[0].url.searchParams.getAll('criado_em'), ['gte.2026-10-05T03:00:00.000Z', 'lt.2026-10-18T15:00:00.000Z']);
  assert.equal(chamadas[1].headers.Prefer, undefined);
});

test('paginação sem total declarado continua até lote vazio; falha de consulta não vira zero', async () => {
  let chamada = 0;
  const periodo = criarPeriodo('2026-10-12', '2026-10-18', '2026-10-18');
  const resultado = await carregarRegistros(async () => new Response(JSON.stringify(++chamada < 3 ? [{ id: chamada }] : [])), periodo);
  assert.equal(resultado.length, 2);
  assert.equal(chamada, 3);
  await assert.rejects(carregarRegistros(async () => { throw new Error('HTTP 500'); }, periodo), /HTTP 500/);
  let n = 0;
  await assert.rejects(carregarRegistros(async () => new Response(JSON.stringify(n++ ? [] : [{ id: 1 }]), { headers: { 'Content-Range': '0-0/10' } }), periodo), /incompletos/);
});

test('exportação contém todo o recorte e neutraliza HTML e fórmulas nos dados externos', () => {
  const d = agregarAcessos([...registros, { id: 9, criado_em: '2026-10-12T12:00:00Z', pagina: '=HYPERLINK("evil")', sessao: '', referencia: '' }], '2026-10-12', '2026-10-18');
  const csv = gerarCSV(d, agregarAcessos(registros, '2026-10-05', '2026-10-11'), criarPeriodo('2026-10-12', '2026-10-18', '2026-10-18'));
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"2026-10-12";"2026-10-18"'));
  assert.ok(csv.includes('"Acessos";"6";"2"'));
  assert.ok(csv.includes('"\'=HYPERLINK(""evil"")"'));
  assert.ok(csv.includes('"Hora de Brasília"'));
  assert.equal(escapar('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});

const cliquesDeTeste = [
  { id: 20, criado_em: '2027-01-02T12:00:00Z', pagina: 'clique/hotmart:ABC123', sessao: 'a', referencia: 'artigos/concurso-pmmg.html#oferta_guia' },
  { id: 21, criado_em: '2027-01-02T12:01:00Z', pagina: 'clique/hotmart:ABC123', sessao: 'a', referencia: 'artigos/concurso-pmmg.html#oferta_fixa' },
  { id: 22, criado_em: '2027-01-03T12:00:00Z', pagina: 'clique/hotmart:ABC123', sessao: 'b', referencia: 'index.html#lugar-inventado' },
  { id: 23, criado_em: '2027-01-03T12:00:00Z', pagina: 'clique/shopee:Xyz9', sessao: null, referencia: null }
];
const visitasDeTeste = ['a', 'b', 'c', 'd'].map((sessao, id) => ({ id, criado_em: '2027-01-03T15:00:00Z', pagina: 'index.html', sessao, referencia: '' }));

test('clique em produto não conta como página vista e é somado por produto, página e lugar', () => {
  const { acessos, cliques } = separarCliques([...visitasDeTeste, ...cliquesDeTeste]);
  assert.equal(acessos.length, 4);
  assert.equal(agregarAcessos(acessos, '2027-01-01', '2027-01-05').total, 4);
  const c = agregarCliques(cliques, acessos, '2027-01-01', '2027-01-05');
  assert.equal(c.total, 4);
  assert.equal(c.comClique, 2); // A mesma visita abrindo o produto duas vezes conta uma.
  assert.equal(c.taxa, .5);
  assert.deepEqual(c.produtos.map(p => [p.chave, p.total, p.visitas, p.pagina]), [['hotmart:ABC123', 3, 2, 'artigos/concurso-pmmg.html'], ['shopee:Xyz9', 1, 0, '']]);
  assert.deepEqual(c.paginas.map(p => [p.chave, p.total]), [['artigos/concurso-pmmg.html', 2], ['(sem página)', 1], ['index.html', 1]]);
  assert.deepEqual(Object.fromEntries(c.lugares.map(l => [l.chave, l.total])), { oferta_guia: 1, oferta_fixa: 1, link_produto: 2 });
  assert.deepEqual(c.dias, { '2027-01-02': 2, '2027-01-03': 2 });
});

test('antes do primeiro dia de contagem o clique é "sem contagem", nunca zero', () => {
  assert.equal(agregarCliques([], visitasDeTeste, '2026-12-01', '2026-12-20'), null);
  const c = agregarCliques([], [{ ...visitasDeTeste[0], criado_em: '2026-12-20T12:00:00Z' }], '2026-12-15', '2027-01-05');
  assert.equal(c.parcial, true); assert.equal(c.de, '2026-12-28');
  assert.equal(c.visitas, 0); // Visita anterior à contagem não entra na taxa.
  assert.equal(c.taxa, 0);
});

test('consulta só de cliques leva o filtro em todas as páginas da API', async () => {
  const caminhos = [];
  await carregarRegistros(async caminho => { caminhos.push(new URLSearchParams(caminho.split('?')[1])); return new Response(JSON.stringify(caminhos.length < 3 ? [{ id: 1 }] : [])); }, { anteriorInicio: '2027-01-01', fim: '2027-01-02' }, new Date('2027-01-02T12:00:00Z'), undefined, SO_CLIQUES);
  assert.deepEqual(caminhos.map(c => c.get('pagina')), ['like.clique/*', 'like.clique/*', 'like.clique/*']);
});

test('páginas têm nome legível e página nova ganha nome sozinha', () => {
  for (const [endereco, nome, grupo] of [['index.html', 'Página inicial', 'Página inicial'], ['/', 'Página inicial', 'Página inicial'], ['artigos/concurso-pmmg.html', 'Concurso PMMG', 'Concursos'],
    ['/artigos/salario-pmesp-2026-tabela-completa.html', 'Salário PMESP', 'Salários'], ['artigos/salario-brigada-militar-rs-2026-tabela-completa.html', 'Salário Brigada Militar (RS)', 'Salários'],
    ['novidades/edital-novo.html', 'Edital novo', 'Concursos'], ['artigos/taf-policia-tabela-de-indices.html', 'TAF: tabela de índices', 'Preparação'], ['constructor', 'constructor', 'Outras páginas']]) {
    assert.equal(tituloPagina(endereco), nome); assert.equal(grupoPagina(endereco), grupo, endereco);
  }
});

test('comparação por página mostra quem subiu, quem caiu, quem sumiu e quem é nova', () => {
  const lista = compararPaginas({ paginas: [{ pagina: 'a', total: 5 }, { pagina: 'nova', total: 2 }] }, { paginas: [{ pagina: 'a', total: 9 }, { pagina: 'sumiu', total: 4 }] });
  assert.deepEqual(lista.map(p => [p.pagina, p.total, p.anterior, p.diferenca]), [['a', 5, 9, -4], ['nova', 2, 0, 2], ['sumiu', 0, 4, -4]]);
  assert.deepEqual(agruparAssuntos([{ pagina: 'concursos.html', total: 3, anterior: 1 }, { pagina: 'artigos/concurso-pcmg.html', total: 2, anterior: 4 }, { pagina: 'remuneracao.html', total: 9, anterior: 0 }]),
    [{ nome: 'Salários', total: 9, anterior: 0 }, { nome: 'Concursos', total: 5, anterior: 5 }]);
});

test('planilha traz os cliques pelo nome do produto e não inventa zero quando não havia contagem', () => {
  const { acessos, cliques } = separarCliques([...visitasDeTeste, ...cliquesDeTeste]), periodo = criarPeriodo('2027-01-01', '2027-01-05', '2027-01-05');
  const nomes = identificarProdutos({ cursosGerais: [{ href: 'https://go.hotmart.com/ABC123?dp=1', titulo: 'Curso de teste' }] });
  const d = agregarAcessos(acessos, periodo.inicio, periodo.fim), vazio = agregarAcessos([], periodo.anteriorInicio, periodo.anteriorFim);
  const csv = gerarCSV(d, vazio, periodo, agregarCliques(cliques, acessos, periodo.inicio, periodo.fim), id => nomes.get(id) || id);
  assert.ok(csv.includes('"Curso de teste";"3";"Concurso PMMG"')); assert.ok(csv.includes('"Cliques em produtos";"4"'));
  assert.ok(gerarCSV(d, vazio, periodo, null).includes('"Cliques em produtos";"sem contagem no período"'));
});

test('endereço gravado por visitante só vira link quando é página do portal', () => {
  assert.equal(linkPagina('artigos/concurso-pmmg.html'), '<a href="/artigos/concurso-pmmg.html" target="_blank" rel="noopener">Concurso PMMG</a>');
  assert.match(linkPagina('/remuneracao.html'), /href="\/remuneracao\.html"/); assert.match(linkPagina('/'), /href="\/index\.html"/); assert.match(linkPagina('artigos/'), /href="\/artigos\/"/);
  for (const ruim of ['javascript:alert(1)', '/javascript:alert(1)', 'JaVaScRiPt:alert(1)//.html', '//evil.example/x.html', '/\\evil.example', 'https://evil.example/', 'data:text/html,x', 'a/../../x.html', '"><img src=x onerror=alert(1)>', 'x.html"onclick="alert(1)', 'pagina.html\nx']) {
    const saida = linkPagina(ruim); assert.ok(!saida.includes('<'), ruim + ' → ' + saida);
  }
});
