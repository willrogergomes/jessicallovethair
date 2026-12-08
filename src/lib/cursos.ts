import { supabase } from './supabase'

export interface Curso {
  id: string
  nome: string
  descricao: string | null
  carga_horaria: number | null
  valor: number
  custo_material: number
  vagas: number | null
  ativo: boolean
}
export type CursoInput = Omit<Curso, 'id'>

export const cursoVazio: CursoInput = { nome: '', descricao: null, carga_horaria: null, valor: 0, custo_material: 0, vagas: null, ativo: true }

export async function listarCursos(): Promise<Curso[]> {
  const { data, error } = await supabase.from('cursos').select('*').order('ativo', { ascending: false }).order('nome')
  if (error) throw error
  return (data as Curso[]).map((c) => ({ ...c, valor: Number(c.valor), custo_material: Number(c.custo_material) }))
}

export async function salvarCurso(dados: CursoInput, id?: string): Promise<void> {
  const { error } = id ? await supabase.from('cursos').update(dados).eq('id', id) : await supabase.from('cursos').insert(dados)
  if (error) throw error
}

export async function excluirCurso(id: string): Promise<void> {
  const { error } = await supabase.from('cursos').delete().eq('id', id)
  if (error) throw error
}
