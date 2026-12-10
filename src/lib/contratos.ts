import type { Ajustes } from './configuracoes'
import type { DadosContrato, Pagamento } from './contrato/modelo'
import { FORMAS, type Lancamento } from './financeiro'
import { enderecoResidencial, type Pessoa } from './pessoas'
import { supabase } from './supabase'

export interface ContratoSalvo {
  id: string
  pessoa_id: string | null
  lancamento_id: string | null
  titulo: string
  dados: DadosContrato
  created_at: string
}

export async function contratosDaPessoa(pessoaId: string): Promise<ContratoSalvo[]> {
  const { data, error } = await supabase.from('contratos').select('*').eq('pessoa_id', pessoaId).order('created_at', { ascending: false })
  if (error) throw error
  return data as ContratoSalvo[]
}

export async function salvarContrato(c: Omit<ContratoSalvo, 'id' | 'created_at'>): Promise<string> {
  const { data, error } = await supabase.from('contratos').insert(c).select('id').single()
  if (error) throw error
  return data.id as string
}

export async function excluirContrato(id: string): Promise<void> {
  const { error } = await supabase.from('contratos').delete().eq('id', id)
  if (error) throw error
}

export async function lancamentosDaPessoa(pessoaId: string): Promise<Lancamento[]> {
  const { data, error } = await supabase.from('lancamentos').select('*, parcelas(*)').eq('pessoa_id', pessoaId).order('created_at', { ascending: false })
  if (error) throw error
  return (data as Lancamento[]).map((l) => ({
    ...l,
    valor_total: Number(l.valor_total),
    parcelas: l.parcelas.map((p) => ({ ...p, valor: Number(p.valor) })).sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0)),
  }))
}

/** "PIX" como no modelo; as outras formas em minúsculas ("cartão de crédito"). */
export const formaNoContrato = (f: keyof typeof FORMAS) => (f === 'pix' ? 'PIX' : FORMAS[f].toLowerCase())

const juntarFormas = (formas: string[], ultima: string) => {
  const u = [...new Set(formas)]
  return u.length > 1 ? `${u.slice(0, -1).join(', ')} ${ultima} ${u[u.length - 1]}` : u[0] ?? ''
}

export const tituloContrato = (anoAssinatura: number) => `CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE BELEZA - NOIVAS ${anoAssinatura}/${anoAssinatura + 1}`

/**
 * Noivas: a 1ª parcela do lançamento é o sinal; o resto é o saldo, pago na prévia
 * (no financeiro o saldo fica com a data da cerimônia, que não vai para o contrato).
 */
export function pagamentosDoLancamento(l: Lancamento): { sinal: DadosContrato['sinal']; parcelas: Pagamento[]; formaTotal: string } {
  const lista = l.parcelas.map((p) => ({ valor: p.valor, vencimento: p.vencimento, forma: formaNoContrato(p.forma) }))
  const [primeira, ...resto] = lista
  const total = l.valor_total || lista.reduce((s, p) => s + p.valor, 0)
  const sinal = primeira && resto.length ? { ...primeira, percentual: Math.round((primeira.valor / total) * 100) } : null
  return { sinal, parcelas: sinal ? resto : lista, formaTotal: juntarFormas(lista.map((p) => p.forma), 'e') }
}

export interface Pendencia {
  onde: 'ajustes' | 'cadastro' | 'contrato'
  texto: string
}

/** O que falta preencher para o contrato sair completo. */
export function pendencias(p: Pessoa, a: Ajustes, d: { lancamento: Lancamento | null; data: string; local: string; horario: string }): Pendencia[] {
  const faltas: Pendencia[] = []
  const aj: [keyof Ajustes, string][] = [
    ['contratada_nome', 'seu nome completo'],
    ['contratada_cpf', 'seu CPF'],
    ['contratada_rg', 'seu RG'],
    ['contratada_endereco', 'seu endereço'],
    ['chave_pix', 'sua chave Pix'],
    ['espaco_endereco', 'o endereço do espaço'],
    ['cidade_contrato', 'a cidade da assinatura'],
  ]
  for (const [c, t] of aj) if (!a[c]) faltas.push({ onde: 'ajustes', texto: t })
  const cad: [boolean, string][] = [
    [!p.cpf, 'CPF'],
    [!p.rg, 'RG'],
    [!p.nacionalidade, 'nacionalidade'],
    [!p.estado_civil, 'estado civil'],
    [!enderecoResidencial(p), 'endereço'],
  ]
  for (const [f, t] of cad) if (f) faltas.push({ onde: 'cadastro', texto: t })
  if (!d.lancamento) faltas.push({ onde: 'contrato', texto: 'lançamento do financeiro (valores)' })
  if (!d.data) faltas.push({ onde: 'contrato', texto: 'data do casamento' })
  if (!d.local) faltas.push({ onde: 'contrato', texto: 'local do casamento' })
  if (!d.horario) faltas.push({ onde: 'contrato', texto: 'horário da cerimônia' })
  return faltas
}
