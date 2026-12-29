import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { vitrine } from './lib/catalogo.mjs';

const CARREGADOR = fs.readFileSync('js/services/dados-portal.js', 'utf8');
const PRODUTOS = 'UNISEGPUB_PRODUTOS';

/** Navegador mínimo: `banco` é a tabela datasets; `armazenamento` sobrevive entre visitas. */
function navegador(banco, chaves) {
  const armazenamento = new Map();
  const estado = { fora: false };
  const visitar = async links => {
    const consultas = [];
    const eventos = [];
    const window = links ? { UNISEGPUB_LINKS_PRODUTOS: links } : {};
    vm.runInContext(CARREGADOR, vm.createContext({
      window,
      document: { currentScript: { getAttribute: () => chaves || null }, dispatchEvent: evento => eventos.push(evento.type) },
      CustomEvent: class { constructor(type) { this.type = type; } },
      localStorage: {
        getItem: chave => armazenamento.get(chave) ?? null,
        setItem: (chave, valor) => armazenamento.set(chave, valor),
        removeItem: chave => armazenamento.delete(chave)
      },
      console: { warn() {} },
      fetch: async endereco => {
        if (estado.fora) throw new Error('sem rede');
        const filtros = new URL(endereco).searchParams;
        const pedidas = /^in\.\((.*)\)$/.exec(filtros.get('chave') || '')?.[1].split(',');
        const linhas = Object.entries(banco).filter(([chave]) => !pedidas || pedidas.includes(chave));
        consultas.push({ colunas: filtros.get('select'), chaves: linhas.map(([chave]) => chave) });
        return { ok: true, json: async () => structuredClone(linhas.map(([chave, linha]) => ({ chave, ...linha }))) };
      }
    }));
    await window.DADOS_PORTAL_PROMESSA;
    return { window, consultas, eventos };
  };
  return { visitar, estado };
}
const banco = () => ({
  [PRODUTOS]: { conteudo: { cursos: ['a'] }, updated_at: '1' },
  CONCURSOS: { conteudo: { pf: {} }, updated_at: '1' }
});

test('página que declara data-chaves baixa só esses datasets; as demais baixam todos', async () => {
  const restrita = await navegador(banco(), PRODUTOS).visitar();
  assert.deepEqual(restrita.consultas.map(c => c.chaves), [[PRODUTOS]]);
  assert.equal(restrita.window.CONCURSOS, undefined);
  const completa = await navegador(banco()).visitar();
  assert.deepEqual(completa.consultas[0].chaves, [PRODUTOS, 'CONCURSOS']);
});

test('o site recebe o catálogo sem produto repetido, na primeira visita e com o cache', async () => {
  const p = codigo => ({ titulo: 'Curso de exemplo', href: 'https://go.hotmart.com/' + codigo });
  const { visitar } = navegador({ [PRODUTOS]: { conteudo: { cursosGerais: [p('A1A'), p('B2B')] }, updated_at: '1' } }), { links } = vitrine();
  for (const vez of ['primeira visita', 'com cache']) {
    const { window } = await visitar(links);
    assert.equal(window[PRODUTOS].cursosGerais.filter(x => x.titulo === 'Curso de exemplo').length, 1, vez);
  }
});

test('segunda visita só confere versões; mudança no painel baixa apenas o que mudou', async () => {
  const dados = banco();
  const { visitar } = navegador(dados);
  await visitar();
  const segunda = await visitar();
  assert.deepEqual(segunda.consultas.map(c => c.colunas), ['chave,updated_at']);
  assert.deepEqual(segunda.eventos, ['dados-portal:pronto']);

  dados[PRODUTOS] = { conteudo: { cursos: ['b'] }, updated_at: '2' };
  const terceira = await visitar();
  assert.deepEqual(terceira.consultas[1].chaves, [PRODUTOS]);
  assert.equal(terceira.window[PRODUTOS].cursos[0], 'b');
  assert.ok(terceira.window.CONCURSOS.pf);
});

test('Supabase fora do ar: usa o cache; sem cache, avisa sem derrubar a página', async () => {
  const comCache = navegador(banco());
  await comCache.visitar();
  comCache.estado.fora = true;
  assert.equal((await comCache.visitar()).window[PRODUTOS].cursos[0], 'a');

  const semCache = navegador(banco());
  semCache.estado.fora = true;
  const visita = await semCache.visitar();
  assert.deepEqual(visita.eventos, ['dados-portal:erro']);
  assert.equal(visita.window.DADOS_PORTAL_PRONTO, undefined);
});

test('primeira visita: o cabeçalho espera os dados e o atalho Esc é registrado mesmo assim', () => {
  const iniciar = window => {
    const ouvintes = {};
    let cabecalho = 0;
    vm.runInContext(fs.readFileSync('js/pages/contato-init.js', 'utf8'), vm.createContext({
      window,
      document: { addEventListener: (nome, fn) => { ouvintes[nome] = fn; }, getElementById: () => null },
      initTheme() {}, aplicarEstruturaEstadosFaltantesNoHtml() {}, aplicarHeaderInicialPortal() { cabecalho += 1; }
    }));
    ouvintes.DOMContentLoaded();
    assert.equal(typeof ouvintes.keydown, 'function');
    return { ouvintes, cabecalho: () => cabecalho };
  };
  const primeira = iniciar({ DADOS_PORTAL_PROMESSA: Promise.resolve() });
  assert.equal(primeira.cabecalho(), 0);
  primeira.ouvintes['portal:legado-pronto']();
  assert.equal(primeira.cabecalho(), 1);
  assert.equal(iniciar({ DADOS_PORTAL_PROMESSA: Promise.resolve(), DADOS_PORTAL_PRONTO: true }).cabecalho(), 1);
});

test('resumo do cabeçalho não quebra quando os datasets ainda não chegaram', () => {
  const window = {};
  const document = { addEventListener() {}, dispatchEvent() {}, querySelector: () => null, getElementById: () => null };
  const contexto = vm.createContext({ window, document, console, URL, CustomEvent: class {}, localStorage: { getItem: () => null } });
  for (const arquivo of ['js/data/portal-config.js', 'js/data/bases-conteudo.js', 'js/ui/navegacao-ui.js', 'js/services/remuneracao.js', 'js/data/header-brasoes-config.js', 'js/ui/header-estados.js']) {
    vm.runInContext(fs.readFileSync(arquivo, 'utf8'), contexto, { filename: arquivo });
  }
  assert.doesNotThrow(() => vm.runInContext('calcularResumoPortalHeader(); getBasesPercentualAtualizacaoPortal();', contexto));
});
