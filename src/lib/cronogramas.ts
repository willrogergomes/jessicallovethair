import { supabase } from './supabase'

export interface ItemCronograma {
  hora: string
  descricao: string
  detalhe?: string
}

export interface Cronograma {
  id: string
  pessoa_id: string | null
  atendimento_id: string | null
  titulo: string
  data: string | null
  hora: string | null
  local: string | null
  observacoes: string | null
  itens: ItemCronograma[]
  pessoas?: { nome: string; tipo: string; evento_local_nome?: string | null } | null
}
export type CronogramaInput = Omit<Cronograma, 'id' | 'pessoas'>

/** Sugestão inicial para o dia da noiva; a Jessica edita à vontade. */
export const MODELO_NOIVA: ItemCronograma[] = [
  { hora: '07:00', descricao: 'Chegada da equipe e preparação do espaço' },
  { hora: '07:30', descricao: 'Penteado da noiva' },
  { hora: '09:30', descricao: 'Penteado das madrinhas' },
  { hora: '11:00', descricao: 'Penteado da mãe da noiva' },
  { hora: '12:00', descricao: 'Retoques finais e acessórios (véu, grinalda)' },
  { hora: '12:30', descricao: 'Fotos do making of' },
  { hora: '13:00', descricao: 'Saída para a cerimônia' },
]

export const cronogramaVazio = (): CronogramaInput => ({
  pessoa_id: null, atendimento_id: null, titulo: '', data: null, hora: null, local: null, observacoes: null, itens: [],
})

export const ordenarItens = (itens: ItemCronograma[]) => [...itens].sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'))

export async function listarCronogramas(): Promise<Cronograma[]> {
  const { data, error } = await supabase.from('cronogramas').select('*, pessoas(nome, tipo, evento_local_nome)').order('data', { ascending: false, nullsFirst: true })
  if (error) throw error
  return data as Cronograma[]
}

export async function buscarCronograma(id: string): Promise<Cronograma> {
  const { data, error } = await supabase.from('cronogramas').select('*, pessoas(nome, tipo, evento_local_nome)').eq('id', id).single()
  if (error) throw error
  return data as Cronograma
}

export async function salvarCronograma(dados: CronogramaInput, id?: string): Promise<string> {
  const q = id ? supabase.from('cronogramas').update(dados).eq('id', id) : supabase.from('cronogramas').insert(dados)
  const { data, error } = await q.select('id').single()
  if (error) throw error
  return (data as { id: string }).id
}

export async function excluirCronograma(id: string): Promise<void> {
  const { error } = await supabase.from('cronogramas').delete().eq('id', id)
  if (error) throw error
}
