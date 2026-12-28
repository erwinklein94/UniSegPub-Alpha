import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { idProduto } from '../js/pages/admin-analytics.js';

const codigo = fs.readFileSync(new URL('../js/ui/analytics.js', import.meta.url), 'utf8');
function ambiente(hostname = 'universosegpub.com.br', pathname = '/produtos.html', consentimento = true, search = '') {
  const eventos = {}, cliques = [], scripts = [];
  const autorizacao = { analytics: consentimento };
  const requisicoes = [];
  const window = { location: { hostname, pathname, origin: 'https://' + hostname, search },
    USPConsent: { get: () => autorizacao },
    addEventListener: (nome, callback) => { eventos[nome] = callback; },
    localStorage: { getItem: () => null }, sessionStorage: { getItem: () => null, setItem: () => {} },
    crypto: { randomUUID: () => 'sessao-de-teste' },
    fetch: (...args) => { requisicoes.push(args); return Promise.resolve(); }, document: {
    referrer: 'https://origem.example/pagina?email=nao-transmitir#segredo',
    querySelector: () => null, createElement: () => ({}), head: { append: s => scripts.push(s) },
    addEventListener: (nome, callback) => { eventos[nome] = callback; if (nome === 'click') cliques.push(callback); }
  } };
  const context = vm.createContext({ window, URL });
  vm.runInContext(codigo, context);
  const dados = () => Array.from(window.dataLayer || [], e => Array.from(e));
  function clicar(href, tipo = 'click', button = 0) {
    const card = { querySelector: () => ({ textContent: 'Produto da vitrine' }) };
    const link = { href, closest: seletor => seletor === '.produto-card' || seletor.includes(',') ? card : null };
    eventos[tipo]?.({ type: tipo, button, target: { closest: () => link } });
  }
  return { window, context, scripts, eventos, cliques, dados, clicar, autorizacao, requisicoes };
}

test('sem consentimento não carrega GA4, não registra acessos e não mede cliques', () => {
  const a = ambiente('universosegpub.com.br', '/produtos.html', false);
  a.clicar('https://go.hotmart.com/ABC123');
  assert.equal(a.scripts.length, 0);
  assert.equal(a.requisicoes.length, 0);
  assert.equal(a.dados().filter(e => e[0] === 'event' || e[0] === 'config').length, 0);
  a.autorizacao.analytics = true;
  a.eventos['usp:consent-change']();
  a.eventos['usp:consent-change']();
  assert.equal(a.scripts.length, 1);
  assert.equal(a.requisicoes.length, 1);
  assert.equal(JSON.stringify(a.dados()).includes('nao-transmitir'), false);
  const registro = JSON.parse(a.requisicoes[0][1].body);
  assert.equal(registro.referencia, 'https://origem.example');
  a.autorizacao.analytics = false;
  a.clicar('https://go.hotmart.com/ABC123');
  assert.equal(a.dados().filter(e => e[0] === 'event').length, 0);
});
test('campanha conhecida identifica Google CPC após consentimento, sem enviar query ou dados pessoais', () => {
  const a = ambiente('universosegpub.com.br', '/', false, '?utm_source=google&utm_medium=cpc&utm_campaign=usp_home_100_202610&utm_content=salarios&email=nao-transmitir&gclid=nao-transmitir');
  assert.equal(a.dados().filter(e => e[0] === 'config').length, 0);
  a.autorizacao.analytics = true; a.eventos['usp:consent-change']();
  const config = a.dados().find(e => e[0] === 'config')[2];
  assert.equal(config.campaign_source, 'google'); assert.equal(config.campaign_medium, 'cpc');
  assert.equal(config.campaign_name, 'usp_home_100_202610'); assert.equal(config.campaign_content, 'salarios');
  assert.equal(config.page_location, 'https://universosegpub.com.br/');
  assert.equal(JSON.stringify(a.dados()).includes('nao-transmitir'), false);
  assert.equal(JSON.stringify(a.requisicoes).includes('usp_home_100_202610'), false);
});
test('visita vinda do botão de compartilhar é reconhecida, sem repassar outros parâmetros', () => {
  const a = ambiente('universosegpub.com.br', '/artigos/concurso-pcmg.html', true, '?utm_source=whatsapp&utm_medium=compartilhar&email=nao-transmitir');
  const config = a.dados().find(e => e[0] === 'config')[2];
  assert.equal(config.campaign_source, 'whatsapp'); assert.equal(config.campaign_name, 'botao_compartilhar');
  assert.equal(JSON.stringify(a.dados()).includes('nao-transmitir'), false);
});
test('botão de compartilhar conta o uso só com consentimento', () => {
  const a = ambiente('universosegpub.com.br', '/artigos/concurso-pcmg.html', false), alvo = { closest: s => s === '[data-compartilhar]' ? {} : null };
  a.cliques.forEach(ouvinte => ouvinte({ type: 'click', button: 0, target: alvo }));
  assert.equal(a.dados().filter(e => e[1] === 'share').length, 0);
  a.autorizacao.analytics = true;
  a.cliques.forEach(ouvinte => ouvinte({ type: 'click', button: 0, target: alvo }));
  const envios = a.dados().filter(e => e[1] === 'share');
  assert.equal(envios.length, 1); assert.equal(envios[0][2].method, 'whatsapp'); assert.equal(envios[0][2].item_id, '/artigos/concurso-pcmg.html');
});
test('clique na barra fixa, no texto e nos itens da rotina é medido em posições separadas', () => {
  for (const [seletor, posicao] of [['.oferta-fixa', 'oferta_fixa'], ['[data-ofertas-servico]', 'oferta_servico'], ['[data-oferta-linha]', 'oferta_texto'], ['[data-produto-ref]', 'oferta_texto'], ['.oferta-card', 'oferta_guia']]) {
    const a = ambiente(), card = { querySelector: () => ({ textContent: 'Produto' }) };
    const link = { href: 'https://go.hotmart.com/ABC123', closest: s => s === seletor || s.includes(',') ? card : null };
    a.eventos.click({ type: 'click', button: 0, target: { closest: () => link } });
    assert.ok(JSON.stringify(a.dados().find(e => e[1] === 'select_item')).includes(posicao), posicao);
  }
});
test('rótulos desconhecidos ou adulterados não viram atribuição da campanha', () => {
  for (const search of ['?utm_source=google&utm_medium=cpc&utm_campaign=email@exemplo.com', '?utm_source=outro&utm_medium=cpc&utm_campaign=usp_home_100_202610']) {
    const a = ambiente('universosegpub.com.br', '/', true, search);
    assert.equal(a.dados().find(e => e[0] === 'config')[2].campaign_name, undefined);
  }
  const a = ambiente('universosegpub.com.br', '/', true, '?utm_source=google&utm_medium=cpc&utm_campaign=usp_home_100_202610&utm_content=email@exemplo.com');
  assert.equal(a.dados().find(e => e[0] === 'config')[2].campaign_content, undefined);
  assert.equal(JSON.stringify(a.dados()).includes('email@exemplo.com'), false);
});
test('inicia uma única coleta e não registra conversões de venda na abertura', () => {
  const a = ambiente();
  vm.runInContext(codigo, a.context);
  assert.equal(a.scripts.length, 1);
  assert.equal(a.dados().filter(e => e[0] === 'config').length, 1);
  assert.equal(a.dados().filter(e => e[0] === 'event').length, 0);
});
test('clique identifica produto do catálogo, origem e vitrine sem preço ou receita', () => {
  const a = ambiente();
  a.window.UNISEGPUB_PRODUTOS = { cursosGerais: [{ href: 'https://go.hotmart.com/ABC123', titulo: 'Curso', comissao: 100 }] };
  a.clicar('https://go.hotmart.com/ABC123?src=campanha&email=nao-transmitir');
  const evento = a.dados().find(e => e[1] === 'select_item');
  assert.ok(evento);
  assert.equal(evento[2].send_to, 'G-M2ZJSB081C');
  assert.equal(evento[2].item_list_name, '/produtos.html:vitrine');
  assert.equal(evento[2].items[0].item_id, 'hotmart:ABC123');
  assert.equal(evento[2].items[0].item_name, 'Curso');
  assert.equal(evento[2].items[0].item_category, 'cursosGerais');
  assert.equal(evento[2].items[0].affiliation, 'Hotmart');
  assert.equal('value' in evento[2], false);
  assert.equal(JSON.stringify(evento).includes('nao-transmitir'), false);
  assert.equal(JSON.stringify(evento).includes('comissao'), false);
});
test('aceita botão do meio, ignora clique direito e domínios falsos', () => {
  const a = ambiente();
  for (const href of ['https://s.shopee.com.br.evil.test/ABC', 'http://s.shopee.com.br/ABC', 'https://u:p@s.shopee.com.br/ABC']) a.clicar(href);
  a.clicar('https://s.shopee.com.br/ABC', 'auxclick', 2);
  assert.equal(a.dados().filter(e => e[0] === 'event').length, 0);
  a.clicar('https://s.shopee.com.br/ABC', 'auxclick', 1);
  assert.equal(a.dados().filter(e => e[1] === 'select_item').length, 1);
  a.clicar('https://shope.ee/LinkAPI?sub_id=nao-transmitir');
  const ultimo = a.dados().filter(e => e[1] === 'select_item').at(-1);
  assert.equal(ultimo[2].items[0].affiliation, 'Shopee');
  assert.equal(ultimo[2].items[0].item_id, 'shopee:LinkAPI');
  assert.equal(JSON.stringify(ultimo).includes('nao-transmitir'), false);
});
test('outra loja só é medida quando o link está no catálogo, sem enviar o código de afiliado', () => {
  const a = ambiente(), link = 'https://www.estrategiaconcursos.com.br/curso/exemplo/?codigo=nao-transmitir';
  a.clicar(link); assert.equal(a.dados().filter(e => e[0] === 'event').length, 0);
  a.window.UNISEGPUB_PRODUTOS = { cursosGerais: [{ href: link, titulo: 'Curso PMMG para Soldado' }, { href: 'https://loja.example/x', titulo: 'Pausado', ativo: false }] };
  a.clicar(link); a.clicar('https://loja.example/x'); a.clicar('https://www.estrategiaconcursos.com.br/curso/outro/');
  const eventos = a.dados().filter(e => e[1] === 'select_item'); assert.equal(eventos.length, 1);
  const [item] = eventos[0][2].items;
  assert.deepEqual([item.item_id, item.item_name, item.affiliation, item.item_category], ['loja:curso-pmmg-para-soldado', 'Curso PMMG para Soldado', 'estrategiaconcursos.com.br', 'cursosGerais']);
  assert.equal(JSON.stringify(eventos).includes('nao-transmitir'), false);
});
test('ignora catálogo pausado, admin e ambientes de teste', () => {
  const a = ambiente();
  a.window.UNISEGPUB_PRODUTOS = { produtosFisicos: [{ href: 'https://s.shopee.com.br/ABC', ativo: false }] };
  a.clicar('https://s.shopee.com.br/ABC');
  assert.equal(a.dados().filter(e => e[0] === 'event').length, 0);
  for (const [host, path] of [['localhost', '/'], ['universosegpub.com.br', '/admin.html'], ['universosegpub.com.br', '/admin-produtos.html']]) {
    const b = ambiente(host, path);
    assert.equal(b.scripts.length, 0);
    assert.equal(b.dados().length, 0);
  }
});
test('clique em produto é gravado para o painel com produto, página e lugar, sem o endereço da loja', () => {
  const a = ambiente('universosegpub.com.br', '/artigos/concurso-pmmg.html'); assert.equal(a.requisicoes.length, 1);
  a.clicar('https://go.hotmart.com/ABC123?dp=1&email=nao-transmitir'); assert.equal(a.requisicoes.length, 2);
  const [endereco, opcoes] = a.requisicoes[1];
  assert.ok(endereco.endsWith('/rest/v1/acessos')); assert.equal(opcoes.keepalive, true); // A gravação sobrevive à troca de página.
  assert.deepEqual(JSON.parse(opcoes.body), { pagina: 'clique/hotmart:ABC123', sessao: 'sessao-de-teste', referencia: 'artigos/concurso-pmmg.html#vitrine' });
  assert.equal(JSON.stringify(a.requisicoes).includes('nao-transmitir'), false);
});
test('clique não é gravado sem consentimento, depois da recusa nem no navegador do administrador', () => {
  const recusado = ambiente('universosegpub.com.br', '/produtos.html', false); recusado.clicar('https://go.hotmart.com/ABC123'); assert.equal(recusado.requisicoes.length, 0);
  const mudou = ambiente(); mudou.autorizacao.analytics = false; mudou.clicar('https://go.hotmart.com/ABC123'); assert.equal(mudou.requisicoes.length, 1);
  const admin = ambiente(); admin.window.localStorage.getItem = chave => chave === 'usp_nao_contar' ? '1' : null; admin.clicar('https://go.hotmart.com/ABC123'); assert.equal(admin.requisicoes.length, 1);
});
test('o painel reconhece o produto pelo mesmo código que o site grava', () => {
  const produtos = [{ href: 'https://go.hotmart.com/K105562484Y?dp=1', titulo: 'Curso' }, { href: 'https://s.shopee.com.br/Ab123xyz/', titulo: 'Bota' }, { href: 'https://shope.ee/LinkAPI?sub_id=x', titulo: 'Mochila' },
    { href: 'https://www.estrategiaconcursos.com.br/curso/exemplo/?codigo=x', titulo: 'Curso PMMG: Soldado & Oficial (Pós-Edital)' }];
  for (const produto of produtos) {
    const a = ambiente(); a.window.UNISEGPUB_PRODUTOS = { cursosGerais: produtos }; a.clicar(produto.href);
    assert.equal(JSON.parse(a.requisicoes[1][1].body).pagina, 'clique/' + idProduto(produto), produto.titulo);
  }
});
