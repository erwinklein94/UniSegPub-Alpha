-- Métricas de acesso: o visitante envia só os próprios campos; id e data são sempre do servidor.
revoke insert on public.acessos from anon, authenticated;
grant insert (pagina, sessao, referencia) on public.acessos to anon, authenticated;

-- A chave pública permite gravar direto pela API. Acima destes limites o registro é ignorado
-- em silêncio: o visitante não percebe e o painel não é inflado.
create function public.limitar_acessos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  no_minuto integer;
  da_sessao integer;
begin
  if current_setting('role', true) not in ('anon', 'authenticated') then
    return new; -- importações e manutenção pelo servidor
  end if;

  select count(*), count(*) filter (where sessao is not distinct from new.sessao)
    into no_minuto, da_sessao
  from (
    select a.sessao from public.acessos a
    where a.criado_em > now() - interval '1 minute'
    limit 600
  ) recentes;

  if no_minuto >= 600 or da_sessao >= 30 then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function public.limitar_acessos() from public, anon, authenticated;

create trigger limitar_acessos
before insert on public.acessos
for each row execute function public.limitar_acessos();
