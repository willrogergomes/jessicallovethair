import { supabase } from './supabase'

export const TIPOS = ['noiva', 'madrinha', 'debutante', 'formanda', 'aluna', 'outro'] as const
export type TipoPessoa = (typeof TIPOS)[number]

export const ROTULO_TIPO: Record<TipoPessoa, string> = {
  noiva: 'Noiva',
  madrinha: 'Madrinha',
  debutante: 'Debutante',
  formanda: 'Formanda',
  aluna: 'Aluna',
  outro: 'Outro',
}

export interface Pessoa {
  id: string
  tipo: TipoPessoa
  nome: string
  telefone: string | null
  email: string | null
  instagram: string | null
  data_nascimento: string | null
  cpf: string | null
  rg: string | null
  cep: string | null
  logradouro: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  cidade: string | null
  uf: string | null
  observacoes: string | null
  created_at: string
  updated_at: string
}

export type PessoaInput = Omit<Pessoa, 'id' | 'created_at' | 'updated_at'>

export const pessoaVazia: PessoaInput = {
  tipo: 'noiva',
  nome: '',
  telefone: null,
  email: null,
  instagram: null,
  data_nascimento: null,
  cpf: null,
  rg: null,
  cep: null,
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  cidade: null,
  uf: null,
  observacoes: null,
}

export async function listarPessoas(): Promise<Pessoa[]> {
  const { data, error } = await supabase.from('pessoas').select('*').order('nome')
  if (error) throw error
  return data as Pessoa[]
}

export async function buscarPessoa(id: string): Promise<Pessoa> {
  const { data, error } = await supabase.from('pessoas').select('*').eq('id', id).single()
  if (error) throw error
  return data as Pessoa
}

export async function salvarPessoa(dados: PessoaInput, id?: string): Promise<Pessoa> {
  const query = id
    ? supabase.from('pessoas').update(dados).eq('id', id)
    : supabase.from('pessoas').insert(dados)
  const { data, error } = await query.select().single()
  if (error) {
    if (error.code === '23505') throw new Error('Já existe um cadastro com este CPF.')
    throw error
  }
  return data as Pessoa
}

export async function excluirPessoa(id: string): Promise<void> {
  const { error } = await supabase.from('pessoas').delete().eq('id', id)
  if (error) throw error
}
