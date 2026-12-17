-- supabase/migrations/002_auth_real.sql
--
-- SEGURANÇA: troca o "código de acesso" fixo (que ficava visível no código
-- público do site e no repositório) por LOGIN REAL (Supabase Auth).
--
-- Camadas de proteção:
--  1. Só usuários autenticados executam as funções (anon perde o acesso).
--  2. Mesmo autenticado, só e-mails cadastrados na tabela `acesso` passam
--     (defesa extra caso o cadastro público de contas esteja aberto).
--  3. Limites de tamanho/quantidade por requisição (evita abuso).
--  4. As tabelas continuam com RLS ligada e sem nenhuma política: o único
--     caminho de leitura/escrita são as duas funções abaixo.
--
-- ORDEM PARA APLICAR (veja o README → "Segurança"):
--  a) Authentication → Users → "Add user" (e-mail interno rafaela@controle-aee.app + senha)
--     e Authentication → Sign In / Providers → desligar "Allow new users to sign up".
--  b) Rodar este arquivo no SQL Editor.
--  c) Cadastrar o e-mail autorizado:
--       insert into public.acesso (email) values ('email-da-rafaela@exemplo.com');
--  d) Publicar o novo site (que já traz a tela de login).

-- ── Nova tabela: observações por período (semana / intervalo) ───────────────
create table if not exists public.observacoes (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);
alter table public.observacoes enable row level security;
revoke all on public.observacoes from anon, authenticated;

-- ── Função auxiliar do Supabase exposta por padrão: ninguém precisa chamá-la ──
do $$ begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- ── Lista de e-mails autorizados ────────────────────────────────────────────
create table if not exists public.acesso (
  email text primary key check (email = lower(email))
);
alter table public.acesso enable row level security;
revoke all on public.acesso from anon, authenticated;

-- ── Verificação central: "quem está chamando pode ver os dados?" ────────────
create or replace function public.usuaria_autorizada()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.acesso
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.usuaria_autorizada() from public, anon;
grant execute on function public.usuaria_autorizada() to authenticated;

-- ── Remove as versões antigas (que aceitavam o código fixo) ────────────────
drop function if exists public.sync_pull(text);
drop function if exists public.sync_aplicar(text, jsonb);

-- ── sync_pull: devolve o estado completo da nuvem ──────────────────────────
create or replace function public.sync_pull()
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.usuaria_autorizada() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  return json_build_object(
    'criancas', coalesce((select json_agg(dados order by id) from public.criancas), '[]'::json),
    'sessoes', coalesce((select json_agg(dados order by id) from public.sessoes), '[]'::json),
    'evolucoes', coalesce((select json_agg(dados order by id) from public.evolucoes), '[]'::json),
    'reunioes', coalesce((select json_agg(dados order by id) from public.reunioes), '[]'::json),
    'observacoes', coalesce((select json_agg(dados order by id) from public.observacoes), '[]'::json),
    'preferencias', (select dados from public.preferencias where id = 'rafaela')
  );
end;
$$;

-- ── sync_aplicar: aplica um lote de upserts/deletes vindos de um aparelho ──
create or replace function public.sync_aplicar(ops jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  op jsonb;
  tabela text;
  op_id text;
  op_tipo text;
begin
  if not public.usuaria_autorizada() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  if jsonb_typeof(ops) is distinct from 'array' then
    raise exception 'formato invalido';
  end if;
  if jsonb_array_length(ops) > 2000 then
    raise exception 'lote grande demais';
  end if;
  if pg_column_size(ops) > 5000000 then
    raise exception 'payload grande demais';
  end if;

  for op in select * from jsonb_array_elements(ops)
  loop
    op_tipo := op->>'tipo';
    tabela := op->>'tabela';
    op_id := op->>'id';

    if tabela not in ('criancas', 'sessoes', 'evolucoes', 'reunioes', 'observacoes', 'preferencias') then
      continue;
    end if;
    if op_id is null or length(op_id) > 100 then
      continue;
    end if;

    if op_tipo = 'delete' then
      execute format('delete from public.%I where id = $1', tabela) using op_id;
    elsif op_tipo = 'upsert' and jsonb_typeof(op->'dados') = 'object' then
      execute format(
        'insert into public.%I (id, dados, atualizado_em) values ($1, $2, now())
         on conflict (id) do update set dados = excluded.dados, atualizado_em = now()',
        tabela
      ) using op_id, op->'dados';
    end if;
  end loop;
end;
$$;

revoke all on function public.sync_pull() from public, anon;
revoke all on function public.sync_aplicar(jsonb) from public, anon;
grant execute on function public.sync_pull() to authenticated;
grant execute on function public.sync_aplicar(jsonb) to authenticated;
