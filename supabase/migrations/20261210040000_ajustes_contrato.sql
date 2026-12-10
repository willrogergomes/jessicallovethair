-- Ajustes da Jessica usados no contrato: endereço do espaço (prévia) e dados dela como contratada.
alter table public.configuracoes
  add column if not exists espaco_endereco           text,
  add column if not exists contratada_nome           text,
  add column if not exists contratada_nacionalidade  text,
  add column if not exists contratada_estado_civil   text,
  add column if not exists contratada_rg             text,
  add column if not exists contratada_cpf            text,
  add column if not exists contratada_endereco       text,
  add column if not exists contratada_email          text,
  add column if not exists contratada_telefone       text,
  add column if not exists chave_pix                 text,
  add column if not exists cidade_contrato           text;

comment on column public.configuracoes.espaco_endereco is 'Endereço do espaço/estúdio da Jessica (local da prévia no contrato).';
