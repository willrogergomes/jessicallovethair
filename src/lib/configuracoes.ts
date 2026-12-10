import { supabase } from './supabase'

export interface Configuracoes {
  consumo_km_l: number | null
  preco_combustivel: number | null
  endereco_saida: string | null
}

export async function lerConfiguracoes(): Promise<Configuracoes> {
  const { data, error } = await supabase.from('configuracoes').select('consumo_km_l, preco_combustivel, endereco_saida').maybeSingle()
  if (error) throw error
  return {
    consumo_km_l: data?.consumo_km_l != null ? Number(data.consumo_km_l) : null,
    preco_combustivel: data?.preco_combustivel != null ? Number(data.preco_combustivel) : null,
    endereco_saida: data?.endereco_saida ?? null,
  }
}

export async function salvarConfiguracoes(c: Configuracoes): Promise<void> {
  const { data: u } = await supabase.auth.getUser()
  const { error } = await supabase.from('configuracoes').upsert({ owner_id: u.user?.id, ...c })
  if (error) throw error
}

export interface CalculoDeslocamento {
  litros: number
  combustivel: number
  extras: number
  total: number
  kmTotal: number
}

/** Custo = (km × trechos × viagens ÷ consumo) × preço + pedágios + estacionamento. */
export function calcularDeslocamento(p: {
  km: number
  idaEVolta: boolean
  viagens: number
  consumo: number
  preco: number
  pedagio: number
  estacionamento: number
}): CalculoDeslocamento {
  const trechos = p.idaEVolta ? 2 : 1
  const viagens = Math.max(1, Math.floor(p.viagens || 1))
  const kmTotal = p.km * trechos * viagens
  const litros = p.consumo > 0 ? kmTotal / p.consumo : 0
  const combustivel = litros * p.preco
  const extras = (p.pedagio * trechos + p.estacionamento) * viagens
  const r2 = (n: number) => Math.round(n * 100) / 100
  return { litros: r2(litros), combustivel: r2(combustivel), extras: r2(extras), total: r2(combustivel + extras), kmTotal: r2(kmTotal) }
}

/** Ajustes da Jessica usados no contrato (tela Ajustes). */
export interface Ajustes {
  espaco_endereco: string | null
  contratada_nome: string | null
  contratada_nacionalidade: string | null
  contratada_estado_civil: string | null
  contratada_rg: string | null
  contratada_cpf: string | null
  contratada_endereco: string | null
  contratada_email: string | null
  contratada_telefone: string | null
  chave_pix: string | null
  cidade_contrato: string | null
}

export const CAMPOS_AJUSTES: (keyof Ajustes)[] = [
  'espaco_endereco', 'contratada_nome', 'contratada_nacionalidade', 'contratada_estado_civil', 'contratada_rg', 'contratada_cpf',
  'contratada_endereco', 'contratada_email', 'contratada_telefone', 'chave_pix', 'cidade_contrato',
]

export async function lerAjustes(): Promise<Ajustes> {
  const { data, error } = await supabase.from('configuracoes').select(CAMPOS_AJUSTES.join(', ')).maybeSingle()
  if (error) throw error
  const linha = (data ?? {}) as Partial<Ajustes>
  return Object.fromEntries(CAMPOS_AJUSTES.map((c) => [c, linha[c] ?? null])) as unknown as Ajustes
}

export async function salvarAjustes(a: Ajustes): Promise<void> {
  const { data: u } = await supabase.auth.getUser()
  const limpo = Object.fromEntries(CAMPOS_AJUSTES.map((c) => [c, a[c]?.trim() || null]))
  const { error } = await supabase.from('configuracoes').upsert({ owner_id: u.user?.id, ...limpo })
  if (error) throw error
}
