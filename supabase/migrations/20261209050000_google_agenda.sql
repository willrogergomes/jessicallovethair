-- Integração com o Google Agenda da Jessica.
-- Os tokens do Google ficam só no servidor: nenhuma política nem GRANT para anon/authenticated.
-- Quem lê e grava estas tabelas é a função google-agenda, com a chave service_role.

create table if not exists public.google_conexoes (
  owner_id       uuid primary key references auth.users (id) on delete cascade,
  email          text,
  refresh_token  text not null,
  agenda_id      text not null default 'primary',
  conectado_em   timestamptz not null default now()
);

-- Estados temporários do login do Google (proteção contra CSRF)
create table if not exists public.google_oauth_estados (
  estado     text primary key,
  owner_id   uuid not null references auth.users (id) on delete cascade,
  retorno    text not null,
  criado_em  timestamptz not null default now()
);

alter table public.google_conexoes enable row level security;
alter table public.google_oauth_estados enable row level security;
revoke all on public.google_conexoes, public.google_oauth_estados from anon, authenticated;
grant select, insert, update, delete on public.google_conexoes, public.google_oauth_estados to service_role;

-- Evento correspondente no Google Agenda
alter table public.atendimentos add column if not exists google_event_id text;
grant select, update on public.atendimentos to service_role;
