const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const reais = (v: number | null | undefined) => fmt.format(Number(v ?? 0))

/** Converte "1.234,56", "1234.56" ou "1234" em número. */
export function lerValor(texto: string): number {
  const t = texto.trim().replace(/[R$\s]/g, '')
  if (!t) return 0
  const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(normal)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}

/** Mostra um número no campo de texto como "1234,56". */
export const valorCampo = (v: number) => (v ? v.toFixed(2).replace('.', ',') : '')

/** Divide um total em N partes iguais em centavos; a diferença vai na primeira. */
export function dividir(total: number, n: number): number[] {
  const centavos = Math.round(total * 100)
  const base = Math.floor(centavos / n)
  const partes = Array.from({ length: n }, () => base)
  partes[0] += centavos - base * n
  return partes.map((c) => c / 100)
}
