-- Cadastro único de pessoas: alunas dos cursos e clientes de atendimentos
-- (noivas, madrinhas, debutantes, formandas).
-- Rode este arquivo no SQL Editor do Supabase.

create table if not exists public.pessoas (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo             text not null check (tipo in ('aluna', 'noiva', 'madrinha', 'debutante', 'formanda', 'outro')),
  nome             text not null check (length(trim(nome)) > 0),
  telefone         text,
  email            text,
  instagram        text,
  data_nascimento  date,
  cpf              text,
  rg               text,
  cep              text,
  logradouro       text,
  numero           text,
  complemento      text,
  bairro           text,
  cidade           text,
  uf               text,
  observacoes      text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists pessoas_owner_nome_idx on public.pessoas (owner_id, nome);
create unique index if not exists pessoas_owner_cpf_idx on public.pessoas (owner_id, cpf) where cpf is not null and cpf <> '';

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists pessoas_updated_at on public.pessoas;
create trigger pessoas_updated_at before update on public.pessoas
  for each row execute function public.set_updated_at();

-- Segurança: cada usuária só enxerga e altera os próprios cadastros.
alter table public.pessoas enable row level security;

drop policy if exists "pessoas_dona" on public.pessoas;
create policy "pessoas_dona" on public.pessoas
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
