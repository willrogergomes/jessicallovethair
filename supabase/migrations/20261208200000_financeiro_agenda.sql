-- Etapa 2: cursos, agenda (atendimentos), lançamentos financeiros e parcelas.

-- Cursos oferecidos pela Jessica
create table if not exists public.cursos (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome            text not null check (length(trim(nome)) > 0),
  descricao       text,
  carga_horaria   numeric(6,1),
  valor           numeric(10,2) not null default 0 check (valor >= 0),
  custo_material  numeric(10,2) not null default 0 check (custo_material >= 0),
  vagas           integer check (vagas is null or vagas > 0),
  ativo           boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Agenda: atendimentos e aulas marcados pela própria Jessica
create table if not exists public.atendimentos (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pessoa_id     uuid references public.pessoas (id) on delete set null,
  curso_id      uuid references public.cursos (id) on delete set null,
  titulo        text not null check (length(trim(titulo)) > 0),
  categoria     text not null default 'penteado' check (categoria in ('penteado', 'teste', 'curso', 'outro')),
  data          date not null,
  hora_inicio   time,
  hora_fim      time,
  local         text,
  status        text not null default 'agendado' check (status in ('agendado', 'concluido', 'cancelado')),
  observacoes   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists atendimentos_owner_data_idx on public.atendimentos (owner_id, data);

-- Lançamento financeiro: o valor acertado com uma cliente ou aluna
create table if not exists public.lancamentos (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pessoa_id       uuid references public.pessoas (id) on delete set null,
  curso_id        uuid references public.cursos (id) on delete set null,
  atendimento_id  uuid references public.atendimentos (id) on delete set null,
  descricao       text not null check (length(trim(descricao)) > 0),
  data_evento     date,
  valor_bruto     numeric(10,2) not null check (valor_bruto >= 0),
  desconto        numeric(10,2) not null default 0 check (desconto >= 0),
  valor_total     numeric(10,2) generated always as (valor_bruto - desconto) stored,
  observacoes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (desconto <= valor_bruto)
);
create index if not exists lancamentos_owner_idx on public.lancamentos (owner_id, created_at desc);

-- Parcelas de cada lançamento (sinal, Pix parcelado até o evento, etc.)
create table if not exists public.parcelas (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lancamento_id   uuid not null references public.lancamentos (id) on delete cascade,
  numero          integer not null check (numero > 0),
  valor           numeric(10,2) not null check (valor > 0),
  vencimento      date not null,
  forma           text not null default 'pix' check (forma in ('pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'transferencia', 'boleto')),
  pago_em         date,
  observacao      text,
  created_at      timestamptz not null default now()
);
create index if not exists parcelas_owner_venc_idx on public.parcelas (owner_id, vencimento);
create index if not exists parcelas_lancamento_idx on public.parcelas (lancamento_id);

-- updated_at automático
do $$
declare t text;
begin
  foreach t in array array['cursos', 'atendimentos', 'lancamentos'] loop
    execute format('drop trigger if exists %1$s_updated_at on public.%1$s', t);
    execute format('create trigger %1$s_updated_at before update on public.%1$s for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Segurança: cada usuária só vê e altera os próprios dados
do $$
declare t text;
begin
  foreach t in array array['cursos', 'atendimentos', 'lancamentos', 'parcelas'] loop
    execute format('alter table public.%s enable row level security', t);
    execute format('drop policy if exists "%1$s_dona" on public.%1$s', t);
    execute format('create policy "%1$s_dona" on public.%1$s for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- Salva um lançamento com as parcelas numa única transação.
-- p_lancamento: campos do lançamento (com "id" para editar)
-- p_parcelas: lista [{valor, vencimento, forma, pago_em, observacao}]
create or replace function public.salvar_lancamento(p_lancamento jsonb, p_parcelas jsonb)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_id uuid := nullif(p_lancamento->>'id', '')::uuid;
  v_soma numeric;
  v_total numeric;
begin
  v_total := (p_lancamento->>'valor_bruto')::numeric - coalesce((p_lancamento->>'desconto')::numeric, 0);
  select coalesce(sum((p->>'valor')::numeric), 0) into v_soma from jsonb_array_elements(p_parcelas) p;
  if round(v_soma, 2) <> round(v_total, 2) then
    raise exception 'A soma das parcelas (%) é diferente do valor total (%).', v_soma, v_total;
  end if;

  if v_id is null then
    insert into public.lancamentos (pessoa_id, curso_id, atendimento_id, descricao, data_evento, valor_bruto, desconto, observacoes)
    values (
      nullif(p_lancamento->>'pessoa_id', '')::uuid,
      nullif(p_lancamento->>'curso_id', '')::uuid,
      nullif(p_lancamento->>'atendimento_id', '')::uuid,
      p_lancamento->>'descricao',
      nullif(p_lancamento->>'data_evento', '')::date,
      (p_lancamento->>'valor_bruto')::numeric,
      coalesce((p_lancamento->>'desconto')::numeric, 0),
      nullif(p_lancamento->>'observacoes', '')
    )
    returning id into v_id;
  else
    update public.lancamentos set
      pessoa_id = nullif(p_lancamento->>'pessoa_id', '')::uuid,
      curso_id = nullif(p_lancamento->>'curso_id', '')::uuid,
      atendimento_id = nullif(p_lancamento->>'atendimento_id', '')::uuid,
      descricao = p_lancamento->>'descricao',
      data_evento = nullif(p_lancamento->>'data_evento', '')::date,
      valor_bruto = (p_lancamento->>'valor_bruto')::numeric,
      desconto = coalesce((p_lancamento->>'desconto')::numeric, 0),
      observacoes = nullif(p_lancamento->>'observacoes', '')
    where id = v_id;
    if not found then raise exception 'Lançamento não encontrado.'; end if;
    delete from public.parcelas where lancamento_id = v_id;
  end if;

  insert into public.parcelas (lancamento_id, numero, valor, vencimento, forma, pago_em, observacao)
  select v_id, ord::int, (p->>'valor')::numeric, (p->>'vencimento')::date,
         coalesce(nullif(p->>'forma', ''), 'pix'), nullif(p->>'pago_em', '')::date, nullif(p->>'observacao', '')
  from jsonb_array_elements(p_parcelas) with ordinality as x(p, ord);

  return v_id;
end;
$$;
