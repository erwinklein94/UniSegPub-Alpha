/* Conferência diária, inclusão sem painel e candidatos: docs/REVISAO-PRODUTOS.md. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { consultar, interpretar, linkAfiliado } from './lib/hotmart.mjs';
import { lerDados, vitrine } from './lib/catalogo.mjs';
import { decidir, ligarFichas, parecidos } from './conferir-produtos.mjs';
import { montar, nomeDeArquivo } from './incluir-produtos.mjs';
import { criarCliente, linhaOferta, melhores } from './shopee-produtos.mjs';

const CATEGORIAS = ['cursosPcsp', 'cursosPmesp', 'cursosGerais', 'livrosEbooks', 'produtosFisicos'];
const { candidatos } = JSON.parse(fs.readFileSync('data/produtos/candidatos.json', 'utf8'));
const { relevancia: R } = vitrine();
/* O arquivo do site com outros dados, para testar a regra sem depender do que está publicado. */
function comDados(dados) {
  const codigo = fs.readFileSync('js/services/produtos-disponibilidade.js', 'utf8').replace(/(\/\*<dados>\*\/)[\s\S]*?(\/\*<\/dados>\*\/)/, (_, a, b) => a + JSON.stringify({ fora: [], notas: {}, incluidos: [], ...dados }) + b);
  const janela = { URL }; janela.window = janela; vm.createContext(janela);
  vm.runInContext(codigo, janela); vm.runInContext(fs.readFileSync('js/services/produtos-relevancia.js', 'utf8'), janela);
  return { links: janela.UNISEGPUB_LINKS_PRODUTOS, R: janela.UNISEGPUB_RELEVANCIA };
}
const novo = (extra = {}) => ({ categoria: 'cursosGerais', referencia: 'L1E', titulo: 'Curso PMMG', descricao: 'Preparatório', href: 'https://go.hotmart.com/A100000001B?dp=1', imagem: { src: 'img/a.webp', alt: '' }, ficha: { motivo: 'Motivo', fatos: ['10 aulas'], cuidado: 'Cuidado' }, ...extra });
const titulos = lista => [...lista].map(p => p.titulo);

test('produto incluído entra no catálogo com ficha e nota, sem mexer no original', () => {
  const { links, R } = comDados({ incluidos: [novo()], notas: { a100000001b: [4.6, 122] } });
  const painel = { cursosGerais: [{ titulo: 'Hiper', href: 'https://go.hotmart.com/B2C' }], produtosFisicos: [] }, completo = links.completar(painel);
  assert.deepEqual(titulos(completo.cursosGerais), ['Hiper', 'Curso PMMG']); assert.equal(painel.cursosGerais.length, 1);
  assert.equal(completo.cursosGerais[1].incluido, true); assert.equal(completo.cursosGerais[1].ficha, undefined);
  assert.deepEqual([...R.apresentar(completo.cursosGerais[1], 'cursosGerais').fatos], ['10 aulas', 'Nota 4,6 em 122 avaliações na Hotmart']);
});
test('o painel vence: mesmo link salvo lá, inclusive pausado, não aparece duas vezes', () => {
  const { links } = comDados({ incluidos: [novo()] });
  const painel = { livrosEbooks: [{ titulo: 'Editado no painel', ativo: false, href: 'https://go.hotmart.com/A100000001B' }] };
  assert.deepEqual(Object.values(links.completar(painel)).flatMap(titulos), ['Editado no painel']);
  assert.equal(links.completar(null), null);
});
const loja = catalogo => Object.values(catalogo).flatMap(titulos);
test('a loja não repete produto com o mesmo link, nome ou foto da loja; o painel continua com todos', () => {
  const { links } = comDados({ fora: ['https://go.hotmart.com/D4D'] }), item = (titulo, n, extra) => ({ titulo, href: 'https://go.hotmart.com/' + n, imagem: { src: 'img/a.webp' }, ...extra }), foto = src => ({ imagem: { src } });
  const painel = {
    cursosGerais: [item('Curso A', 'A1A?dp=1'), item('Curso B', 'B2B'), item('Curso PMMG', 'M1M'), item('Curso PPMG', 'P1P'), item('Curso parado', 'D4D'), item('Curso pausado', 'E5E', { ativo: false })],
    livrosEbooks: [item('Outro nome', 'A1A?src=x'), item('  cúrso b! ', 'C3C'), item('Curso parado', 'F6F'), item('Curso pausado', 'G7G')],
    produtosFisicos: [item('Bota marrom', 'H8H', foto('https://cf.shopee.com.br/file/f1')), item('Coturno', 'I9I', foto('https://down-br.example/file/f1?x=1')), item('Meia', 'J1J', foto('https://cf.shopee.com.br/file/f2'))], outra: 'texto' };
  const vitrineSemRepetir = links.prepararVitrine(painel);
  // Siglas parecidas são cursos diferentes, a mesma foto guardada no site não é prova, e o parado ou pausado não conta.
  assert.deepEqual(loja({ ...vitrineSemRepetir, outra: [] }), ['Curso A', 'Curso B', 'Curso PMMG', 'Curso PPMG', 'Curso parado', 'Curso pausado', 'Curso parado', 'Curso pausado', 'Bota marrom', 'Meia']);
  assert.equal(vitrineSemRepetir.outra, 'texto'); assert.equal(loja({ ...links.completar(painel), outra: [] }).length, 13);
  assert.deepEqual([...links.repetidos(links.completar(painel))].map(([sai, fica]) => [sai.titulo, fica.titulo]), [['Outro nome', 'Curso A'], ['  cúrso b! ', 'Curso B'], ['Coturno', 'Bota marrom']]);
  assert.equal(links.mesmoProduto(painel.cursosGerais[2], painel.cursosGerais[3]), false); assert.equal(links.mesmoProduto(painel.cursosGerais[0], painel.livrosEbooks[0]), true);
  assert.equal(links.prepararVitrine(null), null); assert.equal(links.repetidos(undefined).size, 0);
});
test('curso novo tira da loja o antigo da mesma prova, que volta se o novo sair', () => {
  const antigo = { titulo: 'Curso antigo', href: 'https://go.hotmart.com/K1K?dp=1' }, mostra = (dados, painel = {}) => loja(comDados({ incluidos: [novo({ noLugarDe: 'k1k', ...dados.novo })], fora: dados.fora || [] }).links.prepararVitrine({ cursosGerais: [antigo], ...painel }));
  assert.deepEqual(mostra({}), ['Curso PMMG']);
  assert.deepEqual(mostra({ fora: ['https://go.hotmart.com/A100000001B'] }).includes('Curso antigo'), true, 'o novo parou de vender');
  assert.deepEqual(mostra({ novo: { ate: '2020-01-01' } }), ['Curso antigo'], 'a prova do novo já passou');
  assert.ok(mostra({}, { livrosEbooks: [{ titulo: 'Curso PMMG', ativo: false, href: 'https://go.hotmart.com/A100000001B' }] }).includes('Curso antigo'), 'o novo foi pausado no painel');
  assert.equal(comDados({ incluidos: [novo({ noLugarDe: 'k1k' })] }).links.completar({}).cursosGerais[0].noLugarDe, undefined);
});
test('na loja publicada, os cursos trocados não voltam e nenhum nome se confunde com outro', () => {
  const { incluidos } = lerDados(), trocas = Object.entries(candidatos).filter(([, c]) => c.noLugarDe), { links } = vitrine();
  assert.deepEqual(trocas.map(([codigo, c]) => [codigo, c.noLugarDe]).sort(), [['H104234291A', 'K105806643Y'], ['L39257253W', 'A105806523R']]);
  for (const [codigo, c] of trocas) assert.equal(incluidos.find(p => p.referencia === codigo)?.noLugarDe, c.noLugarDe, c.titulo);
  const painel = { cursosGerais: trocas.map(([, c]) => ({ titulo: 'Antigo ' + c.noLugarDe, href: 'https://go.hotmart.com/' + c.noLugarDe })) };
  assert.ok(!loja(links.prepararVitrine(painel)).some(t => t.startsWith('Antigo')));
  // PMMG e PPMG mudam uma letra: sem a sigla, os nomes ainda precisam ser diferentes.
  const semSigla = Object.values(candidatos).map(c => R.apresentar(c, c.categoria).titulo.replace(/\b[A-Z]{4,5}\b/g, ''));
  assert.equal(new Set(semSigla).size, semSigla.length, semSigla.join(' | '));
});
test('conferência diária aponta o mesmo curso em dois links e a instituição com mais de um curso', () => {
  const { links, R } = comDados({}), p = (titulo, n) => ({ titulo, href: 'https://go.hotmart.com/' + n }), r = (n, referencia) => ({ endereco: 'https://go.hotmart.com/' + n, referencia });
  const catalogo = { cursosGerais: [p('Curso PMMG manhã', 'A1A'), p('Curso PMMG noite', 'B2B'), p('Curso PMPR', 'C3C'), p('Sem resposta', 'D4D')] };
  const { iguais, daInstituicao } = parecidos(catalogo, [r('A1A', 'X9'), r('B2B', 'X9'), r('C3C', 'Y9')], { links, relevancia: R });
  assert.deepEqual(iguais, [['X9', ['Curso PMMG manhã', 'Curso PMMG noite']]]); assert.deepEqual(daInstituicao, [['pmmg', ['Curso PMMG manhã', 'Curso PMMG noite']]]);
});
test('curso feito para uma prova sai do site depois do dia dela', () => {
  const dia = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), mostra = ate => comDados({ incluidos: [novo({ ate })] }).links.completar({}).cursosGerais?.length || 0;
  assert.equal(mostra(dia(-2)), 0); assert.equal(mostra(dia(0)), 1); assert.equal(mostra(dia(30)), 1);
  // Vale também quando o link foi salvo no painel: ele deixa de ser permitido em todas as páginas.
  const { links } = comDados({ incluidos: [novo({ ate: dia(-2) }), novo({ ate: dia(5), referencia: 'M2E', href: 'https://go.hotmart.com/B100000002C?dp=1' })] });
  assert.deepEqual(['https://go.hotmart.com/A100000001B', 'https://go.hotmart.com/B100000002C?src=x'].map(h => [links.vencido(h), links.permitido(h), links.referencia(h)]), [[true, false, 'L1E'], [false, true, 'M2E']]);
  assert.equal(links.referencia('https://go.hotmart.com/Z1Z'), null); assert.equal(links.referencia(''), null);
});
test('link salvo no painel ganha o texto próprio do curso, e link trocado só gera aviso', () => {
  const [codigo, outro] = Object.keys(candidatos), salvo = (titulo, referencia, n, extra) => ({ endereco: `https://go.hotmart.com/T10000${n}A`, titulo, referencia, nome: 'Nome na Hotmart', situacao: 'à venda', noPainel: true, ...extra });
  const dados = { fora: [], notas: {}, incluidos: [novo()] }, certo = salvo('Nome mudado no painel', codigo, 1);
  const { dados: novos, ligados, trocados } = ligarFichas(dados, [certo, salvo(candidatos[outro].titulo, codigo, 2), salvo('Hiper-Estudo', 'Z1Z', 3), salvo('x', outro, 4, { noPainel: false }), salvo('x', outro, 5, { situacao: 'venda desligada' })], candidatos);
  assert.deepEqual(ligados.map(p => [p.referencia, p.href]), [[codigo, 'https://go.hotmart.com/T100001A?dp=1']]); assert.deepEqual(trocados.map(r => r.titulo), [candidatos[outro].titulo]);
  assert.equal(novos.incluidos.length, 2); assert.equal(dados.incluidos.length, 1);
  assert.equal(ligarFichas(novos, [certo], candidatos).ligados.length, 0, 'não repete no dia seguinte');
  // Se a pessoa troca o link no painel, a ficha acompanha o link novo e o antigo sai.
  const depois = ligarFichas(novos, [salvo('x', codigo, 9)], candidatos).dados.incluidos.filter(p => p.referencia === codigo);
  assert.deepEqual(depois.map(p => p.href), ['https://go.hotmart.com/T100009A?dp=1']);
  // No site: nome e pausa do painel, ficha do repositório, sem repetir o curso.
  const { links, R } = comDados({ incluidos: novos.incluidos }), completo = links.completar({ cursosGerais: [{ titulo: 'Nome mudado no painel', href: 'https://go.hotmart.com/T100001A?dp=1' }] });
  assert.deepEqual(titulos(completo.cursosGerais), ['Nome mudado no painel', 'Curso PMMG']); assert.equal(R.apresentar(completo.cursosGerais[0], 'cursosGerais').motivo, candidatos[codigo].ficha.motivo);
});
test('produto criado no painel vai para a página da instituição escrita no nome', () => {
  const { links } = comDados({}), item = (titulo, filtro) => ({ titulo, href: 'https://go.hotmart.com/' + titulo.length, imagem: { src: 'img/a.webp' }, filtro });
  const pmmg = item('Curso Soldado PMMG', { geral: true }), mochila = item('Mochila', { geral: true }), fixo = item('Curso PMMG de brinde', { instituicoes: ['pmsc'] });
  assert.deepEqual([...R.classificar(pmmg).instituicoes], ['pmmg']); assert.equal(R.classificar(pmmg).geral, false);
  assert.equal(R.classificar(mochila).geral, true); assert.deepEqual([...R.classificar(fixo).instituicoes], ['pmsc']);
  assert.equal(R.selecionar({ cursosGerais: [mochila, pmmg] }, { inst: 'pmmg', permitido: links.permitido })[0].titulo, pmmg.titulo);
  assert.ok(!titulos(R.selecionar({ cursosGerais: [mochila, pmmg] }, { inst: 'pmsc', permitido: links.permitido })).includes(pmmg.titulo));
});

const resposta = (n, situacao, nota) => ({ endereco: 'https://go.hotmart.com/X' + n, situacao, nota });
test('conferência tira o que parou, devolve o que voltou e guarda nota com 5 avaliações ou mais', () => {
  const antes = { fora: ['https://go.hotmart.com/X1'], notas: { x3: [4.5, 100] }, incluidos: [] };
  const d = decidir(antes, [resposta(1, 'à venda'), resposta(2, 'venda desligada'), resposta(3, 'à venda', [4.5, 105]), resposta(4, 'à venda', [4.8, 12]), resposta(5, 'à venda', [5, 4]), resposta(6, 'sem página')]);
  assert.deepEqual(d.dados.fora, ['https://go.hotmart.com/X2', 'https://go.hotmart.com/X6']); assert.equal(d.mudou, true);
  assert.deepEqual(d.dados.notas, { x3: [4.5, 100], x4: [4.8, 12] }, 'cinco avaliações a mais não justificam publicar o site');
  assert.deepEqual(decidir(antes, [resposta(3, 'à venda', [4.4, 105])]).dados.notas.x3, [4.4, 105]);
  assert.deepEqual(antes.fora, ['https://go.hotmart.com/X1']);
});
test('na dúvida a conferência não muda nada', () => {
  const dados = { fora: [], notas: {}, incluidos: [] }, varios = (n, situacao, de = 0) => Array.from({ length: n }, (_, i) => resposta(de + i, situacao));
  assert.equal(decidir(dados, varios(5, 'desconhecida')).mudou, false);
  const muitos = decidir(dados, [...varios(6, 'sem página'), ...varios(20, 'à venda', 50)]); assert.equal(muitos.travou, true); assert.equal(muitos.mudou, false);
  assert.equal(decidir(dados, [...varios(6, 'sem página'), ...varios(20, 'à venda', 50)], true).dados.fora.length, 6, 'só com --forcar');
  assert.equal(decidir(dados, [...varios(6, 'desconhecida'), ...varios(5, 'à venda', 50)]).travou, true);
  assert.equal(decidir(dados, [...varios(5, 'sem página'), ...varios(20, 'à venda', 50)]).travou, false);
});
test('leitura da página da Hotmart distingue à venda, desligada, inexistente e dúvida', async () => {
  const pagina = perfil => `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { profile: perfil } } })}</script></html>`;
  const produto = { producerReferenceCode: 'L9628302E', name: 'Curso <b>PMMG</b>', hotmarter: { name: 'Produtor' }, avatar: 'https://hotmart.s3.amazonaws.com/a.jpg' };
  const ler = async (corpo, status = 200) => (await consultar('https://go.hotmart.com/A1B', async () => new Response(corpo, { status })));
  const venda = await ler(pagina({ salesEnabled: true, product: produto, customerReview: { rating: 4.557, totalReviews: 122 } }));
  assert.deepEqual([venda.situacao, venda.referencia, venda.nome, venda.nota], ['à venda', 'L9628302E', 'Curso PMMG', [4.6, 122]]);
  assert.equal((await ler(pagina({ salesEnabled: false, product: produto }))).situacao, 'venda desligada');
  assert.equal((await ler('', 404)).situacao, 'sem página');
  for (const [corpo, status] of [['<html>manutenção</html>', 200], [pagina({ product: produto }), 200], ['', 503], ['', 403]]) assert.equal((await ler(corpo, status)).situacao, 'desconhecida');
  assert.equal((await consultar('https://go.hotmart.com/A1B', async () => { throw Error('sem rede'); })).situacao, 'desconhecida');
  assert.equal(interpretar('<html></html>'), null);
});

test('link de afiliado é aceito nos formatos da Hotmart e vira sempre o mesmo endereço', () => {
  for (const certo of ['https://go.hotmart.com/P105806761U', ' https://go.hotmart.com/p105806761u?dp=1&src=x ', 'https://hotmart.com/pt-br/marketplace/produtos/curso/L9628302E?ref=P105806761U']) assert.equal(linkAfiliado(certo), 'https://go.hotmart.com/P105806761U?dp=1');
  for (const errado of ['', 'P105806761U', 'http://go.hotmart.com/P105806761U', 'https://hotmart.com/pt-br/marketplace/produtos/curso/L9628302E', 'https://go.hotmart.com.evil.test/P105806761U', 'https://go.hotmart.com/P105806761U/outro', 'javascript:alert(1)']) assert.equal(linkAfiliado(errado), null, errado);
});
test('inclusão recusa link do produtor, produto repetido, parado ou sem texto pronto', () => {
  const link = 'https://go.hotmart.com/P105806761U?dp=1', pagina = { situacao: 'à venda', referencia: 'L9628302E', nome: 'Curso', produtor: 'Produtor' };
  const motivo = extra => montar({ link, pagina, candidatos, ...extra }).recusado;
  assert.match(motivo({ link: null }), /não é um link de afiliado/); assert.match(motivo({ link: 'https://go.hotmart.com/L9628302E?dp=1' }), /não rende comissão/);
  assert.match(motivo({ pagina: { ...pagina, situacao: 'venda desligada' } }), /venda desligada/);
  const salvo = href => ({ noPainel: new Map([['L9628302E', { titulo: 'Já existe', href }]]) });
  assert.match(motivo(salvo('https://go.hotmart.com/B2C')), /já está no painel.*outro link/); assert.equal(motivo(salvo(link)), undefined, 'o mesmo link salvo no painel só recebe o texto');
  assert.match(motivo({ pagina: { ...pagina, referencia: 'Z1Z' } }), /falta o texto/);
  const { produto } = montar({ link, pagina, candidatos });
  assert.equal(produto.href, link); assert.equal(produto.imagem.src, 'img/HOTMART/curso-completo-pmmg-instituto-oliver.webp'); assert.equal(nomeDeArquivo('Ação & Reação: 2ª'), 'acao-reacao-2');
});

/* Vale para o que está à espera de link e para o que já entrou. */
function conferirTexto(p, nome) {
  assert.ok(CATEGORIAS.includes(p.categoria), nome); assert.ok(p.titulo.length <= 70, nome + ': título longo'); assert.ok(p.descricao, nome);
  assert.ok(p.ficha.motivo && p.ficha.cuidado, nome); assert.ok(p.ficha.fatos.length >= 3 && p.ficha.fatos.length <= 5 && p.ficha.fatos.every(f => f.length <= 75), nome);
  assert.ok(!/garant(e|imos|ia de) aprova|100%|melhor curso/i.test(JSON.stringify(p)), nome + ': promessa'); assert.match(p.ate || '2027-01-01', /^20\d\d-\d\d-\d\d$/);
}
test('cada candidato tem texto completo e aparece entre as primeiras ofertas da página da instituição dele', () => {
  // Página de cada curso, com o lugar dele entre as ofertas. O treino do TAF não é de uma instituição só.
  const destino = { L9628302E: { pmmg: 1 }, H104234291A: { pcmg: 1 }, B72544234K: { pmesp: 1 }, L39257253W: { pmerj: 1 }, N52138468G: { pmpr: 1 }, I106704164G: { pppe: 1 },
    H107334219D: { pmpe: 1 }, N107940877B: { bmpe: 1, pmpe: 2 }, R96102902Q: { pcto: 1 }, B10824889G: { ppmg: 1 }, V53100178C: {} };
  assert.deepEqual(Object.keys(candidatos).sort(), Object.keys(destino).sort());
  const incluidos = Object.entries(candidatos).map(([referencia, c], i) => montar({ link: `https://go.hotmart.com/T${100000 + i}A?dp=1`, pagina: { situacao: 'à venda', referencia }, candidatos }).produto);
  const { links, R } = comDados({ incluidos }), item = (titulo, href, extra) => ({ titulo, href, imagem: { src: 'img/a.webp' }, ...extra });
  const completo = links.completar({ cursosGerais: [item('PC MG (Polícia Civil de Minas Gerais) - Investigador', 'https://go.hotmart.com/K105806643Y'), item('PM RJ (Polícia Militar do Rio de Janeiro) - Soldado', 'https://go.hotmart.com/A105806523R'), item('Hiper-Estudo', 'https://go.hotmart.com/Q108086691J', { destaque: true })], cursosPcsp: [item('PCSP - Curso de Informática', 'https://go.hotmart.com/K105562579S')], produtosFisicos: [item('Barra fixa para porta', 'https://s.shopee.com.br/9fHIyi0uae')] });
  for (const p of incluidos) {
    conferirTexto(p, p.referencia);
    const lugares = destino[p.referencia]; assert.deepEqual([...R.classificar(p).instituicoes].sort(), Object.keys(lugares).sort(), p.titulo);
    for (const [inst, lugar] of Object.entries(lugares)) assert.equal(titulos(R.selecionar(completo, { inst, permitido: links.permitido }))[lugar - 1], p.titulo, inst);
    if (!Object.keys(lugares).length) assert.deepEqual(titulos(R.selecionar(completo, { tema: 'taf', limite: 2, permitido: links.permitido })), ['Barra fixa para porta', p.titulo]);
  }
});
test('produtos já incluídos no site têm texto, foto no repositório e link de afiliado', () => {
  const { incluidos } = lerDados();
  assert.equal(new Set(incluidos.map(p => p.referencia)).size, incluidos.length);
  for (const p of incluidos) {
    conferirTexto(p, p.titulo); assert.ok(fs.existsSync(p.imagem.src), p.imagem.src);
    assert.match(p.href, /^https:\/\/(go\.hotmart\.com\/[A-Z]\d+[A-Z]\?dp=1|s\.shopee\.com\.br\/[A-Za-z0-9]+|shope\.ee\/[A-Za-z0-9]+)$/); assert.ok(!p.href.includes(p.referencia), 'link do produtor não rende comissão');
  }
});

test('Shopee: pedido assinado, erro sem vazar segredo e comissão fora do registro público', async () => {
  const pedidos = [], no = { itemId: 22, shopId: 11, productName: 'Mochila', imageUrl: 'https://down-br.img.susercontent.com/a.webp', sales: 900, ratingStar: '4.8', priceMin: '99.90', priceMax: '99.90', commissionRate: '0.08', commission: '7.99', shopName: 'Loja' };
  const cliente = dados => criarCliente({ appId: '123', segredo: 'segredo-privado', buscar: async (url, opcoes) => { pedidos.push({ url, opcoes }); return Response.json(dados); } });
  const [oferta] = await cliente({ data: { productOfferV2: { nodes: [no] } } }).procurar('mochila "50 L"');
  assert.match(pedidos[0].opcoes.headers.Authorization, /^SHA256 Credential=123, Timestamp=\d+, Signature=[0-9a-f]{64}$/); assert.ok(JSON.parse(pedidos[0].opcoes.body).query.includes('keyword:"mochila \\"50 L\\""'));
  assert.ok(!/7[.,]99|8 ?%|0[.,]08|comiss/i.test(linhaOferta(oferta))); assert.equal(oferta.comissao, 7.99);
  assert.equal((await cliente({ data: { productOfferV2: { nodes: [no] } } }).item(['11', '22'])).titulo, 'Mochila'); assert.equal(await cliente({ data: { productOfferV2: { nodes: [] } } }).item(['11', '22']), null);
  assert.equal(await cliente({ data: { generateShortLink: { shortLink: 'https://s.shopee.com.br/AbC1' } } }).link('https://shopee.com.br/product/11/22'), 'https://s.shopee.com.br/AbC1');
  await assert.rejects(cliente({ data: { generateShortLink: { shortLink: 'https://evil.test/x' } } }).link('https://shopee.com.br/product/11/22'), /inesperado/);
  await assert.rejects(cliente({ errors: [{ message: 'segredo-privado', extensions: { code: 10020 } }] }).procurar('x'), erro => /10020/.test(erro.message) && !erro.message.includes('segredo'));
  assert.deepEqual(melhores([oferta, { ...oferta, vendas: 5 }, { ...oferta, avaliacao: 4 }, { ...oferta, vendas: 5000 }]).map(o => o.vendas), [5000, 900]);
});
test('rotina diária só publica da main, depois dos testes, e sem escrever os segredos', () => {
  const rotina = fs.readFileSync('.github/workflows/conferir-produtos.yml', 'utf8');
  assert.match(rotina, /if: github\.ref == 'refs\/heads\/main'/); assert.match(rotina, /steps\.testes\.outcome == 'success'/);
  assert.equal((rotina.match(/secrets\./g) || []).length, 2); assert.ok(!/echo[^\n]*SHOPEE|pull_request/.test(rotina));
});
