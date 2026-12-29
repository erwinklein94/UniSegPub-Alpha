import test, { beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { ESPERAS, encerrarSessao, entrar, pedir, sessaoSalva } from '../js/pages/admin-sessao.js';

ESPERAS.fill(0); // Nos testes a espera entre as tentativas não precisa ser de verdade.
const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status });
const CONTA = { access_token: 'ficticio', expires_in: 3600 };
const FUTURO = { code: 'PGRST303', details: null, hint: null, message: 'JWT issued at future' };
let guardado, pedidos;
/* Cada lista é a sequência de respostas de um endereço; a última se repete. */
function servidor({ contas = [() => json(CONTA)], admins = [() => json([{ user_id: 'x' }])] } = {}) {
  pedidos = { contas: 0, admins: 0 };
  globalThis.fetch = async (url, opcoes) => {
    const qual = url.includes('/auth/v1/token') ? 'contas' : 'admins', lista = qual === 'contas' ? contas : admins;
    return lista[Math.min(pedidos[qual]++, lista.length - 1)](opcoes);
  };
}
beforeEach(() => {
  guardado = new Map();
  globalThis.sessionStorage = { getItem: k => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v), removeItem: k => guardado.delete(k) };
  encerrarSessao();
});

test('servidor que recusa por alguns segundos o login recém-feito não impede de entrar', async () => {
  const recusa = () => json(FUTURO, 401), avisos = [];
  servidor({ admins: [recusa, recusa, recusa, () => json([{ user_id: 'x' }])] });
  await entrar(' pessoa@example.com ', 'senha', texto => avisos.push(texto));
  assert.equal(sessaoSalva().token, 'ficticio');
  assert.deepEqual(pedidos, { contas: 1, admins: 4 }, 'a senha vai uma vez só; o que se repete é a consulta');
  assert.match(avisos[0], /Senha aceita/);
});

test('recusa que não passa termina com um motivo e sem sessão', async () => {
  servidor({ admins: [() => json(FUTURO, 401)] });
  await assert.rejects(entrar('a@example.com', 'x'), /ainda não liberou o acesso \(código PGRST303\)/);
  assert.equal(pedidos.admins, ESPERAS.length + 1);
  assert.equal(sessaoSalva(), null);
});

test('login vencido volta na hora para a tela pedir a entrada', async () => {
  servidor({ admins: [() => json({ code: 'PGRST303', message: 'JWT expired' }, 401)] });
  assert.equal((await pedir('https://servidor/rest/v1/acessos')).status, 401);
  assert.equal(pedidos.admins, 1);
});

test('cada falha diz o que aconteceu, sem culpar a senha à toa', async () => {
  const casos = [
    [{ contas: [() => json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)] }, /E-mail ou senha não conferem/],
    [{ contas: [() => json({ code: 429, error_code: 'over_request_rate_limit' }, 429)] }, /muitas tentativas/],
    [{ contas: [() => new Response('<html>erro</html>', { status: 502 })] }, /código 502\)/],
    [{ contas: [() => json({ code: 400, error_code: 'user_banned' }, 400)] }, /código 400 user_banned/],
    [{ contas: [() => { throw new TypeError('Failed to fetch'); }] }, /Confira sua internet/],
    [{ admins: [() => json({ code: '57014' }, 500)] }, /senha foi aceita.*código 57014/],
    [{ admins: [() => json([])] }, /senha foi aceita.*não é de administrador/]
  ];
  for (const [respostas, motivo] of casos) { servidor(respostas); await assert.rejects(entrar('a@example.com', 'x'), motivo); assert.equal(sessaoSalva(), null); }
});

test('servidor que não responde não deixa o botão preso', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    servidor({ contas: [({ signal }) => new Promise((_, erro) => signal.addEventListener('abort', () => erro(signal.reason)))] });
    const tentativa = assert.rejects(entrar('a@example.com', 'x'), /demorou demais/);
    mock.timers.tick(30000);
    await tentativa;
  } finally { mock.timers.reset(); }
});

test('navegador que não guarda a sessão ainda deixa entrar, e sair encerra', async () => {
  const bloqueio = () => { throw new Error('SecurityError'); };
  globalThis.sessionStorage = { getItem: bloqueio, setItem: bloqueio, removeItem: bloqueio };
  servidor();
  await entrar('a@example.com', 'x');
  assert.equal(sessaoSalva().token, 'ficticio');
  encerrarSessao();
  assert.equal(sessaoSalva(), null);
});
