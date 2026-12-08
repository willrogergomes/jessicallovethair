-- Etapa 3: cronogramas do dia (exportados em PDF) e configurações do carro.

create table if not exists public.cronogramas (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pessoa_id       uuid references public.pessoas (id) on delete set null,
  atendimento_id  uuid references public.atendimentos (id) on delete set null,
  titulo          text not null check (length(trim(titulo)) > 0),
  data            date,
  local           text,
  observacoes     text,
  -- Lista de horários: [{ "hora": "07:00", "descricao": "Chegada da equipe", "detalhe": "..." }]
  itens           jsonb not null default '[]'::jsonb check (jsonb_typeof(itens) = 'array'),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists cronogramas_owner_data_idx on public.cronogramas (owner_id, data desc);

-- Uma linha por usuária com os dados do carro para o cálculo de deslocamento
create table if not exists public.configuracoes (
  owner_id            uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  consumo_km_l        numeric(5,2) check (consumo_km_l is null or consumo_km_l > 0),
  preco_combustivel   numeric(6,3) check (preco_combustivel is null or preco_combustivel > 0),
  endereco_saida      text,
  updated_at          timestamptz not null default now()
);

drop trigger if exists cronogramas_updated_at on public.cronogramas;
create trigger cronogramas_updated_at before update on public.cronogramas
  for each row execute function public.set_updated_at();
drop trigger if exists configuracoes_updated_at on public.configuracoes;
create trigger configuracoes_updated_at before update on public.configuracoes
  for each row execute function public.set_updated_at();

do $$
declare t text;
begin
  foreach t in array array['cronogramas', 'configuracoes'] loop
    execute format('alter table public.%s enable row level security', t);
    execute format('drop policy if exists "%1$s_dona" on public.%1$s', t);
    execute format('create policy "%1$s_dona" on public.%1$s for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;
