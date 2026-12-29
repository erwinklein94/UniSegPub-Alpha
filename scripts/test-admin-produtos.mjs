import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {ganho,legendaGanho,listar,linkSeguro,chaveSimulacao,somarSimulacao,filtrarProdutos} from '../js/pages/admin-produtos-modelo.js';
test('comissão desconhecida não vira zero; comissão em reais tem prioridade sobre percentual',()=>{
  assert.equal(ganho(),null);assert.equal(ganho({preco:298}),null);
  assert.equal(ganho({comissao:0}),0);
  assert.equal(ganho({preco:298,percentual:50,comissao:134}),134);
  assert.match(legendaGanho({comissao:134,tipo:'maxima'}),/^Até/);
  assert.match(legendaGanho({preco:298,percentual:50,tipo:'fixa'}),/^Estimativa/);
  assert.equal(ganho({preco:19.99,percentual:15}),3);
});
test('comissão pertence à categoria e ao Hotlink exatos e só categorias conhecidas são listadas',()=>{
  const p={titulo:'Curso',href:'https://go.hotmart.com/ABC'};
  const resultado=listar({cursosGerais:[p],cursosPmesp:[p],outra:[p]},[{categoria:'cursosGerais',href:p.href,comissao:134}]);
  assert.equal(resultado.length,2);assert.equal(ganho(resultado[0].comissao),134);assert.equal(ganho(resultado[1].comissao),null);
  assert.equal(linkSeguro('javascript:alert(1)'),false);assert.equal(linkSeguro('https://user:pass@example.com'),false);
  assert.equal(linkSeguro('img/../secreto',true),false);assert.equal(linkSeguro('img/capa.webp',true),true);
});
test('publicidade mistura categorias, prioriza destaque e exclui pausados, bloqueados e duplicatas',()=>{
  const contexto={URL};for(const nome of ['produtos-relevancia','anuncios-produtos'])vm.runInNewContext(fs.readFileSync(`js/services/${nome}.js`,'utf8'),contexto);
  const p=(href,extra={})=>({href,titulo:href,imagem:{src:'img/capa.webp'},...extra});
  const catalogo={cursosGerais:[p('pausado',{ativo:false,destaque:true}),p('bloqueado',{destaque:true}),p('hiper',{destaque:true})],livrosEbooks:[p('livro'),p('hiper')],produtosFisicos:[p('mochila')]};
  const selecionados=contexto.UNISEGPUB_ANUNCIOS.selecionar(catalogo,'',href=>href!=='bloqueado');
  assert.equal(selecionados.length,3);assert.equal(selecionados[0].href,'hiper');
  assert.equal(new Set(selecionados.map(p=>p.href)).size,3);
  assert.deepEqual([...selecionados.map(p=>p.href)],['hiper','livro','mochila']);
  assert.equal(contexto.UNISEGPUB_ANUNCIOS.selecionar({cursosGerais:[p('a',{ativo:false})]},'',()=>true).length,0);
});
test('soma mensal combina quantidades individuais e avisa vendas sem comissão, sem erro de centavos',()=>{
  const itens=[{categoria:'cursosGerais',produto:{href:'a'},comissao:{comissao:134}},
    {categoria:'produtosFisicos',produto:{href:'b'},comissao:{comissao:33.89}},
    {categoria:'cursosGerais',produto:{href:'c'}}];
  const quantidades={[chaveSimulacao(itens[0])]:2,[chaveSimulacao(itens[1])]:3,[chaveSimulacao(itens[2])]:5};
  assert.deepEqual(somarSimulacao(itens,quantidades),{total:369.67,vendas:10,semComissao:5,produtos:3});
  assert.equal(somarSimulacao(itens,{}).total,0);
  quantidades[chaveSimulacao(itens[0])]=-1;quantidades[chaveSimulacao(itens[1])]=1.5;
  assert.equal(somarSimulacao(itens,quantidades).total,0);
});
test('lista de produtos: busca sem acento, filtros de atenção e ordem por cliques, com os do site na frente',()=>{
  const p=(titulo,cliques,situacao='Publicado',comissao)=>({categoria:'cursosGerais',produto:{titulo,href:'https://go.hotmart.com/'+titulo.length},situacao,cliques,comissao});
  const itens=[p('Zebra',0),p('Alfa pausado',0,'Pausado'),p('Polícia Civil MG',7,'Publicado',{comissao:20}),p('Beta',3,'Publicado',{comissao:90}),p('Fora',9,'Link indisponível'),p('Antigo',1,'Repetido')];
  const nomes=filtros=>filtrarProdutos(itens,filtros).map(i=>i.produto.titulo);
  assert.deepEqual(nomes({ordem:'cliques'}),['Fora','Polícia Civil MG','Beta','Antigo','Zebra','Alfa pausado']);
  assert.deepEqual(nomes({ordem:'ganho'}).slice(0,2),['Beta','Polícia Civil MG']);
  assert.deepEqual(nomes({busca:'  MG policia '}),['Polícia Civil MG']);
  assert.deepEqual(nomes({mostrar:'sem-clique'}),['Zebra']);assert.deepEqual(nomes({mostrar:'sem-comissao'}),['Zebra']);
  assert.deepEqual(nomes({mostrar:'Pausado'}),['Alfa pausado']);assert.deepEqual(nomes({mostrar:'Repetido'}),['Antigo']);assert.deepEqual(nomes({categoria:'livrosEbooks'}),[]);
  // Contagem que não pôde ser lida não vira "sem clique".
  assert.deepEqual(filtrarProdutos([p('Sem leitura',null)],{mostrar:'sem-clique'}),[]);
});
