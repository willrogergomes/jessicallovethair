import type { Cronograma } from './cronogramas'
import { ordenarItens } from './cronogramas'
import { dataBR, deISO } from './datas'

import type { jsPDF as JsPDF } from 'jspdf'

const diaSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })

// Layout "O dia da noiva" da Jessica: páginas-base em /public/cronograma e fontes em /public/fonts
const MARROM: [number, number, number] = [114, 37, 18]
const BEGE: [number, number, number] = [227, 204, 186]
const BEGE_LINHA: [number, number, number] = [234, 217, 203]
const CREME: [number, number, number] = [246, 237, 230]
const L = 210
const A = 297

export async function dataUrl(url: string): Promise<string> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Não consegui carregar ${url}`)
  const blob = await r.blob()
  return new Promise((ok, falha) => {
    const leitor = new FileReader()
    leitor.onload = () => ok(leitor.result as string)
    leitor.onerror = () => falha(leitor.error)
    leitor.readAsDataURL(blob)
  })
}

async function base64(url: string): Promise<string> {
  return (await dataUrl(url)).split(',')[1]
}

export async function carregarFontes(doc: JsPDF) {
  const fontes: [string, string, string][] = [
    ['Raleway-Regular.ttf', 'Raleway', 'normal'],
    ['Raleway-Bold.ttf', 'Raleway', 'bold'],
    ['Allura-Regular.ttf', 'Cursiva', 'normal'],
  ]
  const dados = await Promise.all(fontes.map(([arq]) => base64(`/fonts/${arq}`)))
  fontes.forEach(([arq, nome, estilo], i) => {
    doc.addFileToVFS(arq, dados[i])
    doc.addFont(arq, nome, estilo)
  })
}

const paginaInteira = (doc: JsPDF, img: string) => doc.addImage(img, 'JPEG', 0, 0, L, A, undefined, 'FAST')

/** Primeiro e último nome: "Ana Maria Silva" vira "Ana Silva". */
function nomeCapa(nome: string): string {
  const partes = nome.trim().split(/\s+/)
  return partes.length > 1 ? `${partes[0]} ${partes[partes.length - 1]}` : partes[0] ?? ''
}

function dataCapa(data: string | null, hora: string | null): string {
  const d = data ? dataBR(data).replace(/\//g, '.') : ''
  const h = hora ? hora.slice(0, 5).replace(':', 'h') : ''
  return [d, h].filter(Boolean).join(' - ')
}

/**
 * Quantos "espaços" entre dois horários: até 30 min = 1, até 1h30 = 2, mais que isso = 3.
 * Sem horário em um dos dois, fica 1.
 */
export function espacosEntre(de: string, ate: string): number {
  if (!/^\d{2}:\d{2}/.test(de) || !/^\d{2}:\d{2}/.test(ate)) return 1
  const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
  let d = min(ate) - min(de)
  if (d < 0) d += 24 * 60
  return d <= 30 ? 1 : d <= 90 ? 2 : 3
}

export type Trecho = { t: string; negrito?: boolean }

/** Quebra uma linha com trechos em negrito e normal na largura disponível. */
export function quebrar(doc: JsPDF, trechos: Trecho[], largura: number, tamanho: number): Trecho[][] {
  const linhas: Trecho[][] = [[]]
  let usado = 0
  const medir = (t: string, negrito: boolean) => {
    doc.setFont('Raleway', negrito ? 'bold' : 'normal')
    doc.setFontSize(tamanho)
    return doc.getTextWidth(t)
  }
  for (const tr of trechos) {
    for (const palavra of tr.t.split(/(?<= )/)) {
      const w = medir(palavra, Boolean(tr.negrito))
      if (usado + w > largura && usado > 0) {
        linhas.push([])
        usado = 0
      }
      const atual = linhas[linhas.length - 1]
      const ultimo = atual[atual.length - 1]
      if (ultimo && Boolean(ultimo.negrito) === Boolean(tr.negrito)) ultimo.t += palavra
      else atual.push({ t: palavra, negrito: Boolean(tr.negrito) })
      usado += w
    }
  }
  return linhas
}

export function escreverLinha(doc: JsPDF, linha: Trecho[], x: number, y: number, tamanho: number) {
  let cx = x
  for (const tr of linha) {
    doc.setFont('Raleway', tr.negrito ? 'bold' : 'normal')
    doc.setFontSize(tamanho)
    doc.text(tr.t, cx, y)
    cx += doc.getTextWidth(tr.t)
  }
}

/** Gera o PDF do cronograma no layout da Jessica (6 páginas). */
export async function gerarPdfCronograma(c: Cronograma): Promise<File> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const [capa, p2, p3, p3continua, p4, p5, p6] = await Promise.all(
    ['pagina1-capa.jpg', 'pagina2.jpg', 'pagina3.jpg', 'pagina3-continua.jpg', 'pagina4.jpg', 'pagina5.jpg', 'pagina6.jpg'].map((f) => dataUrl(`/cronograma/${f}`)),
  )
  await carregarFontes(doc)

  // Página 1: capa com o nome da noiva e a data em letra cursiva
  paginaInteira(doc, capa)
  doc.setTextColor(...CREME)
  doc.setFont('Cursiva', 'normal')
  const nome = nomeCapa(c.pessoas?.nome ?? c.titulo)
  // Medidas tiradas do PDF original do Canva (nome ~135 mm de largura, data ~71 mm)
  let tamanhoNome = 84
  doc.setFontSize(tamanhoNome)
  while (doc.getTextWidth(nome) > 140 && tamanhoNome > 30) doc.setFontSize(--tamanhoNome)
  doc.text(nome, L / 2, 147, { align: 'center' })
  const dc = dataCapa(c.data, c.hora)
  if (dc) {
    let tamanhoData = 34
    doc.setFontSize(tamanhoData)
    while (doc.getTextWidth(dc) > 74 && tamanhoData > 16) doc.setFontSize(--tamanhoData)
    doc.text(dc, L / 2, 162, { align: 'center' })
  }

  // Página 2: igual à base
  doc.addPage()
  paginaInteira(doc, p2)

  // Página 3: local da produção, título e linha do tempo
  const itens = ordenarItens(c.itens)
  const xPonto = 31.6
  const xTexto = 37.7
  const largura = L - xTexto - 18
  const tamanho = 12.6
  const alturaLinha = 5.6
  const local = c.pessoas?.evento_local_nome || c.local

  const comecarPagina3 = (primeira: boolean) => {
    doc.addPage()
    // Base do Canva: título "O Cronograma" e o detalhe do rodapé já vêm na imagem
    paginaInteira(doc, primeira ? p3 : p3continua)
    doc.setTextColor(...MARROM)
    let y = 32.5
    if (primeira && local) {
      const linhas = quebrar(doc, [{ t: 'Local da produção: ', negrito: true }, { t: local, negrito: true }], L - 50, 12.6)
      for (const ln of linhas) {
        doc.setFont('Raleway', 'bold')
        doc.setFontSize(12.6)
        doc.text(ln.map((t) => t.t).join(''), L / 2, y, { align: 'center' })
        y += 5.6
      }
    }
    return primeira ? 101.6 : 40
  }

  // Monta os blocos de texto e calcula o espaçamento para caber na página
  const blocos = itens.map((it) =>
    quebrar(
      doc,
      [
        { t: `${it.hora || '--:--'}`, negrito: true },
        { t: ' - ', negrito: false },
        { t: it.descricao, negrito: true },
        ...(it.detalhe ? [{ t: ` ${it.detalhe}`, negrito: false }] : []),
      ],
      largura,
      tamanho,
    ),
  )
  const limite = 205
  let y = comecarPagina3(true)
  const alturaTotal = blocos.reduce((s, b) => s + b.length * alturaLinha, 0)
  // O espaço entre as bolinhas mostra o tempo entre um horário e o próximo
  const unidades = itens.slice(1).map((it, i) => espacosEntre(itens[i].hora, it.hora))
  const totalUnidades = unidades.reduce((s, u) => s + u, 0)
  const folga = totalUnidades ? (limite - y - alturaTotal) / totalUnidades : 0
  const espaco = Math.max(6, Math.min(13, folga))
  let inicioLinha: number | null = null
  let fimLinha = y

  const fecharLinha = () => {
    if (inicioLinha !== null && fimLinha > inicioLinha) {
      doc.setDrawColor(...BEGE_LINHA)
      doc.setLineWidth(0.6)
      doc.line(xPonto, inicioLinha, xPonto, fimLinha)
    }
  }

  const pontos: [number, number][] = []
  blocos.forEach((linhas, indice) => {
    const altura = linhas.length * alturaLinha
    if (y + altura > limite + 5) {
      fecharLinha()
      pontos.splice(0).forEach(([px, py]) => {
        doc.setFillColor(...BEGE)
        doc.circle(px, py, 2.3, 'F')
      })
      y = comecarPagina3(false)
      inicioLinha = null
    }
    doc.setTextColor(...MARROM)
    linhas.forEach((ln, i) => escreverLinha(doc, ln, xTexto, y + i * alturaLinha, tamanho))
    pontos.push([xPonto, y - 1.6])
    if (inicioLinha === null) inicioLinha = y - 1.6
    fimLinha = y - 1.6
    y += altura + espaco * (unidades[indice] ?? 1)
  })
  fecharLinha()
  pontos.forEach(([px, py]) => {
    doc.setFillColor(...BEGE)
    doc.circle(px, py, 2.3, 'F')
  })

  if (c.observacoes) {
    doc.setTextColor(...MARROM)
    const linhas = quebrar(doc, [{ t: c.observacoes, negrito: false }], L - 60, 9)
    let yo = 245
    for (const ln of linhas.slice(0, 6)) {
      doc.setFont('Raleway', 'normal')
      doc.setFontSize(9)
      doc.text(ln.map((t) => t.t).join(''), L / 2, yo, { align: 'center' })
      yo += 4.4
    }
  }

  // Páginas 4, 5 e 6: iguais às bases
  for (const img of [p4, p5, p6]) {
    doc.addPage()
    paginaInteira(doc, img)
  }

  return new File([doc.output('blob')], `${nomeArquivo(c.titulo)}.pdf`, { type: 'application/pdf' })
}

export const nomeArquivo = (titulo: string, prefixo = 'cronograma') =>
  `${prefixo}-${titulo}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/-+$/, '').toLowerCase()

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
