import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { etiquetaDeEspera, instrucao, lerLista, linkAfiliado, montarRegistro, problemaDoLink, separar, semLinkDeAfiliado } from '../js/pages/admin-aprovados-modelo.js';
import { listar } from '../js/pages/admin-produtos-modelo.js';

/* Preços, ganhos e links daqui são inventados: o ganho de verdade fica só no painel. */
const cursos = Object.entries(JSON.parse(fs.readFileSync('data/produtos/candidatos.json', 'utf8')).candidatos).filter(([, c]) => c.aprovado).map(([codigo, c]) => ({ codigo, ...c }));
const [a, b, c, d] = cursos, HOJE = '2026-12-30', link = n => `https://go.hotmart.com/T10000${n}X?dp=1`;
const ler = texto => { const { lidos, avisos } = lerLista(texto, cursos); return { avisos, de: curso => lidos.get(curso.codigo), quantos: lidos.size }; };
const item = (curso, extra = {}) => ({ curso, categoria: curso.categoria, semLink: true, produto: { titulo: curso.titulo, descricao: curso.descricao, href: curso.pagina, imagem: { src: curso.foto }, ativo: false }, ...extra });

test('lê a lista no formato pedido, com valores brasileiros e link normalizado', () => {
  const r = ler(`número ; situação ; link ; ganho ; preço ; comissão
${a.numero} ; aprovado ; https://go.hotmart.com/T100001X ; ganho R$ 1.234,56 ; preço R$ 2.469,12 ; comissão 50%
${b.numero} ; pedido enviado ; não achei ; ganho R$ 38,2 ; preço R$ 97 ; comissão 42,5%`);
  assert.deepEqual(r.de(a), { link: link(1), ganho: 1234.56, preco: 2469.12, percentual: 50, situacao: 'aprovado' });
  assert.deepEqual(r.de(b), { link: null, ganho: 38.2, preco: 97, percentual: 42.5, situacao: 'pedido' });
  assert.deepEqual(r.avisos, []);
});
test('aceita tabela, código no lugar do número e valores na ordem do formato', () => {
  const r = ler(`| número | situação | link | ganho | preço | comissão |
|---|---|---|---|---|---|
| ${a.numero} | aprovado | [link](https://go.hotmart.com/T100001X?dp=1) | R$ 61,10 | R$ 147.00 | 45% |
${b.codigo} - comissão de até R$ 20,00 (40%)`);
  assert.deepEqual(r.de(a), { link: link(1), ganho: 61.1, preco: 147, percentual: 45, situacao: 'aprovado' });
  assert.equal(r.de(b).ganho, 20); assert.equal(r.de(b).percentual, 40); assert.equal(r.de(b).preco, null);
});
test('o que não foi achado fica vazio, nunca zero', () => {
  const { ganho, preco, percentual } = ler(`${a.numero} ; aprovado ; não achei ; ganho R$ 0,00 ; preço não achei ; comissão 0%`).de(a);
  assert.deepEqual([ganho, preco, percentual], [null, null, null]);
});
test('situação do pedido: "não aprovado" não vira aprovado e link que falta não vira curso sumido', () => {
  const situacao = texto => ler(`${a.numero} ; ${texto}`).de(a).situacao;
  assert.equal(situacao('aprovado ; não achei'), 'aprovado'); assert.equal(situacao('não aprovado'), 'recusa'); assert.equal(situacao('solicitação recusada'), 'recusa');
  assert.equal(situacao('não aceita afiliados'), 'recusa'); assert.equal(situacao('aguardando aprovação'), 'pedido'); assert.equal(situacao('não achei ; não achei'), 'sumido');
});
test('link trocado, repetido ou do produtor não entra, e a pessoa é avisada', () => {
  const doProdutor = ler(`${a.numero} ; aprovado ; https://go.hotmart.com/${a.codigo}`);
  assert.equal(doProdutor.de(a).link, null); assert.match(doProdutor.avisos[0], /link do produtor/);
  const repetido = ler(`${a.numero} ; ${link(1)}\n${b.numero} ; ${link(1)}\n${c.numero} ; ${link(3)}`);
  assert.equal(repetido.de(a).link, null); assert.equal(repetido.de(b).link, null); assert.equal(repetido.de(c).link, link(3)); assert.match(repetido.avisos[0], /mesmo link/);
  assert.match(ler(`${a.numero} ; ganho R$ 200,00 ; preço R$ 100,00`).avisos[0], /maior que o preço/);
  const estranho = ler(`9999999 ; aprovado ; ${link(1)}\nPronto, terminei!`);
  assert.equal(estranho.quantos, 0); assert.equal(estranho.avisos.length, 1);
});
test('só link de afiliado da Hotmart vale; a página de venda não', () => {
  assert.equal(linkAfiliado(`${a.pagina}?ref=T100001X`), link(1));
  for (const ruim of [a.pagina, 'https://go.hotmart.com.evil.test/T100001X', 'http://go.hotmart.com/T100001X', 'https://go.hotmart.com/', 'x']) assert.equal(linkAfiliado(ruim), null, ruim);
  assert.equal(semLinkDeAfiliado(a.pagina), true);
  for (const outro of [link(1), 'https://s.shopee.com.br/AbC1', '', undefined]) assert.equal(semLinkDeAfiliado(outro), false, String(outro));
  assert.match(problemaDoLink(a.pagina), /não rende comissão/); assert.equal(problemaDoLink(link(1), a), ''); assert.equal(problemaDoLink('https://s.shopee.com.br/AbC1'), '');
});
test('com link o curso entra no site; sem link fica pausado, com o ganho guardado', () => {
  const lista = ler(`${a.numero} ; aprovado ; ${link(1)} ; ganho R$ 61,10 ; preço R$ 147,00 ; comissão 45%\n${b.numero} ; pedido enviado ; não achei ; ganho R$ 38,20\n${c.numero}`);
  const entra = montarRegistro(item(a), lista.de(a), HOJE), espera = montarRegistro(item(b), lista.de(b), HOJE);
  assert.equal(entra.entraNoSite, true); assert.equal(entra.produto.ativo, true); assert.equal(entra.produto.href, link(1)); assert.equal(entra.produto.imagem, a.foto);
  assert.deepEqual(entra.comissao, { preco: 147, comissao: 61.1, percentual: 45, tipo: 'maxima', conferido_em: HOJE, fonte: `Hotmart, produto ${a.numero}`, observacoes: '' });
  assert.equal(espera.entraNoSite, false); assert.equal(espera.produto.ativo, false); assert.equal(espera.produto.href, b.pagina); assert.equal(espera.comissao.comissao, 38.2);
  assert.deepEqual(etiquetaDeEspera(espera.comissao.observacoes), ['Pedido enviado', '']);
  assert.equal(montarRegistro(item(c), lista.de(c), HOJE), null, 'linha sem novidade não grava nada');
});
test('quando o link chega depois, o ganho e as anotações da pessoa continuam e a situação antiga sai', () => {
  const comissao = { preco: 97, comissao: 38.2, percentual: 42, tipo: 'fixa', conferido_em: '2026-12-29', fonte: 'x', observacoes: 'Pedido de afiliação enviado (visto em 29/12/2026).\nCupom em janeiro.' };
  const depois = montarRegistro(item(b, { comissao }), ler(`${b.numero} ; ${link(2)}`).de(b), HOJE).comissao;
  assert.deepEqual(depois, { preco: 97, comissao: 38.2, percentual: 42, tipo: 'fixa', conferido_em: '2026-12-29', fonte: `Hotmart, produto ${b.numero}`, observacoes: 'Cupom em janeiro.' });
});
test('curso que já está no site só recebe o ganho: link, texto e pausa não mudam', () => {
  const noSite = item(a, { semLink: false, produto: { titulo: 'Nome editado', descricao: 'x', href: link(9), imagem: { src: 'img/a.webp' }, ativo: false, destaque: true } });
  const r = montarRegistro(noSite, ler(`${a.numero} ; aprovado ; ${link(1)} ; ganho R$ 61,10`).de(a), HOJE);
  assert.equal(r.entraNoSite, false); assert.deepEqual(r.produto, { titulo: 'Nome editado', descricao: 'x', href: link(9), imagem: 'img/a.webp', ativo: false, destaque: true }); assert.equal(r.comissao.comissao, 61.1);
  assert.equal(montarRegistro(noSite, ler(`${a.numero} ; aprovado ; ${link(9)}`).de(a), HOJE), null);
});
test('o curso fica na lista do painel até ter link e ganho', () => {
  const p = (titulo, href, extra = {}) => ({ titulo, href, imagem: { src: 'img/a.webp' }, ...extra });
  const catalogo = { cursosGerais: [p(a.titulo, link(1)), p('Nome que a revisão mudou', link(2), { incluido: true }), p(c.titulo, c.pagina, { ativo: false }), p('Outro curso', 'https://go.hotmart.com/Z100009Z'), p('Sem aprovação', 'https://hotmart.com/pt-br/marketplace/produtos/x/Z1Z')] };
  const comissoes = [{ categoria: 'cursosGerais', href: link(1), comissao: 61.1 }, { categoria: 'cursosGerais', href: c.pagina, comissao: 22 }];
  const { pendentes, catalogo: comLink } = separar([a, b, c, d], listar(catalogo, comissoes), comissoes, href => href === link(2) ? b.codigo : null);
  assert.deepEqual(pendentes.map(i => [i.curso?.codigo, Boolean(i.semLink)]), [[b.codigo, false], [c.codigo, true], [d.codigo, true], [undefined, true]]);
  assert.equal(pendentes[1].comissao.comissao, 22); assert.equal(pendentes[2].produto.novo, true);
  assert.deepEqual(comLink.map(i => i.produto.href), [link(1), link(2), 'https://go.hotmart.com/Z100009Z'], 'quem não tem link não conta como produto do site');
  // O ganho anotado enquanto o curso esperava vale quando o link entra pela revisão, sem passar pelo painel.
  const depois = separar([c], listar({ cursosGerais: [p(c.titulo, link(3), { incluido: true })] }, comissoes), comissoes);
  assert.deepEqual(depois.pendentes, []); assert.equal(depois.catalogo[0].comissao.comissao, 22);
});
test('instrução para o Claude do Chrome traz todos os cursos, as travas e o formato que o painel lê', () => {
  const texto = instrucao(cursos);
  for (const curso of cursos) assert.ok(texto.includes(`${curso.numero} ; ${curso.nome} ; ${curso.produtor} ; ${curso.pagina}`), curso.titulo);
  for (const trava of [/Só os cursos da lista/, /Não compre nada/, /pedido de senha, pare/, /Não invente/, /quem confere e salva sou eu/]) assert.match(texto, trava);
  assert.equal(ler(texto.split('Cursos (número')[0]).quantos, 0, 'o modelo de formato não pode ser lido como curso');
});
