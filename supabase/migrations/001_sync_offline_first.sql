-- supabase/migrations/004_sync_offline_first.sql
--
-- Sincronização offline-first do Controle AEE.
--
-- Cada tabela é um armazenamento simples de "linhas" (id + payload em JSONB),
-- espelhando exatamente os registros que o app já mantém no localStorage
-- (ver src/lib/storage.ts e src/lib/sync.ts).
--
-- O acesso direto às tabelas é bloqueado (RLS habilitada, sem nenhuma
-- política). A única porta de entrada são as funções security definer
-- sync_pull/sync_aplicar abaixo, que exigem o código de acesso da Rafaela
-- antes de ler ou escrever qualquer dado.
--
-- IMPORTANTE: este arquivo é a fonte de verdade do schema. Se o projeto
-- Supabase precisar ser recriado no futuro, basta rodar esta migração de
-- novo no Editor SQL (ou via `apply_migration`) para restaurar tudo.

create table if not exists public.criancas (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.sessoes (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.evolucoes (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.reunioes (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.preferencias (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

alter table public.criancas enable row level security;
alter table public.sessoes enable row level security;
alter table public.evolucoes enable row level security;
alter table public.reunioes enable row level security;
alter table public.preferencias enable row level security;

revoke all on public.criancas, public.sessoes, public.evolucoes, public.reunioes, public.preferencias
  from anon, authenticated;

-- ── sync_pull: devolve o estado completo da nuvem ──────────────────────────
create or replace function public.sync_pull(codigo text)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if codigo is distinct from '(codigo-removido)' then
    raise exception 'codigo de acesso invalido';
  end if;

  return json_build_object(
    'criancas', coalesce((select json_agg(dados order by id) from public.criancas), '[]'::json),
    'sessoes', coalesce((select json_agg(dados order by id) from public.sessoes), '[]'::json),
    'evolucoes', coalesce((select json_agg(dados order by id) from public.evolucoes), '[]'::json),
    'reunioes', coalesce((select json_agg(dados order by id) from public.reunioes), '[]'::json),
    'preferencias', (select dados from public.preferencias where id = 'rafaela')
  );
end;
$$;

-- ── sync_aplicar: aplica um lote de upserts/deletes vindos de um aparelho ──
create or replace function public.sync_aplicar(codigo text, ops jsonb)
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
  if codigo is distinct from '(codigo-removido)' then
    raise exception 'codigo de acesso invalido';
  end if;

  for op in select * from jsonb_array_elements(ops)
  loop
    op_tipo := op->>'tipo';
    tabela := op->>'tabela';
    op_id := op->>'id';

    if tabela not in ('criancas', 'sessoes', 'evolucoes', 'reunioes', 'preferencias') then
      continue;
    end if;

    if op_tipo = 'delete' then
      execute format('delete from public.%I where id = $1', tabela) using op_id;
    elsif op_tipo = 'upsert' then
      execute format(
        'insert into public.%I (id, dados, atualizado_em) values ($1, $2, now())
         on conflict (id) do update set dados = excluded.dados, atualizado_em = now()',
        tabela
      ) using op_id, op->'dados';
    end if;
  end loop;
end;
$$;

grant execute on function public.sync_pull(text) to anon, authenticated;
grant execute on function public.sync_aplicar(text, jsonb) to anon, authenticated;
