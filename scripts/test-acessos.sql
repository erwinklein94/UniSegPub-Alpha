-- Executar com psql -v ON_ERROR_STOP=1 em um banco com as migrations aplicadas. Tudo é revertido no fim.
begin;
delete from public.acessos;
set local role anon;
insert into public.acessos (pagina, sessao, referencia) values ('index.html', 'visitante', null);
do $$ begin
  begin insert into public.acessos (pagina, criado_em) values ('index.html', '2020-01-01');
    raise exception 'Visitante escolheu a data do acesso'; exception when insufficient_privilege then null; end;
  begin insert into public.acessos (id, pagina) values (999999999, 'index.html');
    raise exception 'Visitante escolheu o id do acesso'; exception when insufficient_privilege then null; end;
  begin perform * from public.acessos;
    raise exception 'Visitante leu os acessos'; exception when insufficient_privilege then null; end;
  begin insert into public.acessos (pagina) values ('');
    raise exception 'Página vazia foi aceita'; exception when insufficient_privilege then null; end;
end $$;
insert into public.acessos (pagina, sessao) select 'index.html', 'repetida' from generate_series(1, 200);
insert into public.acessos (pagina, sessao) select 'index.html', 'robo-' || n from generate_series(1, 2000) n;
reset role;
do $$ begin
  if (select count(*) from public.acessos where sessao = 'visitante') <> 1 then raise exception 'Acesso normal não foi gravado'; end if;
  if (select count(*) from public.acessos where sessao = 'repetida') <> 30 then raise exception 'Limite por sessão falhou'; end if;
  if (select count(*) from public.acessos) <> 600 then raise exception 'Limite geral falhou: %', (select count(*) from public.acessos); end if;
  insert into public.acessos (pagina, criado_em) values ('importado.html', '2026-01-01');
  if not found then raise exception 'Importação pelo servidor foi bloqueada'; end if;
end $$;
rollback;
select 'OK: colunas restritas, limites por sessão e geral, leitura negada; tudo revertido' as teste;
