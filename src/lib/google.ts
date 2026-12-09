import { supabase } from './supabase'

/** Evento marcado direto no Google Agenda (não criado pelo app). */
export interface EventoGoogle {
  id: string
  titulo: string
  data: string
  hora_inicio: string | null
  hora_fim: string | null
  local: string | null
  link: string | null
}

async function chamar<T>(acao: string, dados: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('google-agenda', { body: { acao, ...dados } })
  if (error) {
    // Mensagem amigável que a função mandou no corpo da resposta
    const corpo = await (error as { context?: Response }).context?.json?.().catch(() => null)
    throw new Error(corpo?.erro ?? error.message)
  }
  return data as T
}

export const statusGoogle = () => chamar<{ conectado: boolean; email: string | null }>('status')

export async function conectarGoogle(): Promise<void> {
  const retorno = `${window.location.origin}/agenda`
  const { url } = await chamar<{ url: string }>('iniciar', { retorno })
  window.location.href = url
}

export const desconectarGoogle = () => chamar('desconectar')
export const enviarAoGoogle = (id: string) => chamar<{ google_event_id: string | null }>('enviar', { id })
export const excluirNoGoogle = (google_event_id: string) => chamar('excluir', { google_event_id })
export const eventosGoogle = (de: string, ate: string) => chamar<{ eventos: EventoGoogle[] }>('eventos', { de, ate }).then((r) => r.eventos)

// Guarda se a Jessica conectou, para não consultar o Google à toa a cada tela
const CHAVE = 'google-agenda-conectado'
export const googleLembrado = () => localStorage.getItem(CHAVE) === '1'
export const lembrarGoogle = (conectado: boolean) => (conectado ? localStorage.setItem(CHAVE, '1') : localStorage.removeItem(CHAVE))
