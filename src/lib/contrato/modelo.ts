/**
 * Texto do contrato da Jessica, montado a partir do modelo dela (Canva) com os dados do app.
 * Cada ajuste aprovado na revisão do modelo é aplicado aqui.
 */
import { reaisPorExtenso } from './extenso'

/** Trecho de texto: negrito ou normal. */
export type Trecho = { t: string; negrito?: boolean }
export type Texto = Trecho[]

export interface Clausula {
  /** "CLÁUSULA 1ª" (sai em negrito, antes do texto) */
  rotulo?: string
  texto: Texto
  /** Itens com marcador (A., B.… ou •) */
  itens?: { marcador: string; texto: Texto }[]
  /** Parágrafos da cláusula (§1º, Parágrafo único…) */
  paragrafos?: Clausula[]
}

export interface Secao {
  titulo?: string
  clausulas: Clausula[]
}

export interface Parte {
  nome: string
  nacionalidade: string
  estadoCivil?: string
  profissao?: string
  rg?: string
  cpf?: string
  endereco: string
  email?: string
  telefone?: string
}

export interface Pagamento {
  valor: number
  vencimento: string // AAAA-MM-DD
  forma: string // "PIX", "cartão de crédito"…
}

export interface DadosContrato {
  titulo: string
  contratante: Parte
  contratada: Parte
  /** "NOIVA", "DEBUTANTE"… */
  papel: string
  evento: { data: string | null; local: string; horario: string | null }
  servicos: string[]
  /** Texto livre da Jessica: quantas acompanhantes e de que tipo (o valor já está no total) */
  acompanhantes: string
  valorTotal: number
  formaTotal: string
  sinal: (Pagamento & { percentual: number }) | null
  parcelas: Pagamento[]
  /**
   * Noivas: o saldo é pago no dia da prévia (no financeiro ele fica com a data da cerimônia,
   * então essa data não vai para o contrato).
   */
  saldoNaPrevia: boolean
  chavePix: string
  regiaoDeslocamento: string
  enderecoEspaco: string
  cidadeAssinatura: string
  dataAssinatura: string // AAAA-MM-DD
}

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const valorCompleto = (v: number) => `${reais(v)} (${reaisPorExtenso(v)})`
export const dataBR = (iso: string) => iso.split('-').reverse().join('/')
const horaTexto = (h: string) => {
  const [hh, mm] = h.split(':')
  return `Às ${hh}h${mm}`
}
const paragrafo = (n: number) => `§${n}º`
const b = (t: string): Trecho => ({ t, negrito: true })
const n = (t: string): Trecho => ({ t })

function qualificacao(p: Parte): string {
  return [
    p.nacionalidade,
    p.estadoCivil,
    p.profissao,
    p.rg && `portadora da cédula de identidade RG nº ${p.rg}`,
    p.cpf && `inscrita no CPF/MF sob o nº ${p.cpf}`,
    `residente e domiciliada em ${p.endereco}`,
    p.email && `e-mail: ${p.email}`,
    p.telefone && `telefone ${p.telefone}`,
  ]
    .filter(Boolean)
    .join(', ')
}

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function montarContrato(d: DadosContrato): { partes: Clausula[]; secoes: Secao[] } {
  const P = d.papel
  const ultimoVencimento = d.parcelas.length ? d.parcelas[d.parcelas.length - 1].vencimento : d.sinal?.vencimento ?? null

  const partes: Clausula[] = [
    { texto: [b('PARTES')] },
    { texto: [b(`${P}: ${d.contratante.nome}`), n(`, ${qualificacao(d.contratante)} como contratante, e;`)] },
    { texto: [b(`PENTEADISTA: ${d.contratada.nome.toUpperCase()}`), n(`, ${qualificacao(d.contratada)}, na qualidade de contratada.`)] },
    { texto: [n('Têm de maneira justa e acordada o presente instrumento, ficando desde já aceito pelas cláusulas e condições abaixo descritas.')] },
  ]

  // Cláusula 4ª: valor, sinal e parcelas vêm do financeiro
  const pagamento: Clausula[] = []
  let p = 1
  if (d.sinal) {
    pagamento.push({
      rotulo: paragrafo(p++),
      texto: [n(`Como sinal de negócio, será pago na assinatura do contrato ${d.sinal.percentual}% do valor total, um importe de ${valorCompleto(d.sinal.valor)}, via ${d.sinal.forma}.`)],
    })
  }
  const saldo = d.parcelas.reduce((s, x) => s + x.valor, 0)
  if (d.saldoNaPrevia && d.parcelas.length) {
    const formas = [...new Set(d.parcelas.map((x) => x.forma))].join(' ou ')
    pagamento.push({ rotulo: paragrafo(p++), texto: [n(`O saldo restante, de ${valorCompleto(saldo)}, será pago na data da prévia da ${P}, via ${formas}.`)] })
  } else if (d.parcelas.length === 1) {
    const x = d.parcelas[0]
    pagamento.push({ rotulo: paragrafo(p++), texto: [n(`O saldo restante, de ${valorCompleto(x.valor)}, será pago em ${dataBR(x.vencimento)} via ${x.forma}.`)] })
  } else if (d.parcelas.length > 1) {
    pagamento.push({
      rotulo: paragrafo(p++),
      texto: [n(`O saldo restante será pago em ${d.parcelas.length} parcelas, conforme abaixo:`)],
      itens: d.parcelas.map((x, i) => ({ marcador: `${i + 1}.`, texto: [n(`${reais(x.valor)} em ${dataBR(x.vencimento)}, via ${x.forma}`)] })),
    })
  }
  pagamento.push({ rotulo: paragrafo(p++), texto: [n('Os dados para pagamento são:')], itens: [{ marcador: '•', texto: [n(`PIX: ${d.chavePix}`)] }] })

  const secoes: Secao[] = [
    {
      titulo: 'DO OBJETO E PRAZO',
      clausulas: [
        {
          rotulo: 'CLÁUSULA 1ª',
          texto: [n('O presente instrumento tem como objeto a '), b(`prestação de serviços de beleza à ${P}`), n(', os quais serão feitos com zelo e dedicação pela PENTEADISTA, conforme especificações do orçamento enviado.')],
          paragrafos: [
            {
              rotulo: '§1º',
              texto: [n(`Os serviços de beleza estão sendo contratados unicamente para o casamento da ${P}, conforme data e local abaixo:`)],
              itens: [
                { marcador: '•', texto: [n('data do casamento - '), b(d.evento.data ? dataBR(d.evento.data) : 'a definir')] },
                { marcador: '•', texto: [n('local do casamento - '), b(d.evento.local || 'a definir')] },
                { marcador: '•', texto: [n('horário de início da cerimônia - '), b(d.evento.horario ? horaTexto(d.evento.horario) : 'a definir')] },
              ],
            },
          ],
        },
        {
          rotulo: 'CLÁUSULA 2ª',
          texto: [n(`O presente contrato vigorará a partir da data de sua assinatura, até o dia do casamento da ${P}, podendo, contudo, ser prorrogado de comum acordo, mediante termo aditivo, pelo tempo necessário à completa execução dos serviços.`)],
          paragrafos: [{ rotulo: 'Parágrafo único:', texto: [n('Havendo prorrogação, todas as cláusulas e condições reputar-se-ão automaticamente prorrogadas e em plena vigência e eficácia.')] }],
        },
        {
          rotulo: 'CLÁUSULA 3ª',
          texto: [n('Os serviços contratados compreendem:')],
          itens: servicosComAcompanhantes(d).map((s, i) => ({ marcador: `${LETRAS[i]}.`, texto: [n(s)] })),
          paragrafos: [{ rotulo: 'Parágrafo único:', texto: [n(`Caso a ${P} queira modificar os serviços contratados e/ou solicitar uma segunda prévia, haverá renegociação dos valores originalmente combinados.`)] }],
        },
      ],
    },
    {
      titulo: 'DA REMUNERAÇÃO E FORMAS DE PAGAMENTO',
      clausulas: [
        {
          rotulo: 'CLÁUSULA 4ª',
          texto: [n(`Como remuneração pelos serviços prestados, juntamente com o deslocamento incluso, a ${P} pagará à PENTEADISTA o valor total de `), b(valorCompleto(d.valorTotal)), n(`, via ${d.formaTotal}.`)],
          paragrafos: pagamento,
        },
        {
          rotulo: 'CLÁUSULA 5ª',
          texto: [n(`No caso de mora (atraso) ou inadimplemento (descumprimento) quanto aos pagamentos acordados, a ${P} pagará o débito acrescido de juros de mora de 1% (um por cento) ao mês, correção monetária com base na variação do IGP-M/FGV, e multa moratória de 2% (dois por cento) sobre o valor do débito, sem prejuízo de outras incidências legais ou contratuais.`)],
        },
      ],
    },
    {
      titulo: 'DESLOCAMENTO',
      clausulas: [
        {
          rotulo: 'CLÁUSULA 6ª',
          texto: [n(`No dia do casamento o deslocamento para ${d.regiaoDeslocamento} está incluso no valor deste contrato conforme orçamento enviado anteriormente.`)],
        },
      ],
    },
    {
      titulo: 'DA PRÉVIA',
      clausulas: [
        {
          rotulo: 'CLÁUSULA 7ª',
          texto: [n(`Entende-se por prévia um teste da produção para o dia do casamento (penteado e/ou maquiagem), a fim de unir o estilo de beleza desejado pela ${P} com a expertise da PENTEADISTA, sendo realizada em média, com 3 (três) semanas de antecedência da data do evento no espaço da PENTEADISTA - ${d.enderecoEspaco}.`)],
          paragrafos: [{ rotulo: 'Parágrafo único:', texto: [n(`No dia da prévia, é aconselhado a ${P} a levar os acessórios que usará no casamento para harmonizar com a produção, tais como coroas, véus, brincos, colares, etc.`)] }],
        },
      ],
    },
    {
      titulo: 'DAS OBRIGAÇÕES DAS PARTES',
      clausulas: [
        { rotulo: 'CLÁUSULA 8ª', texto: [n('Cabe à PENTEADISTA a prestação dos serviços de beleza com zelo e dedicação, fornecendo a mão de obra e os materiais necessários.')] },
        {
          rotulo: 'CLÁUSULA 9ª',
          texto: [n(`Cabe à ${P}:`)],
          itens: [
            'Apresentar todas as informações necessárias ao cumprimento deste contrato;',
            'Informar à PENTEADISTA eventuais alergias ou sensibilidades nos fios ou couro cabeludo que já tenha tido ou tenha atualmente;',
            'Informar qualquer alteração na data, horário ou programação de seu casamento que possa influenciar na produção de beleza, ou na prévia;',
            'Manter seus dados atualizados perante a PENTEADISTA, informando eventuais mudanças de telefone, endereço e e-mail, até a data do casamento;',
            'Custear a alimentação para a PENTEADISTA no dia do casamento no período trabalhado;',
            `Custear as despesas de deslocamento, hospedagem e alimentação da PENTEADISTA no dia do casamento para atendimentos fora de ${d.regiaoDeslocamento};`,
            'Efetuar os pagamentos na forma e tempo ajustados;',
          ].map((t, i) => ({ marcador: `${'abcdefghij'[i]}.`, texto: [n(t)] })),
          paragrafos: [
            {
              // Decidido: tolerância de 30 minutos
              rotulo: 'Parágrafo único:',
              texto: [
                n(
                  `Há tolerância de 30 (trinta) minutos de atraso da ${P} e/ou de suas acompanhantes em relação aos horários combinados para a produção. Ultrapassada a tolerância, como o horário da cerimônia não pode ser alterado, o serviço poderá ser reduzido ou ter sua qualidade comprometida, sem que isso gere qualquer desconto, devolução ou responsabilidade da PENTEADISTA.`,
                ),
              ],
            },
          ],
        },
      ],
    },
    {
      titulo: 'DO DESCUMPRIMENTO, MULTA E RESCISÃO',
      clausulas: [
        {
          rotulo: 'CLÁUSULA 10ª',
          texto: [n('Podem as partes rescindir este instrumento mediante comunicação prévia por escrito, via correspondência eletrônica, com 180 (cento e oitenta) dias de antecedência do evento a ser realizado, sem aplicação da multa contratual da Cláusula 11ª, observada a retenção do sinal prevista no §2º.')],
          paragrafos: [
            {
              // Ajuste aprovado: a referência é a Cláusula 4ª (último vencimento), não a 5ª
              rotulo: '§1º',
              texto: [
                n(
                  `Caso os pagamentos acordados não ocorram até a data prevista na Cláusula 4ª${d.saldoNaPrevia ? ` (data da prévia da ${P})` : ultimoVencimento ? ` (último vencimento, em ${dataBR(ultimoVencimento)})` : ''}, o presente contrato é rescindido de plano, podendo ser tomadas as medidas legais cabíveis para a cobrança das pendências.`,
                ),
              ],
            },
            {
              // Ajuste aprovado: era "Parágrafo único" ao lado de um §1º
              rotulo: '§2º',
              // Decidido: o sinal funciona como reserva da data e fica retido em qualquer rescisão pela contratante
              texto: [n(`O sinal funciona como reserva da data e será retido caso a ${P} venha a rescindir este contrato, a qualquer tempo, inclusive com a antecedência prevista no caput. Caso a PENTEADISTA venha a rescindir o mesmo, o sinal será devolvido.`)],
            },
            {
              // Decidido: a multa independe do sinal; com menos de 180 dias, sinal retido + multa de 10%
              rotulo: '§3º',
              texto: [n(`Caso a rescisão por parte da ${P} ocorra com menos de 180 (cento e oitenta) dias de antecedência do evento, além da retenção do sinal, será devida a multa contratual de 10% (dez por cento) prevista na Cláusula 11ª, que independe do sinal.`)],
            },
          ],
        },
        {
          rotulo: 'CLÁUSULA 11ª',
          texto: [n('Ajustam as partes multa contratual equivalente a 10% (dez por cento) do valor atualizado do contrato, a ser paga pela parte que infringir qualquer cláusula ou disposição do mesmo, sem prejuízo de eventuais perdas e danos.')],
          paragrafos: [{ rotulo: 'Parágrafo único:', texto: [n(`Caso a PENTEADISTA não compareça ao casamento, a mesma deverá devolver o valor total deste contrato a ${P}. Em caso de doença ou força maior, a PENTEADISTA poderá indicar uma profissional substituta de mesmo nível técnico, que só assumirá o atendimento se a ${P} aceitar; não havendo aceite, aplica-se a devolução do valor total.`)] }],
        },
        {
          rotulo: 'CLÁUSULA 12ª',
          texto: [n('Conforme a legislação vigente, na ocorrência de eventos de caso fortuito/força maior, as partes não poderão ser responsabilizadas pelo não cumprimento de suas obrigações. Neste caso, a parte impossibilitada deverá comunicar a outra o mais breve possível, por escrito, admitindo-se inclusive via eletrônica, da ocorrência do fortuito/força maior.')],
        },
        {
          // Decidido: troca da cláusula da pandemia (Lei 14.046/2020) por uma cláusula geral
          rotulo: 'CLÁUSULA 13ª',
          texto: [n(`Caso o casamento seja adiado em razão de caso fortuito, força maior ou estado de calamidade pública reconhecido pelas autoridades, é assegurado à ${P}:`)],
          itens: [
            { marcador: 'a)', texto: [n(`a remarcação de sua data, sem custos adicionais, mediante verificação de disponibilidade na agenda da PENTEADISTA, devendo a ${P} comunicar o adiamento o mais breve possível;`)] },
            { marcador: 'b)', texto: [n('OU, a utilização dos valores pagos como crédito em serviços da PENTEADISTA por até 12 (doze) meses, contados da data originalmente prevista para o casamento.')] },
          ],
        },
      ],
    },
    {
      titulo: 'DISPOSIÇÕES GERAIS',
      clausulas: [
        { rotulo: 'CLÁUSULA 14ª', texto: [n('A tolerância de qualquer das partes à eventual mora ou inadimplência não implicará em renúncia de direito, nem constituirá novação das obrigações assumidas neste contrato.')] },
        {
          // Decidido: 5 anos e só nas redes sociais da Jessica, sem opção de recusa
          rotulo: 'CLÁUSULA 15ª',
          texto: [
            n(
              `Conforme a legislação vigente, através do presente contrato a ${P} concorda e autoriza, de forma livre e gratuita, por 5 (cinco) anos, com possibilidade de prorrogação de comum acordo entre as partes, o uso de sua imagem (fixa ou em movimento) e voz, colhidas antes e/ou durante seu casamento, exclusivamente para divulgação do trabalho da PENTEADISTA em suas redes sociais (como Instagram, Facebook, TikTok e WhatsApp), sem limitação de número de publicações.`,
            ),
          ],
        },
        {
          rotulo: 'CLÁUSULA 16ª',
          texto: [n('Para fins deste instrumento entende-se como meios legítimos de comunicação: correspondência postal com AR (aviso de recebimento), e-mail, WhatsApp (inclusive áudios), mensagens em redes sociais e mensagens de texto de celular. Todos para os endereços e telefones constantes na qualificação das partes.')],
        },
        { rotulo: 'CLÁUSULA 17ª', texto: [n('As partes elegem o foro da Comarca de Curitiba-Paraná como competente para dirimir qualquer questão sobre este contrato, com renúncia a qualquer outro, por mais privilegiado que seja.')] },
        { texto: [n('Por estarem as partes de pleno acordo, assinam o presente instrumento, obrigando-se ao cumprimento das cláusulas e condições aqui estipuladas. O contrato poderá ser assinado em papel, em 02 (duas) vias de igual teor, ou eletronicamente (por exemplo, via gov.br, Clicksign ou Autentique), tendo a assinatura eletrônica a mesma validade da assinatura em papel.')] },
      ],
    },
  ]
  return { partes, secoes }
}

/**
 * Lista de serviços com as acompanhantes logo depois do penteado da noiva.
 * Decidido: campo livre na hora de gerar; o valor delas já está no total do financeiro.
 */
function servicosComAcompanhantes(d: DadosContrato): string[] {
  const lista = [...d.servicos]
  const texto = d.acompanhantes.trim()
  if (!texto) return lista
  const item = `Penteado completo para acompanhantes no dia do casamento: ${texto.replace(/[.;]\s*$/, '')}`
  const i = lista.findIndex((s) => /^Penteado completo para NOIVA/i.test(s))
  lista.splice(i >= 0 ? i + 1 : lista.length, 0, item)
  return lista
}

/** Serviços sugeridos (os do modelo da Jessica); a lista é editável antes de gerar. */
export const SERVICOS_PADRAO = [
  'Consultoria e assessoria para a Noiva no período que antecede o casamento',
  'Prévia do penteado da NOIVA com aproximadamente 03 (três) semanas de antecedência da data do casamento',
  'Auxílio pré-cerimônia conforme discriminado no orçamento enviado',
  'Penteado completo para NOIVA no dia do casamento, nos conformes estabelecidos na prévia',
  'Deslocamento para o dia do casamento.',
]
