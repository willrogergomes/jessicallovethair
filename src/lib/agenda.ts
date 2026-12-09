import { enviarAoGoogle, excluirNoGoogle, googleLembrado } from './google'
import { hojeISO } from './datas'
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
  google_event_id?: string | null
  pessoas?: { nome: string } | null
}
export type AtendimentoInput = Omit<Atendimento, 'id' | 'pessoas' | 'google_event_id'>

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

/**
 * Salva no app e, se o Google Agenda estiver conectado, copia para lá.
 * Devolve um aviso quando o app salvou mas o Google não.
 */
export async function salvarAtendimento(dados: AtendimentoInput, id?: string): Promise<string | null> {
  const q = id ? supabase.from('atendimentos').update(dados).eq('id', id) : supabase.from('atendimentos').insert(dados)
  const { data, error } = await q.select('id').single()
  if (error) throw error
  if (!googleLembrado()) return null
  try {
    await enviarAoGoogle((data as { id: string }).id)
    return null
  } catch (e) {
    return `Salvo no app, mas não no Google Agenda: ${(e as Error).message}`
  }
}

export async function excluirAtendimento(id: string): Promise<string | null> {
  const { data } = await supabase.from('atendimentos').select('google_event_id').eq('id', id).maybeSingle()
  const { error } = await supabase.from('atendimentos').delete().eq('id', id)
  if (error) throw error
  const gid = (data as { google_event_id: string | null } | null)?.google_event_id
  if (!gid || !googleLembrado()) return null
  try {
    await excluirNoGoogle(gid)
    return null
  } catch (e) {
    return `Excluído do app, mas não do Google Agenda: ${(e as Error).message}`
  }
}

/** Ao conectar o Google: copia para lá os atendimentos de hoje em diante que ainda não estão lá. */
export async function enviarPendentesAoGoogle(): Promise<number> {
  const { data, error } = await supabase.from('atendimentos').select('id').gte('data', hojeISO()).neq('status', 'cancelado').is('google_event_id', null)
  if (error) throw error
  for (const { id } of data as { id: string }[]) await enviarAoGoogle(id)
  return data.length
}
