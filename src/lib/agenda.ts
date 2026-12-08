import { supabase } from './supabase'

export const CATEGORIAS = { penteado: 'Penteado', teste: 'Teste / prévia', curso: 'Curso / aula', outro: 'Outro' } as const
export type Categoria = keyof typeof CATEGORIAS
export const STATUS = { agendado: 'Agendado', concluido: 'Concluído', cancelado: 'Cancelado' } as const
export type Status = keyof typeof STATUS

export interface Atendimento {
  id: string
  pessoa_id: string | null
  curso_id: string | null
  titulo: string
  categoria: Categoria
  data: string
  hora_inicio: string | null
  hora_fim: string | null
  local: string | null
  status: Status
  observacoes: string | null
  pessoas?: { nome: string } | null
}
export type AtendimentoInput = Omit<Atendimento, 'id' | 'pessoas'>

export const atendimentoVazio = (data: string): AtendimentoInput => ({
  pessoa_id: null, curso_id: null, titulo: '', categoria: 'penteado', data,
  hora_inicio: null, hora_fim: null, local: null, status: 'agendado', observacoes: null,
})

export async function listarAtendimentos(de: string, ate: string): Promise<Atendimento[]> {
  const { data, error } = await supabase
    .from('atendimentos')
    .select('*, pessoas(nome)')
    .gte('data', de)
    .lte('data', ate)
    .order('data')
    .order('hora_inicio', { nullsFirst: true })
  if (error) throw error
  return data as Atendimento[]
}

export async function buscarAtendimento(id: string): Promise<Atendimento> {
  const { data, error } = await supabase.from('atendimentos').select('*').eq('id', id).single()
  if (error) throw error
  return data as Atendimento
}

export async function salvarAtendimento(dados: AtendimentoInput, id?: string): Promise<void> {
  const { error } = id ? await supabase.from('atendimentos').update(dados).eq('id', id) : await supabase.from('atendimentos').insert(dados)
  if (error) throw error
}

export async function excluirAtendimento(id: string): Promise<void> {
  const { error } = await supabase.from('atendimentos').delete().eq('id', id)
  if (error) throw error
}
