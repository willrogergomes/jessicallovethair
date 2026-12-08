import { registerSW } from 'virtual:pwa-register'

/**
 * Registra o service worker e mantém o app instalado sempre na versão mais nova:
 * procura atualização ao abrir, ao voltar para o app e a cada 30 minutos,
 * e recarrega sozinho quando a versão nova é ativada.
 */
export function iniciarAtualizacaoAutomatica() {
  if (!('serviceWorker' in navigator)) return
  const atualizar = registerSW({
    immediate: true,
    onRegisteredSW(_url, registro) {
      if (!registro) return
      const verificar = () => registro.update().catch(() => {})
      setInterval(verificar, 30 * 60 * 1000)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') verificar()
      })
    },
  })
  // Garante a troca mesmo se o navegador segurar a versão nova em espera
  let recarregando = false
  const tinhaControle = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Na primeira instalação não precisa recarregar; só quando troca de versão
    if (!tinhaControle || recarregando) return
    recarregando = true
    window.location.reload()
  })
  return atualizar
}
