import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { estadoConcurso, filtrarConcursos, resumoConcursos } from '../js/pages/concursos-modelo.js';
const dados = JSON.parse(fs.readFileSync('data/concursos/destaques.json','utf8'));

// Itens fixos: a regra não pode depender de quais concursos estão em destaque hoje.
const REVISAO = '2026-10-18';
const agora = '2026-10-18T12:00:00-03:00';
const item = extra => ({ banca:'Cebraspe', vagas:'100', cargos:'Soldado', situacao:'inscricoes', inicio:'2026-10-01T00:00:00-03:00', fim:'2026-10-26T18:00:00-03:00', ...extra });
const itens = [
  item({ id:'aberta-pe', inst:'pcpe', uf:'PE', tipo:'civil', nome:'Polícia Civil de Pernambuco', vagas:'1.315' }),
  item({ id:'aberta-al', inst:'bmal', uf:'AL', tipo:'bombeiros', nome:'Bombeiros de Alagoas', vagas:'172' }),
  item({ id:'encerrada', inst:'pmal', uf:'AL', tipo:'militar', nome:'Polícia Militar de Alagoas', fim:'2026-10-16T18:00:00-03:00' }),
  item({ id:'andamento', inst:'pf', uf:'BR', tipo:'federal', nome:'Polícia Federal', situacao:'andamento', vagas:'1.000' }),
  item({ id:'futura', inst:'pcto', uf:'TO', tipo:'civil', nome:'Polícia Civil do Tocantins', inicio:'2026-11-11T10:00:00-03:00', fim:'2026-12-01T18:00:00-03:00' })
];

test('contadores somam só inscrições abertas, sem vagas de fases posteriores ou futuras', () => {
  assert.deepEqual(resumoConcursos(itens,REVISAO,agora),{total:5,abertas:2,vagas:1487,andamento:2});
  assert.equal(resumoConcursos(filtrarConcursos(itens,{uf:'PE'},REVISAO,agora),REVISAO,agora).vagas,1315);
});
test('o prazo encerra no segundo seguinte ao horário do edital', () => {
  const aberta=itens[1];
  assert.equal(estadoConcurso(aberta,REVISAO,'2026-10-26T17:59:59-03:00').grupo,'abertas');
  assert.equal(estadoConcurso(aberta,REVISAO,'2026-10-26T18:00:01-03:00').chave,'encerrado');
  assert.equal(estadoConcurso(itens[2],REVISAO,agora).grupo,'andamento');
});
test('dados antigos não continuam como inscrições abertas e futuras não antecipam abertura', () => {
  assert.equal(resumoConcursos([item({ id:'longa', fim:'2026-12-16T18:00:00-03:00' })],REVISAO,'2026-11-03T12:00:00-03:00').abertas,0);
  assert.equal(estadoConcurso(itens[4],REVISAO,agora).chave,'previsto');
});
test('filtros combinam instituição, UF, carreira, situação e busca sem acentos', () => {
  assert.equal(filtrarConcursos(itens,{busca:'policia cebraspe',uf:'PE',tipo:'civil',situacao:'abertas'},REVISAO,agora).length,1);
  assert.equal(filtrarConcursos(itens,{inst:'pf'},REVISAO,agora)[0].id,'andamento');
  assert.equal(filtrarConcursos(itens,{busca:'xyznenhum'},REVISAO,agora).length,0);
});
test('todos os destaques têm fonte, imagem, campos e cronogramas válidos', () => {
  const ids=new Set();
  for(const item of dados.itens) {
    assert.ok(!ids.has(item.id)); ids.add(item.id);
    for(const campo of ['nome','cargos','vagas','salario','requisitos','etapa','documento','banca','prazo']) assert.ok(item[campo]?.length>0,item.id+' '+campo);
    for(const url of [item.fonte,item.fonteConfirmacao,...(item.fontesComplementares||[])].filter(Boolean)) assert.match(url,/^https:\/\//);
    assert.ok(fs.existsSync(item.imagem),item.imagem);
    if(item.situacao==='inscricoes') {
      assert.ok(Date.parse(item.fim)>Date.parse(item.inicio));
      assert.ok(Date.parse(item.fim)>=Date.parse(dados.revisadoEm+'T00:00:00-03:00'),item.id+': o prazo já tinha vencido na revisão');
      if(item.pagina) assert.ok(fs.readFileSync('artigos/'+item.pagina,'utf8').includes(item.fim.slice(0,10).split('-').reverse().join('/')),item.id+': a página não traz o prazo dos destaques');
    }
  }
  const html=fs.readFileSync('concursos.html','utf8');
  assert.equal((html.match(/data-concurso="/g)||[]).length,dados.itens.length);
  for(const tipo of new Set(dados.itens.map(item=>item.tipo))) assert.ok(html.includes(`<option value="${tipo}">`),'filtro de carreira ausente: '+tipo);
  assert.equal((html.match(/data-diretorio-inst="/g)||[]).length,110);
  assert.ok(!html.includes('concursos-automacao.js'));
});
