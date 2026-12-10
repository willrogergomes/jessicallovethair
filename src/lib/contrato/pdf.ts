/**
 * PDF do contrato no visual do modelo da Jessica: logo no topo da 1ª página, título centralizado,
 * texto marrom, "CLÁUSULA Nª" em negrito, número da página no canto e assinaturas no fim.
 */
import { carregarFontes, dataUrl, escreverLinha, nomeArquivo, quebrar } from '../pdfCronograma'
import { montarContrato, type Clausula, type DadosContrato, type Texto } from './modelo'

const MARROM: [number, number, number] = [114, 37, 19]
const L = 210
const A = 297
const MARGEM = 18
const LARG = L - 2 * MARGEM
const TOPO = 20
const RODAPE = A - 18
const TAM = 9
const ENTRE = 4.1 // altura da linha (mm)

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const dataPorExtenso = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number)
  return `${d} de ${MESES[m - 1]} de ${a}`
}

export async function gerarPdfContrato(d: DadosContrato): Promise<File> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const [logo] = await Promise.all([dataUrl('/contrato/logo.jpg'), carregarFontes(doc)])
  const { partes, secoes } = montarContrato(d)

  let y = TOPO
  let pagina = 1
  const numerar = () => {
    doc.setFont('Raleway', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...MARROM)
    doc.text(String(pagina), L - MARGEM + 4, 12, { align: 'right' })
  }
  const novaPagina = () => {
    doc.addPage()
    pagina++
    numerar()
    y = TOPO
  }
  const garantir = (altura: number) => {
    if (y + altura > RODAPE) novaPagina()
  }

  /** Escreve um texto com recuo, quebrando linhas e páginas. */
  const escrever = (texto: Texto, x = MARGEM, largura = LARG) => {
    const linhas = quebrar(doc, texto, largura, TAM)
    doc.setTextColor(...MARROM)
    for (const linha of linhas) {
      garantir(ENTRE)
      escreverLinha(doc, linha, x, y, TAM)
      y += ENTRE
    }
  }

  const clausula = (c: Clausula) => {
    // Rótulo e texto na mesma linha, como no modelo
    garantir(ENTRE * 2)
    escrever(c.rotulo ? [{ t: `${c.rotulo} `, negrito: true }, ...c.texto] : c.texto)
    for (const item of c.itens ?? []) {
      const recuo = MARGEM + 4
      const linhas = quebrar(doc, item.texto, LARG - 10, TAM)
      garantir(ENTRE)
      doc.setFont('Raleway', 'normal')
      doc.setFontSize(TAM)
      doc.text(item.marcador, recuo, y)
      for (const linha of linhas) {
        garantir(ENTRE)
        escreverLinha(doc, linha, recuo + 6, y, TAM)
        y += ENTRE
      }
    }
    for (const p of c.paragrafos ?? []) clausula(p)
  }

  // Cabeçalho da 1ª página
  numerar()
  const largLogo = 52
  const altLogo = (largLogo * 154) / 261
  doc.addImage(logo, 'JPEG', (L - largLogo) / 2, 14, largLogo, altLogo, undefined, 'FAST')
  y = 14 + altLogo + 4
  doc.setDrawColor(...MARROM)
  doc.setLineWidth(0.5)
  doc.line(MARGEM + 20, y, L - MARGEM - 20, y)
  y += 9
  doc.setFont('Raleway', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...MARROM)
  doc.text(d.titulo, L / 2, y, { align: 'center' })
  y += 10

  for (const p of partes) {
    clausula(p)
    y += ENTRE * 0.8
  }

  for (const s of secoes) {
    if (s.titulo) {
      y += ENTRE * 0.5
      garantir(ENTRE * 5)
      doc.setFont('Raleway', 'bold')
      doc.setFontSize(TAM + 0.5)
      doc.setTextColor(...MARROM)
      doc.text(s.titulo, L / 2, y, { align: 'center' })
      y += ENTRE * 2
    }
    for (const c of s.clausulas) {
      clausula(c)
      y += ENTRE * 0.8
    }
  }

  // Local, data e assinaturas (não separa do bloco)
  garantir(48)
  y += ENTRE
  escrever([{ t: `${d.cidadeAssinatura}, ${dataPorExtenso(d.dataAssinatura)}.` }])
  y += 22
  const col = [MARGEM + LARG * 0.25, MARGEM + LARG * 0.75]
  const meia = 32
  doc.setLineWidth(0.25)
  col.forEach((cx) => doc.line(cx - meia, y, cx + meia, y))
  y += 6
  doc.setFont('Raleway', 'normal')
  doc.setFontSize(TAM)
  const nomes: [string, string][] = [
    [d.contratante.nome, `(${d.papel})`],
    [d.contratada.nome, '(PENTEADISTA)'],
  ]
  nomes.forEach(([nome, papel], i) => {
    doc.text(nome, col[i], y, { align: 'center' })
    doc.text(papel, col[i], y + ENTRE, { align: 'center' })
  })

  return new File([doc.output('blob')], `${nomeArquivo(d.contratante.nome, 'contrato')}.pdf`, { type: 'application/pdf' })
}
