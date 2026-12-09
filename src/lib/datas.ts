/** Datas no formato AAAA-MM-DD, sempre no fuso local (sem surpresas de UTC). */
export function hojeISO(): string {
  return paraISO(new Date())
}

export function paraISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${dia}`
}

export function deISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d)
}

/** Soma meses mantendo o dia quando possível (31/01 + 1 mês = 28 ou 29/02). */
export function somarMeses(iso: string, meses: number): string {
  const d = deISO(iso)
  const alvo = new Date(d.getFullYear(), d.getMonth() + meses, 1)
  const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate()
  alvo.setDate(Math.min(d.getDate(), ultimoDia))
  return paraISO(alvo)
}

/** Quantos vencimentos mensais cabem de `inicio` até `fim` (inclusive). */
export function mesesAte(inicio: string, fim: string): number {
  let n = 0
  while (n < 120 && somarMeses(inicio, n) <= fim) n++
  return Math.max(n, 1)
}

const fmtData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const fmtDataCurta = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })

export const dataBR = (iso: string | null | undefined) => (iso ? fmtData.format(deISO(iso)) : '')
export const dataCurta = (iso: string) => fmtDataCurta.format(deISO(iso))
export const hora = (h: string | null | undefined) => (h ? h.slice(0, 5) : '')

const fmtDiaSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })
/** "Sábado", "Segunda-feira"… */
export const diaDaSemana = (iso: string) => {
  const t = fmtDiaSemana.format(deISO(iso))
  return t.charAt(0).toUpperCase() + t.slice(1)
}
