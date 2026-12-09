import { buscarCep, soDigitos } from './formatos'

/**
 * Distância de carro entre dois endereços usando serviços gratuitos e sem chave:
 * - ViaCEP: endereço a partir do CEP
 * - Nominatim (OpenStreetMap): coordenadas do endereço (limite: 1 consulta por segundo)
 * - OSRM (servidor público): rota de carro e distância
 * São serviços comunitários sem garantia; se falharem, a Jessica digita os km à mão.
 */

interface Ponto {
  lat: number
  lon: number
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function nominatim(params: Record<string, string>): Promise<Ponto | null> {
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.search = new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: 'br', 'accept-language': 'pt-BR', ...params }).toString()
  const r = await fetch(url)
  if (!r.ok) return null
  const j = (await r.json()) as { lat: string; lon: string }[]
  return j[0] ? { lat: Number(j[0].lat), lon: Number(j[0].lon) } : null
}

/** Separa "Rua X, 123, Bairro, Cidade - UF" ou aceita um CEP sozinho. */
export async function localizar(endereco: string): Promise<Ponto | null> {
  const texto = endereco.trim()
  if (!texto) return null
  // Só um CEP: completa o endereço pelo ViaCEP
  const cep = soDigitos(texto)
  if (cep.length === 8 && /^[\d\s.-]+$/.test(texto)) {
    const e = await buscarCep(cep)
    if (!e) return null
    const ponto = await nominatim({ street: e.logradouro, city: e.cidade, state: e.uf })
    if (ponto) return ponto
    await esperar(1100)
    return nominatim({ city: e.cidade, state: e.uf })
  }
  const ponto = await nominatim({ q: texto })
  if (ponto) return ponto
  // Tenta de novo só com a cidade (último trecho antes do "- UF")
  const cidade = texto.split(',').map((t) => t.trim()).filter(Boolean).at(-1)
  if (!cidade || cidade === texto) return null
  await esperar(1100)
  return nominatim({ q: cidade })
}

export type ResultadoRota = { km: number } | { erro: string }

export async function distanciaDeCarro(origem: string, destino: string): Promise<ResultadoRota> {
  try {
    const a = await localizar(origem)
    if (!a) return { erro: 'Não encontrei o endereço de saída. Confira em "Atualizar".' }
    await esperar(1100) // respeita o limite do Nominatim
    const b = await localizar(destino)
    if (!b) return { erro: 'Não encontrei o endereço de destino. Tente com o CEP ou com rua, número e cidade.' }
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`)
    if (!r.ok) return { erro: 'O serviço de rotas não respondeu agora. Digite os km ou veja no Google Maps.' }
    const j = (await r.json()) as { code: string; routes?: { distance: number }[] }
    if (j.code !== 'Ok' || !j.routes?.[0]) return { erro: 'Não encontrei uma rota de carro entre os endereços.' }
    return { km: Math.round(j.routes[0].distance / 100) / 10 }
  } catch {
    return { erro: 'Sem conexão com o serviço de rotas. Digite os km ou veja no Google Maps.' }
  }
}
