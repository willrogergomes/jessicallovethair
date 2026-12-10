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
  nacionalidade: string | null
  estado_civil: string | null
  profissao: string | null
  cep: string | null
  logradouro: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  cidade: string | null
  uf: string | null
  observacoes: string | null
  evento_local_nome: string | null
  evento_cep: string | null
  evento_logradouro: string | null
  evento_numero: string | null
  evento_bairro: string | null
  evento_cidade: string | null
  evento_uf: string | null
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
  nacionalidade: null,
  estado_civil: null,
  profissao: null,
  cep: null,
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  cidade: null,
  uf: null,
  observacoes: null,
  evento_local_nome: null,
  evento_cep: null,
  evento_logradouro: null,
  evento_numero: null,
  evento_bairro: null,
  evento_cidade: null,
  evento_uf: null,
}

const juntar = (rua: string | null, numero: string | null, bairro: string | null, cidade: string | null, uf: string | null) =>
  [rua && `${rua}${numero ? `, ${numero}` : ''}`, bairro, cidade && `${cidade}${uf ? ` - ${uf}` : ''}`].filter(Boolean).join(', ')

/** Endereço residencial em uma linha. */
export const enderecoResidencial = (p: Pessoa) => juntar(p.logradouro, p.numero, p.bairro, p.cidade, p.uf)

/** Endereço do local do evento em uma linha (sem o nome do local). */
export const enderecoEvento = (p: Pessoa) => juntar(p.evento_logradouro, p.evento_numero, p.evento_bairro, p.evento_cidade, p.evento_uf)

/** Local do evento para mostrar: "Nome do local – endereço". */
export const localEvento = (p: Pessoa) => [p.evento_local_nome, enderecoEvento(p)].filter(Boolean).join(' – ')

export async function cronogramasDaPessoa(pessoaId: string) {
  const { data, error } = await supabase.from('cronogramas').select('id, titulo, data, hora, local, itens').eq('pessoa_id', pessoaId).order('data', { ascending: false, nullsFirst: true })
  if (error) throw error
  return data as { id: string; titulo: string; data: string | null; hora: string | null; local: string | null; itens: unknown[] }[]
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
