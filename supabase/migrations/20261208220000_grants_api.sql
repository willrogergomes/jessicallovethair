-- Projetos novos do Supabase não liberam mais as tabelas para a API
-- automaticamente (changelog 45329). Sem estes GRANTs o app recebe
-- "permission denied for table ...". O acesso continua restrito pelo RLS:
-- só usuárias logadas, e cada uma só vê as próprias linhas.

grant usage on schema public to authenticated;

grant select, insert, update, delete on table
  public.pessoas,
  public.cursos,
  public.atendimentos,
  public.lancamentos,
  public.parcelas,
  public.cronogramas,
  public.configuracoes
to authenticated;

grant execute on function public.salvar_lancamento(jsonb, jsonb) to authenticated;

-- Visitantes sem login (anon) não acessam nenhum dado.
revoke all on table
  public.pessoas,
  public.cursos,
  public.atendimentos,
  public.lancamentos,
  public.parcelas,
  public.cronogramas,
  public.configuracoes
from anon;
revoke execute on function public.salvar_lancamento(jsonb, jsonb) from anon, public;
