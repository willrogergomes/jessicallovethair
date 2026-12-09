-- Local do evento na ficha da cliente (pode mudar se ela fechar um novo evento).
alter table public.pessoas
  add column if not exists evento_local_nome   text,
  add column if not exists evento_cep          text,
  add column if not exists evento_logradouro   text,
  add column if not exists evento_numero       text,
  add column if not exists evento_bairro       text,
  add column if not exists evento_cidade       text,
  add column if not exists evento_uf           text;

comment on column public.pessoas.evento_local_nome is 'Nome do local do evento (salão, igreja, hotel). Usado no deslocamento e nos cronogramas.';
