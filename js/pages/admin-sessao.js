// Sessão do painel. Quem é administrador é decidido no servidor (tabela hotmart_admins + RLS);
// aqui só se evita abrir a tela para quem não é. Nenhum e-mail fica no código público.
export const SUPABASE_URL = 'https://luggjibketdxztvsgzgo.supabase.co';
export const CHAVE = 'sb_publishable_onaOo8uMyySc3KWf6D6Jfg_OMT6wqcX';
const SESSAO_KEY = 'usp_admin_sessao_luggjibketdxztvsgzgo';

export function sessaoSalva() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSAO_KEY));
    return s?.token && s.admin === true && Date.now() < s.expira - 30000 ? s : null;
  } catch { return null; }
}

export function encerrarSessao() { sessionStorage.removeItem(SESSAO_KEY); }

export async function entrar(email, senha) {
  const login = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password: senha })
  });
  const dados = await login.json();
  if (!login.ok) throw new Error('Não foi possível entrar. Verifique seu e-mail e sua senha.');

  // A RLS devolve apenas a própria linha: lista vazia significa que a conta não é administradora.
  const consulta = await fetch(SUPABASE_URL + '/rest/v1/hotmart_admins?select=user_id', {
    headers: { apikey: CHAVE, Authorization: 'Bearer ' + dados.access_token, Accept: 'application/json' }, cache: 'no-store'
  });
  if (!consulta.ok) throw new Error('Não foi possível confirmar sua permissão. Tente novamente.');
  const administradores = await consulta.json();
  if (!Array.isArray(administradores) || !administradores.length) throw new Error('Acesso restrito ao administrador.');

  sessionStorage.setItem(SESSAO_KEY, JSON.stringify({
    token: dados.access_token, expira: Date.now() + (dados.expires_in || 3600) * 1000, admin: true
  }));
}
