import { supabase } from './supabase'

/**
 * Sai do app só neste aparelho. Com scope "local" a sessão é apagada antes de
 * qualquer chamada de rede, então funciona mesmo offline ou se o servidor
 * responder com erro (com o padrão "global", um erro mantinha a pessoa logada).
 */
export async function sairDoApp(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'local' })
  } catch {
    // segue para a limpeza manual abaixo
  }
  // Garantia extra: remove qualquer sessão do Supabase que tenha sobrado
  for (const chave of Object.keys(localStorage)) {
    if (chave.startsWith('sb-')) localStorage.removeItem(chave)
  }
  window.location.replace('/')
}
