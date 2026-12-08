import type { Cronograma } from './cronogramas'
import { ordenarItens } from './cronogramas'
import { dataBR, deISO } from './datas'

const ROSA_CHA: [number, number, number] = [248, 215, 218]
const ROSA_ESCURO: [number, number, number] = [161, 77, 93]
const TEXTO: [number, number, number] = [61, 42, 46]
const SUAVE: [number, number, number] = [122, 98, 102]

async function imagemDataUrl(url: string): Promise<string | null> {
  try {
    const r = await fetch(url)
    const blob = await r.blob()
    return await new Promise((ok) => {
      const leitor = new FileReader()
      leitor.onload = () => ok(leitor.result as string)
      leitor.onerror = () => ok(null)
      leitor.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

const diaSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })

/** Gera o PDF do cronograma com a identidade visual da marca. */
export async function gerarPdfCronograma(c: Cronograma): Promise<File> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const L = 210
  const M = 18
  const logo = await imagemDataUrl('/pwa-192.png')

  const cabecalho = () => {
    doc.setFillColor(...ROSA_CHA)
    doc.rect(0, 0, L, 30, 'F')
    if (logo) doc.addImage(logo, 'PNG', M, 6, 18, 18)
    doc.setTextColor(...ROSA_ESCURO)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    doc.text('Jessica Llovet Hair', M + 23, 14)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...SUAVE)
    doc.text('Penteados para noivas e eventos', M + 23, 20)
  }

  const rodape = () => {
    const total = doc.getNumberOfPages()
    for (let i = 1; i <= total; i++) {
      doc.setPage(i)
      doc.setDrawColor(...ROSA_CHA)
      doc.line(M, 284, L - M, 284)
      doc.setFontSize(8)
      doc.setTextColor(...SUAVE)
      doc.text('Jessica Llovet Hair', M, 289)
      doc.text(`${i}/${total}`, L - M, 289, { align: 'right' })
    }
  }

  cabecalho()
  let y = 44
  doc.setTextColor(...TEXTO)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  const tituloLinhas = doc.splitTextToSize(c.titulo, L - 2 * M)
  doc.text(tituloLinhas, M, y)
  y += tituloLinhas.length * 7 + 2

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10.5)
  doc.setTextColor(...SUAVE)
  const info = [
    c.data ? `${diaSemana.format(deISO(c.data)).replace(/^./, (l) => l.toUpperCase())}, ${dataBR(c.data)}` : null,
    c.pessoas?.nome ? `Cliente: ${c.pessoas.nome}` : null,
    c.local ? `Local: ${c.local}` : null,
  ].filter(Boolean) as string[]
  for (const linha of info) {
    const partes = doc.splitTextToSize(linha, L - 2 * M)
    doc.text(partes, M, y)
    y += partes.length * 5.2
  }
  y += 6

  const novaPagina = () => {
    doc.addPage()
    cabecalho()
    y = 42
  }

  const xHora = M
  const xTexto = M + 26
  const larguraTexto = L - M - xTexto
  for (const item of ordenarItens(c.itens)) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11.5)
    const desc = doc.splitTextToSize(item.descricao || '', larguraTexto)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    const det = item.detalhe ? doc.splitTextToSize(item.detalhe, larguraTexto) : []
    const altura = desc.length * 5.4 + det.length * 4.4 + 7
    if (y + altura > 278) novaPagina()

    doc.setFillColor(...ROSA_CHA)
    doc.roundedRect(xHora, y - 4.6, 20, 7.2, 3.6, 3.6, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(...ROSA_ESCURO)
    doc.text(item.hora || '--:--', xHora + 10, y + 0.3, { align: 'center' })

    doc.setFontSize(11.5)
    doc.setTextColor(...TEXTO)
    doc.text(desc, xTexto, y)
    let yy = y + desc.length * 5.4
    if (det.length) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.setTextColor(...SUAVE)
      doc.text(det, xTexto, yy - 0.6)
      yy += det.length * 4.4
    }
    y = yy + 2.5
    doc.setDrawColor(240, 218, 221)
    doc.line(xTexto, y - 1.5, L - M, y - 1.5)
    y += 3
  }

  if (c.observacoes) {
    const obs = doc.splitTextToSize(c.observacoes, L - 2 * M - 8)
    const altura = obs.length * 4.8 + 14
    if (y + altura > 278) novaPagina()
    y += 4
    doc.setFillColor(253, 241, 242)
    doc.roundedRect(M, y, L - 2 * M, altura - 4, 3, 3, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...ROSA_ESCURO)
    doc.text('Observações', M + 4, y + 7)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...TEXTO)
    doc.text(obs, M + 4, y + 13)
  }

  rodape()
  return new File([doc.output('blob')], `${nomeArquivo(c.titulo)}.pdf`, { type: 'application/pdf' })
}

const nomeArquivo = (titulo: string) =>
  `cronograma-${titulo}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/-+$/, '').toLowerCase()

export function baixarArquivo(arquivo: File): void {
  const url = URL.createObjectURL(arquivo)
  const a = document.createElement('a')
  a.href = url
  a.download = arquivo.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Texto do cronograma para mandar no corpo da mensagem do WhatsApp. */
export function textoCronograma(c: Cronograma): string {
  const linhas = [`*${c.titulo}*`]
  if (c.data) linhas.push(`📅 ${diaSemana.format(deISO(c.data)).replace(/^./, (l) => l.toUpperCase())}, ${dataBR(c.data)}`)
  if (c.local) linhas.push(`📍 ${c.local}`)
  linhas.push('')
  for (const it of ordenarItens(c.itens)) {
    linhas.push(`*${it.hora || '--:--'}* ${it.descricao}`)
    if (it.detalhe) linhas.push(`      _${it.detalhe}_`)
  }
  if (c.observacoes) linhas.push('', `Obs.: ${c.observacoes}`)
  linhas.push('', 'Jessica Llovet Hair')
  return linhas.join('\n')
}

/** Telefone brasileiro no formato do wa.me (55 + DDD + número). */
export function telefoneWhatsApp(telefone: string | null | undefined): string | null {
  const d = (telefone ?? '').replace(/\D/g, '')
  if (d.length === 10 || d.length === 11) return `55${d}`
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d
  return null
}
