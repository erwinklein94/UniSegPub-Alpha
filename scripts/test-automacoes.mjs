// Executa os robôs de pesquisa em uma pasta temporária, com a rede simulada (nenhuma chamada paga).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const RAIZ = path.resolve(import.meta.dirname, '..');
const lerJson = arquivo => JSON.parse(fs.readFileSync(arquivo, 'utf8'));
const gravarJson = (arquivo, dados) => {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  fs.writeFileSync(arquivo, JSON.stringify(dados));
};

function preparar(t, simulacao) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'robos-'));
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
  fs.writeFileSync(path.join(pasta, 'rede.mjs'), `import fs from 'node:fs';
const registrar = tipo => fs.appendFileSync('chamadas.txt', tipo + '\\n');
const openai = dados => { registrar('openai'); return new Response(JSON.stringify({ output_text: JSON.stringify(dados) })); };
${simulacao}`);
  return {
    pasta,
    rodar(script, env = {}) {
      return spawnSync(process.execPath, ['--import', pathToFileURL(path.join(pasta, 'rede.mjs')).href, path.join(RAIZ, 'scripts', script)],
        { cwd: pasta, encoding: 'utf8', env: { ...process.env, OPENAI_API_KEY: 'teste', DELAY_ENTRE_INSTITUICOES_MS: '1', ...env } });
    },
    chamadasOpenAI() {
      const registro = path.join(pasta, 'chamadas.txt');
      return fs.existsSync(registro) ? fs.readFileSync(registro, 'utf8').split('\n').filter(l => l === 'openai').length : 0;
    }
  };
}

const LINHAS = [1, 2, 3, 4, 5, 6].map(i => ({ cargo: `Soldado ${i}`, badge: 'X', remuneracao: 5000 + i, beneficios: 0, total: 5000 + i,
  classe: 'Praça', criterio: 'Subsídio bruto mensal', benefDesc: 'Auxílios não somados', fonteNome: 'Lei', fonteUrl: 'https://x.gov.br', valorPendente: false }));

function prepararRemuneracao(t, simulacao) {
  const robo = preparar(t, simulacao);
  const ids = ['pma', 'pmb', 'pmc', 'pmd'];
  gravarJson(path.join(robo.pasta, 'config/remuneracao-instituicoes.json'),
    ids.map(id => ({ id, nome: id, sigla: id.toUpperCase(), uf: 'XX', arquivo_saida: `data/remuneracao/${id}.json` })));
  for (const id of ids) gravarJson(path.join(robo.pasta, `data/remuneracao/${id}.json`),
    { linhas: LINHAS, fontes: [{ url: 'https://x.gov.br' }], revisao_dados: { situacao: 'conferida' } });
  return { ...robo, candidatas: () => fs.existsSync(path.join(robo.pasta, 'data/remuneracao/candidatas')) ? fs.readdirSync(path.join(robo.pasta, 'data/remuneracao/candidatas')).sort() : [] };
}
const RESPOSTA_REMUNERACAO = `const dados = ${JSON.stringify({ linhas: LINHAS, fontes: [{ titulo: 'Lei', url: 'https://x.gov.br', tipo: 'lei', data_consulta: '2026-01-01' }], alertas: [] })};`;

test('remuneração: cada execução pesquisa instituições diferentes', t => {
  const robo = prepararRemuneracao(t, `${RESPOSTA_REMUNERACAO} globalThis.fetch = async () => openai(dados);`);
  const env = { GRUPO_ATUALIZACAO: 'fortes', QUANTIDADE: '2' };
  assert.equal(robo.rodar('atualizar-remuneracao.mjs', env).status, 0);
  assert.deepEqual(robo.candidatas(), ['pma.json', 'pmb.json']);
  assert.equal(robo.rodar('atualizar-remuneracao.mjs', env).status, 0);
  assert.deepEqual(robo.candidatas(), ['pma.json', 'pmb.json', 'pmc.json', 'pmd.json']);
});

test('remuneração: falha em uma instituição não descarta nem impede as outras', t => {
  const robo = prepararRemuneracao(t, `${RESPOSTA_REMUNERACAO} let n = 0;
    globalThis.fetch = async () => ++n === 2 ? new Response('erro', { status: 500 }) : openai(dados);`);
  const saida = robo.rodar('atualizar-remuneracao.mjs', { GRUPO_ATUALIZACAO: 'fortes', QUANTIDADE: '3' });
  assert.equal(saida.status, 1, 'a execução precisa ficar vermelha');
  assert.deepEqual(robo.candidatas(), ['pma.json', 'pmc.json']);
  assert.match(saida.stderr, /Com falha: pmb/);
});

test('crédito esgotado interrompe o lote em vez de insistir', t => {
  const robo = prepararRemuneracao(t, `globalThis.fetch = async () => { registrar('openai'); return new Response('{"error":{"code":"insufficient_quota"}}', { status: 429 }); };`);
  assert.equal(robo.rodar('atualizar-remuneracao.mjs', { GRUPO_ATUALIZACAO: 'fortes', QUANTIDADE: '3' }).status, 1);
  assert.equal(robo.chamadasOpenAI(), 1);
});

test('concursos: falha em uma instituição não descarta as outras', t => {
  const robo = preparar(t, `let n = 0; globalThis.fetch = async () => ++n === 1 ? new Response('erro', { status: 500 }) : openai({ salario: 'R$ 5.000,00' });`);
  gravarJson(path.join(robo.pasta, 'config/concursos-instituicoes.json'),
    ['pma', 'pmb'].map(id => ({ id, nome: id, sigla: id, uf: 'XX', arquivo_saida: `data/concursos/${id}.json` })));
  assert.equal(robo.rodar('atualizar-concursos.mjs', { GRUPO_ATUALIZACAO: 'pendentes', QUANTIDADE: '2' }).status, 1);
  assert.equal(fs.existsSync(path.join(robo.pasta, 'data/concursos/pma.json')), false);
  assert.equal(lerJson(path.join(robo.pasta, 'data/concursos/pmb.json')).salario, 'R$ 5.000,00');
});

const PMESP = Object.fromEntries(['instituicao_id', 'instituicao_nome', 'sigla', 'uf', 'tema', 'status', 'titulo', 'resumo', 'edital', 'salario', 'vagas',
  'cotas', 'idade', 'escolaridade', 'materias', 'banca', 'inscritos', 'etapas', 'cfsd', 'estagio', 'validade', 'previsao', 'site', 'ultima_pesquisa',
  'nivel_confianca'].map(campo => [campo, 'não encontrado em fonte oficial']));
Object.assign(PMESP, { instituicao_id: 'pmesp', precisa_revisao_humana: false, fontes: [], alertas: [] });
const PUBLICADO = { ...PMESP, salario: 'R$ 5.055,53', banca: 'VUNESP', vagas: '2.200', ultima_pesquisa: '2020-01-01',
  fontes: [{ titulo: 'PMESP', url: 'https://www.policiamilitar.sp.gov.br/', tipo: 'oficial', data_consulta: '2020-01-01' }] };

test('PMESP: sem resposta das fontes oficiais, não chama a OpenAI nem altera os dados', t => {
  const robo = preparar(t, `globalThis.fetch = async url => { if (String(url).includes('openai')) return openai(${JSON.stringify(PMESP)}); throw new Error('sem rede'); };`);
  const arquivo = path.join(robo.pasta, 'data/concursos/pmesp.json');
  gravarJson(arquivo, PUBLICADO);
  assert.equal(robo.rodar('atualizar-pmesp-concursos.mjs').status, 1);
  assert.equal(robo.chamadasOpenAI(), 0);
  assert.deepEqual(lerJson(arquivo), PUBLICADO);
});

test('PMESP: "não encontrado" não apaga o que já está publicado e dado novo entra', t => {
  const robo = preparar(t, `globalThis.fetch = async url => String(url).includes('openai')
    ? openai(${JSON.stringify({ ...PMESP, vagas: '3.000' })}) : new Response('<p>Concurso</p>', { headers: { 'content-type': 'text/html' } });`);
  const arquivo = path.join(robo.pasta, 'data/concursos/pmesp.json');
  gravarJson(arquivo, PUBLICADO);
  const saida = robo.rodar('atualizar-pmesp-concursos.mjs');
  assert.equal(saida.status, 0, saida.stderr);
  const depois = lerJson(arquivo);
  assert.equal(depois.salario, PUBLICADO.salario);
  assert.equal(depois.banca, PUBLICADO.banca);
  assert.equal(depois.vagas, '3.000');
  assert.deepEqual(depois.fontes, PUBLICADO.fontes);
  assert.equal(depois.precisa_revisao_humana, true);
});

test('PMESP: página fora do ar não conta como mudança', t => {
  const robo = preparar(t, `globalThis.fetch = async url => {
    if (String(url).includes('openai')) return openai(${JSON.stringify(PMESP)});
    if (process.env.FORA && String(url).includes('vunesp')) throw new Error('fora do ar');
    return new Response('<p>Concurso</p>', { headers: { 'content-type': 'text/html' } }); };`);
  gravarJson(path.join(robo.pasta, 'data/concursos/pmesp.json'), { ...PUBLICADO, ultima_pesquisa: new Date().toISOString().slice(0, 10) });
  assert.equal(robo.rodar('atualizar-pmesp-concursos.mjs').status, 0);
  assert.equal(robo.chamadasOpenAI(), 1, 'primeira leitura das fontes');
  gravarJson(path.join(robo.pasta, 'data/concursos/pmesp.json'), { ...PUBLICADO, ultima_pesquisa: new Date().toISOString().slice(0, 10) });
  assert.equal(robo.rodar('atualizar-pmesp-concursos.mjs', { FORA: '1' }).status, 0);
  assert.equal(robo.rodar('atualizar-pmesp-concursos.mjs').status, 0);
  assert.equal(robo.chamadasOpenAI(), 1, 'fontes iguais não geram nova chamada');
});
