import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../js/services/produtos-relevancia.js';
import '../js/services/campanhas-hotmart.js';
import '../js/services/anuncios-produtos.js';
import { GUIAS, PERIODO } from './lib/guias-salariais.mjs';
import { linhasDe, tituloGuia, descricaoGuia } from './lib/guia-salarial.mjs';
const R = globalThis.UNISEGPUB_RELEVANCIA, { campanha } = globalThis.UNISEGPUB_CAMPANHAS;
const ler = id => JSON.parse(fs.readFileSync(`data/remuneracao/${id}.json`, 'utf8'));
const pagina = g => fs.readFileSync('artigos/' + g.arquivo, 'utf8');
const p = (href, titulo, extra = {}) => ({ href, titulo, imagem: { src: 'x.webp' }, ...extra });
const catalogo = {
  produtosFisicos: [p('bota', 'Bota tática'), p('barra', 'Barra fixa para porta', { meta: ['TAF'] }), p('apostila-pf', 'Apostila Polícia Federal (PF) - Delegado')],
  cursosGerais: [p('pmerj', 'PM RJ (Polícia Militar do Rio de Janeiro) - Soldado'), p('bmrj', 'CBM RJ (Corpo de Bombeiros Militar do Rio de Janeiro) - Soldado'), p('pcmg', 'PC MG (Polícia Civil de Minas Gerais) - Investigador'), p('hiper', 'Hiper-Estudo', { destaque: true }), p('parado', 'PM RJ (Polícia Militar do Rio de Janeiro)', { ativo: false })],
  livrosEbooks: [p('livro', 'Memória para concursos')]
};
const ids = opcoes => R.selecionar(catalogo, opcoes).map(x => x.href);

test('oferta começa pelo curso da instituição e completa com estudo e treino', () => {
  assert.deepEqual(ids({ inst: 'pmerj' }), ['pmerj', 'hiper', 'barra']);
  assert.deepEqual(ids({ inst: 'pf' }), ['apostila-pf', 'hiper', 'barra']);
  assert.deepEqual(ids({}), ['hiper', 'barra', 'livro']);
});
test('curso de outro estado nunca aparece no guia e item pausado ou bloqueado fica fora', () => {
  for (const inst of ['pmsc', 'pf', 'pmmg', 'pmerj']) {
    const itens = ids({ inst, limite: 20 });
    if (R.uf(inst) !== 'rj') assert.ok(!itens.includes('pmerj') && !itens.includes('bmrj'), inst);
    if (R.uf(inst) !== 'mg') assert.ok(!itens.includes('pcmg'), inst);
    assert.ok(!itens.includes('parado'));
  }
  assert.ok(!ids({ inst: 'pmerj', permitido: href => href !== 'pmerj' }).includes('pmerj'));
  assert.equal(R.uf('pmesp'), 'sp'); assert.equal(R.uf('bmrj'), 'rj'); assert.equal(R.uf('prf'), 'br');
});
test('nome curto e botão não passam por cima do que foi escrito no painel', () => {
  const original = p('https://s.shopee.com.br/a', 'BOTA ACERO COURO COLT PADRÃO POLICIA MILITAR SP', { cta: 'Ver na loja' });
  assert.equal(R.apresentar(original, 'produtosFisicos').titulo, 'Bota Acero Colt em couro, padrão PM-SP');
  assert.equal(R.apresentar(original, 'produtosFisicos').cta, 'Ver preço na Shopee');
  const editado = R.apresentar({ ...original, titulo: 'Bota Acero nova', cta: 'Quero esta bota' }, 'produtosFisicos');
  assert.equal(editado.titulo, 'Bota Acero nova'); assert.equal(editado.cta, 'Quero esta bota');
});
test('curso de outra loja entra pela sigla do nome, com o nome da loja no aviso e no botão', () => {
  const link = 'https://www.estrategiaconcursos.com.br/curso/exemplo/?codigo=1', novo = p(link, 'Curso PMMG para Soldado');
  assert.equal(R.selecionar({ ...catalogo, cursosGerais: [...catalogo.cursosGerais, novo] }, { inst: 'pmmg' })[0].href, link);
  const v = (href, categoria = 'cursosGerais', titulo = 'Curso PMMG para Soldado') => { const a = R.apresentar(p(href, titulo), categoria); return [a.loja, a.cta]; };
  assert.deepEqual(v(link), ['Estratégia Concursos', 'Ver aulas e preço']);
  assert.deepEqual(v('https://www.novaconcursos.com.br/apostila/exemplo', 'produtosFisicos', 'Apostila PMMG para Soldado'), ['Nova Concursos', 'Ver conteúdo e preço']);
  assert.deepEqual(v('https://loja.example/bota', 'produtosFisicos', 'Bota tática'), ['loja parceira', 'Ver preço na loja']);
  assert.deepEqual(v('https://hotmart.com.falso.example/x', 'produtosFisicos', 'Bota tática'), ['loja parceira', 'Ver preço na loja']);
  assert.deepEqual(v('https://s.shopee.com.br/ABC', 'produtosFisicos', 'Bota tática'), ['Shopee', 'Ver preço na Shopee']);
});
test('campanha identifica o guia pela sigla e respeita os 30 caracteres da Hotmart', () => {
  const src = arquivo => new URL(campanha('https://go.hotmart.com/C105562969M', '/artigos/' + arquivo, 'art1')).searchParams.get('src');
  assert.equal(src('salario-pmmg-2026-tabela-completa.html'), 'usp|pmmg|art1|c105562969m');
  for (const arquivo of fs.readdirSync('artigos').filter(f => f.startsWith('salario-'))) assert.ok(src(arquivo)?.length <= 30, arquivo);
});
test('a página da PMMG, a mais visitada, mantém título, H1 e endereço', () => {
  const html = pagina(GUIAS.find(g => g.id === 'pmmg'));
  assert.match(html, /<title>Salários PMMG 2026\/2027: tabela por posto e graduação — Universo Segurança Pública<\/title>/);
  assert.match(html, /<h1>Salários PMMG 2026\/2027: tabela por posto e graduação<\/h1>/);
  assert.match(html, /rel="canonical" href="https:\/\/universosegpub\.com\.br\/artigos\/salario-pmmg-2026-tabela-completa\.html"/);
});
test('todos os guias têm resposta, tabela inteira, ofertas identificadas e fonte', () => {
  const titulos = new Set(), descricoes = new Set();
  for (const g of GUIAS) {
    const d = ler(g.id), html = pagina(g), titulo = tituloGuia(g, d), descricao = descricaoGuia(g, d);
    for (const [cargo] of g.destaques) assert.ok(linhasDe(d, cargo).length, `${g.id}: ${cargo}`);
    assert.ok(titulo.startsWith('Salários ') && titulo.includes(PERIODO), titulo);
    assert.ok(descricao.length <= 160, `${g.id}: ${descricao.length}`);
    titulos.add(titulo); descricoes.add(descricao);
    assert.equal((html.match(/<h1>/g) || []).length, 1);
    assert.equal((html.match(/data-linha-referencia/g) || []).length, d.linhas.length, g.id);
    assert.ok(html.indexOf('id="resumo-titulo"') < html.indexOf('id="tabela"') && html.indexOf('id="tabela"') < html.indexOf('data-ofertas'));
    assert.match(html, new RegExp(`data-ofertas data-inst="${g.id}"`)); assert.match(html, /Publicidade · links de afiliado/);
    assert.match(html, /"BreadcrumbList"/); assert.match(html, /id="fontes"[\s\S]*?<li><a href="https?:/);
  }
  assert.equal(titulos.size, GUIAS.length); assert.equal(descricoes.size, GUIAS.length);
});
test('a resposta abre o guia; oferta e introdução vêm antes da tabela', () => {
  for (const g of GUIAS) {
    const html = pagina(g), ordem = ['</h1>', 'class="guia-resumo"', 'oferta-linha--topo', 'class="inst-lead"', 'id="tabela"', 'data-ofertas'].map(x => html.indexOf(x));
    assert.ok(ordem.every((onde, i) => onde > (ordem[i - 1] ?? 0)), `${g.arquivo}: ${ordem}`);
  }
});
test('soldado por estado cobre as 27 polícias militares e separa quem publica só o soldo', () => {
  const html = fs.readFileSync('artigos/salario-soldado-pm-por-estado-2026.html', 'utf8');
  assert.equal((html.match(/: ver tabela<\/a>/g) || []).length, 27);
  const [total, soldo] = html.split('Onde a tabela traz somente o soldo');
  assert.ok(!total.includes('Somente soldo ·')); assert.ok(soldo.includes('Acre') && total.includes('Distrito Federal') && !soldo.includes('Distrito Federal'));
});
test('as regras de produto carregam depois da lista de suspensos e antes dos anúncios', () => {
  const arquivos = fs.readdirSync('.').filter(f => f.endsWith('.html')).concat(fs.readdirSync('artigos').map(f => 'artigos/' + f));
  let paginas = 0;
  for (const arquivo of arquivos) {
    const html = fs.readFileSync(arquivo, 'utf8'), posicao = nome => html.indexOf(`js/services/${nome}.js`);
    const uso = Math.max(posicao('anuncios-produtos'), html.indexOf('js/pages/produtos-render.js')); if (uso < 0) continue;
    paginas++; assert.ok(posicao('produtos-disponibilidade') >= 0 && posicao('produtos-disponibilidade') < posicao('produtos-relevancia') && posicao('produtos-relevancia') < uso, arquivo);
  }
  assert.ok(paginas >= GUIAS.length + 14, String(paginas));
});
test('comparador recebe uma oferta só, depois do resultado', () => {
  const html = fs.readFileSync('comparar-carreiras.html', 'utf8');
  assert.equal((html.match(/data-lugar-oferta/g) || []).length, 1); assert.match(html, /id="comparador-resultado-bloco" data-lugar-oferta/);
});
test('ficha conferida mostra o que o curso traz e o que falta; com link novo, vale só o texto do painel', () => {
  const pcmg = R.apresentar(p('https://go.hotmart.com/K105806643Y?dp=1', 'PC MG (Polícia Civil de Minas Gerais) - Investigador'), 'cursosGerais');
  assert.equal(pcmg.titulo, 'Curso PCMG para Investigador'); assert.equal(pcmg.fatos[0], '279 aulas em vídeo, com PDFs');
  assert.match(pcmg.motivo, /Investigador/); assert.match(pcmg.cuidado, /Raciocínio Lógico/); assert.equal(pcmg.alerta, '');
  assert.ok(R.apresentar(p('https://go.hotmart.com/Q108086691J', 'Hiper-Estudo'), 'cursosGerais').fatos.includes('Nota 5,0 em 16 avaliações na Hotmart'));
  const novo = R.apresentar(p('https://go.hotmart.com/CODIGONOVO', 'PC MG (Polícia Civil de Minas Gerais) - Investigador'), 'cursosGerais');
  assert.deepEqual([novo.fatos, novo.motivo, novo.cuidado], [[], '', '']);
});
test('curso com nota baixa nunca é a indicação principal e aparece com o alerta', () => {
  const baixa = p('https://go.hotmart.com/A105806523R', 'PM RJ (Polícia Militar do Rio de Janeiro) - Soldado');
  const itens = R.selecionar({ cursosGerais: [baixa, p('https://go.hotmart.com/Q108086691J', 'Hiper-Estudo & Hiper-Inteligência', { destaque: true })], produtosFisicos: catalogo.produtosFisicos }, { inst: 'pmerj' });
  assert.notEqual(itens[0].href, baixa.href); assert.ok(itens.some(x => x.href === baixa.href));
  assert.match(R.apresentar(baixa, 'cursosGerais').alerta, /2,3/);
});
test('curso para concurso interno fica com quem já está na carreira', () => {
  const interno = p('https://go.hotmart.com/Q105560013F', 'Curso Preparatório - SARGENTO PMESP'), base = { cursosPmesp: [interno], cursosGerais: [p('hiper', 'Hiper-Estudo', { destaque: true })], produtosFisicos: [p('bota', 'Bota tática')] };
  assert.equal(R.selecionar(base, { inst: 'pmesp' })[0].href, 'hiper');
  assert.equal(R.selecionar(base, { inst: 'pmesp', tema: 'militar' })[0].href, interno.href);
});
test('tema troca a seleção pelos itens do assunto, sem repetir o que já está na página', () => {
  const fisicos = [p('mochila', 'Mochila tática'), p('bota', 'Coturno em couro'), p('meia', 'Meia militar'), p('moto', 'Bota motociclista'), p('organizador', 'Organizador de armário'), p('barra', 'Barra fixa para porta')];
  const escolher = extra => R.selecionar({ produtosFisicos: fisicos }, extra).map(x => x.href);
  assert.deepEqual(escolher({ tema: 'enxoval', limite: 4 }), ['bota', 'meia', 'organizador', 'mochila']);
  assert.equal(escolher({ tema: 'taf', limite: 1 })[0], 'barra');
  assert.ok(!escolher({ tema: 'enxoval', limite: 6, fora: ['bota'] }).includes('bota'));
});
test('nenhum produto se repete nos cartões e nas chamadas de uma página', () => {
  const base = { cursosGerais: [p('pmmg', 'Curso PMMG'), p('hiper', 'Hiper-Estudo', { destaque: true })], livrosEbooks: [p('mapas', 'Mapas mentais para concursos'), p('livro', 'Memória')],
    produtosFisicos: [p('barra', 'Barra fixa para porta'), p('elastico', 'Elástico para barra fixa'), p('cronometro', 'Cronômetro'), p('bota', 'Coturno em couro'), p('meia', 'Meia militar'), p('mochila', 'Mochila tática'), p('lanterna', 'Lanterna')] };
  const repartir = opcoes => { const r = globalThis.UNISEGPUB_ANUNCIOS.repartir(base, opcoes), h = l => l.map(x => x.href); return { principal: r.principal?.href, cartoes: h(r.cartoes), complementos: h(r.complementos), rotina: h(r.rotina) }; };
  const guia = repartir({ inst: 'pmmg', topo: true, chamadas: 1, servico: 'militar' });
  assert.deepEqual([guia.principal, guia.cartoes, guia.complementos], ['pmmg', ['pmmg', 'hiper', 'barra'], ['mapas']], 'o meio do texto recebe outro material de estudo');
  assert.deepEqual(guia.rotina, ['bota', 'meia', 'lanterna']);
  // Página de assunto: o produto do topo e os que o texto cita não voltam nos cartões.
  assert.deepEqual(repartir({ tema: 'enxoval', topo: true, limite: 2, citados: ['bota'] }), { principal: 'meia', cartoes: ['mochila', 'lanterna'], complementos: [], rotina: [] });
  assert.deepEqual(repartir({ tema: 'taf', topo: true, limite: 1, citados: ['elastico'] }), { principal: 'barra', cartoes: ['cronometro'], complementos: [], rotina: [] });
  for (const opcoes of [guia, repartir({ topo: true, chamadas: 3, limite: 4 }), repartir({ inst: 'pmesp', topo: true, chamadas: 2, servico: 'civil' })]) { const todos = [...opcoes.cartoes, ...opcoes.complementos, ...opcoes.rotina]; assert.equal(new Set(todos).size, todos.length, todos.join()); }
  assert.deepEqual(globalThis.UNISEGPUB_ANUNCIOS.repartir({}, { topo: true, chamadas: 2, servico: 'militar' }), { principal: undefined, cartoes: [], complementos: [], rotina: [] });
});
test('loja mostra cursos antes de equipamentos', () => {
  const html = fs.readFileSync('produtos.html', 'utf8');
  assert.ok(html.indexOf('id="cursos"') < html.indexOf('id="livros"') && html.indexOf('id="livros"') < html.indexOf('id="produtos-fisicos"'));
});
