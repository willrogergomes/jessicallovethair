-- Contrato da noiva: dados novos da cliente e o histórico de contratos gerados.
alter table public.pessoas
  add column if not exists nacionalidade  text,
  add column if not exists estado_civil   text,
  add column if not exists profissao      text;

-- Cada contrato gerado guarda a "foto" dos dados usados, para baixar de novo igualzinho.
create table if not exists public.contratos (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pessoa_id      uuid references public.pessoas (id) on delete cascade,
  lancamento_id  uuid references public.lancamentos (id) on delete set null,
  titulo         text not null,
  dados          jsonb not null,
  created_at     timestamptz not null default now()
);
create index if not exists contratos_pessoa_idx on public.contratos (owner_id, pessoa_id, created_at desc);

alter table public.contratos enable row level security;
drop policy if exists contratos_dono on public.contratos;
create policy contratos_dono on public.contratos
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Projetos novos do Supabase não expõem tabelas automaticamente
grant select, insert, update, delete on public.contratos to authenticated;
revoke all on public.contratos from anon;
