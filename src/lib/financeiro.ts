import { mesesAte, somarMeses } from './datas'
import { dividir } from './dinheiro'
import { supabase } from './supabase'

export const FORMAS = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  transferencia: 'Transferência',
  boleto: 'Boleto',
} as const
export type Forma = keyof typeof FORMAS

export interface Parcela {
  id?: string
  numero?: number
  valor: number
  vencimento: string
  forma: Forma
  pago_em: string | null
  observacao: string | null
}

export interface Lancamento {
  id: string
  pessoa_id: string | null
  curso_id: string | null
  atendimento_id: string | null
  descricao: string
  data_evento: string | null
  valor_bruto: number
  desconto: number
  valor_total: number
  observacoes: string | null
  pessoas?: { nome: string } | null
  parcelas: Parcela[]
}
export type LancamentoInput = Omit<Lancamento, 'id' | 'valor_total' | 'pessoas' | 'parcelas'> & { id?: string }

export interface ParcelaComLancamento extends Parcela {
  id: string
  lancamento_id: string
  lancamentos: { descricao: string; pessoas: { nome: string } | null }
}

const numeros = <T extends { valor: number }>(p: T): T => ({ ...p, valor: Number(p.valor) })

export async function listarLancamentos(): Promise<Lancamento[]> {
  const { data, error } = await supabase
    .from('lancamentos')
    .select('*, pessoas(nome), parcelas(*)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data as Lancamento[]).map((l) => ({
    ...l,
    valor_bruto: Number(l.valor_bruto),
    desconto: Number(l.desconto),
    valor_total: Number(l.valor_total),
    parcelas: l.parcelas.map(numeros).sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0)),
  }))
}

export async function buscarLancamento(id: string): Promise<Lancamento> {
  const { data, error } = await supabase.from('lancamentos').select('*, parcelas(*)').eq('id', id).single()
  if (error) throw error
  const l = data as Lancamento
  return {
    ...l,
    valor_bruto: Number(l.valor_bruto),
    desconto: Number(l.desconto),
    valor_total: Number(l.valor_total),
    parcelas: l.parcelas.map(numeros).sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0)),
  }
}

export async function salvarLancamento(lanc: LancamentoInput, parcelas: Parcela[]): Promise<string> {
  const { data, error } = await supabase.rpc('salvar_lancamento', {
    p_lancamento: lanc,
    p_parcelas: parcelas.map(({ valor, vencimento, forma, pago_em, observacao }) => ({ valor, vencimento, forma, pago_em, observacao })),
  })
  if (error) throw error
  return data as string
}

export async function excluirLancamento(id: string): Promise<void> {
  const { error } = await supabase.from('lancamentos').delete().eq('id', id)
  if (error) throw error
}

export async function marcarPago(parcelaId: string, pagoEm: string | null): Promise<void> {
  const { error } = await supabase.from('parcelas').update({ pago_em: pagoEm }).eq('id', parcelaId)
  if (error) throw error
}

export async function parcelasEntre(de: string, ate: string): Promise<ParcelaComLancamento[]> {
  const { data, error } = await supabase
    .from('parcelas')
    .select('*, lancamentos(descricao, pessoas(nome))')
    .gte('vencimento', de)
    .lte('vencimento', ate)
    .order('vencimento')
  if (error) throw error
  return (data as ParcelaComLancamento[]).map(numeros)
}

export async function parcelasEmAberto(ate: string): Promise<ParcelaComLancamento[]> {
  const { data, error } = await supabase
    .from('parcelas')
    .select('*, lancamentos(descricao, pessoas(nome))')
    .is('pago_em', null)
    .lte('vencimento', ate)
    .order('vencimento')
  if (error) throw error
  return (data as ParcelaComLancamento[]).map(numeros)
}

export interface PlanoPagamento {
  total: number
  sinal: number
  dataSinal: string
  formaSinal: Forma
  sinalPago: boolean
  parcelas: number
  primeiroVencimento: string
  forma: Forma
  dataEvento: string | null
}

/**
 * Gera as parcelas: um sinal opcional e o restante dividido em parcelas mensais.
 * Se houver data do evento, nenhuma parcela vence depois dela (a última cai no dia do evento).
 */
export function gerarParcelas(p: PlanoPagamento): Parcela[] {
  const lista: Parcela[] = []
  const sinal = Math.min(Math.max(p.sinal, 0), p.total)
  if (sinal > 0) {
    lista.push({ valor: sinal, vencimento: p.dataSinal, forma: p.formaSinal, pago_em: p.sinalPago ? p.dataSinal : null, observacao: 'Sinal' })
  }
  const restante = Math.round((p.total - sinal) * 100) / 100
  if (restante <= 0) return lista
  const n = Math.max(1, Math.floor(p.parcelas))
  dividir(restante, n).forEach((valor, i) => {
    let vencimento = somarMeses(p.primeiroVencimento, i)
    if (p.dataEvento && vencimento > p.dataEvento) vencimento = p.dataEvento
    lista.push({ valor, vencimento, forma: p.forma, pago_em: null, observacao: null })
  })
  return lista
}

/** Sugestão de nº de parcelas mensais do primeiro vencimento até o evento. */
export const parcelasAteEvento = (primeiro: string, evento: string | null) => (evento ? mesesAte(primeiro, evento) : 1)

export function resumo(parcelas: Parcela[], hoje: string) {
  let pago = 0
  let aberto = 0
  let atrasado = 0
  for (const p of parcelas) {
    if (p.pago_em) pago += p.valor
    else {
      aberto += p.valor
      if (p.vencimento < hoje) atrasado += p.valor
    }
  }
  return { pago, aberto, atrasado }
}
