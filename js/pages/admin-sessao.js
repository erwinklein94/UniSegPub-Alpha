// Sessão do painel. Quem é administrador é decidido no servidor (tabela hotmart_admins + RLS);
// aqui só se evita abrir a tela para quem não é. Nenhum e-mail fica no código público.
export const SUPABASE_URL = 'https://luggjibketdxztvsgzgo.supabase.co';
export const CHAVE = 'sb_publishable_onaOo8uMyySc3KWf6D6Jfg_OMT6wqcX';
const SESSAO_KEY = 'usp_admin_sessao_luggjibketdxztvsgzgo';
const LIMITE = 30000;
// Espera (ms) antes de repetir um pedido recusado logo depois do login.
export const ESPERAS = [600, 1200, 2200, 4000, 6000];
let semArmazenamento = null; // só quando o navegador não deixa guardar a sessão

export function sessaoSalva() {
  let s = semArmazenamento;
  try { s = JSON.parse(sessionStorage.getItem(SESSAO_KEY)) || s; } catch { /* Vale a da memória. */ }
  return s?.token && s.admin === true && Date.now() < s.expira - 30000 ? s : null;
}

function guardarSessao(s) {
  semArmazenamento = null;
  try { sessionStorage.setItem(SESSAO_KEY, JSON.stringify(s)); } catch { semArmazenamento = s; }
}

export function encerrarSessao() {
  semArmazenamento = null;
  try { sessionStorage.removeItem(SESSAO_KEY); } catch { /* Nada foi guardado. */ }
}

/* Depois de um tempo parado, o relógio do servidor de dados pode atrasar: ele acha que o login recém-feito
   "é do futuro" e responde 401 (PGRST303). Passa em segundos, então o pedido é repetido.
   Só o login vencido volta como 401 para a tela pedir a entrada de novo. */
export async function pedir(url, opcoes = {}, aoEsperar = () => {}) {
  for (let i = 0; ; i++) {
    const resposta = await fetch(url, { ...opcoes, cache: 'no-store' });
    if (resposta.status !== 401) return resposta;
    const { code = 401, message = '' } = await resposta.clone().json().catch(() => ({}));
    if (/expired/i.test(message)) return resposta;
    if (i >= ESPERAS.length) throw new Error(`Seu login está certo, mas o servidor ainda não liberou o acesso (código ${code}). Espere um minuto e tente de novo.`);
    aoEsperar();
    await new Promise(ok => setTimeout(ok, ESPERAS[i]));
  }
}

/* Um passo do login: sempre termina, com a resposta ou com um motivo que a pessoa entende. */
async function passo(tarefa) {
  const controle = new AbortController(), relogio = setTimeout(() => controle.abort(), LIMITE);
  try {
    const r = await tarefa(controle.signal);
    return { ok: r.ok, status: r.status, dados: await r.json().catch(() => null) };
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('O servidor demorou demais para responder. Espere um minuto e tente de novo.');
    if (e instanceof TypeError) throw new Error('Não foi possível falar com o servidor. Confira sua internet e tente de novo.');
    throw e;
  } finally { clearTimeout(relogio); }
}

export async function entrar(email, senha, avisar = () => {}) {
  const login = await passo(signal => fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password: senha }), signal
  }));
  const codigo = login.dados?.error_code || '';
  if (codigo === 'invalid_credentials') throw new Error('E-mail ou senha não conferem. Confira os dois e tente de novo.');
  if (login.status === 429) throw new Error('Foram muitas tentativas seguidas. Espere 5 minutos e tente de novo.');
  if (!login.ok || !login.dados?.access_token) throw new Error(`O servidor de contas não deixou entrar (código ${login.status}${codigo && ' ' + codigo}). Espere um minuto e tente de novo.`);

  // A RLS devolve apenas a própria linha: lista vazia significa que a conta não é administradora.
  const { access_token: token, expires_in: duracao } = login.dados;
  const consulta = await passo(signal => pedir(SUPABASE_URL + '/rest/v1/hotmart_admins?select=user_id', {
    headers: { apikey: CHAVE, Authorization: 'Bearer ' + token, Accept: 'application/json' }, signal
  }, () => avisar('Senha aceita, liberando o painel…')));
  if (!consulta.ok || !Array.isArray(consulta.dados)) throw new Error(`Sua senha foi aceita, mas o servidor não confirmou sua permissão (código ${consulta.dados?.code || consulta.status}). Espere um minuto e tente de novo.`);
  if (!consulta.dados.length) throw new Error('Sua senha foi aceita, mas esta conta não é de administrador do site.');

  guardarSessao({ token, expira: Date.now() + (duracao || 3600) * 1000, admin: true });
}

/* Formulário de entrada, igual nas telas que o têm. */
export function ligarFormulario(aoEntrar) {
  const $ = id => document.getElementById(id), botao = $('login-botao'), rotulo = botao.innerHTML;
  $('form-login').addEventListener('submit', async evento => {
    evento.preventDefault();
    $('login-erro').textContent = '';
    botao.disabled = true;
    botao.textContent = 'Entrando…';
    try {
      await entrar($('login-email').value, $('login-senha').value, texto => { botao.textContent = texto; });
      $('login-senha').value = '';
      aoEntrar();
    } catch (e) {
      $('login-erro').textContent = e.message;
    } finally { botao.disabled = false; botao.innerHTML = rotulo; }
  });
}
