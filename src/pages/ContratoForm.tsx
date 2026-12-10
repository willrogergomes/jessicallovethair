import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { lerAjustes, type Ajustes } from '../lib/configuracoes'
import { SERVICOS_PADRAO, type DadosContrato } from '../lib/contrato/modelo'
import { lancamentosDaPessoa, pagamentosDoLancamento, pendencias, salvarContrato, tituloContrato } from '../lib/contratos'
import { dataBR, hojeISO } from '../lib/datas'
import { reais } from '../lib/dinheiro'
import type { Lancamento } from '../lib/financeiro'
import { baixarArquivo } from '../lib/pdfCronograma'
import { buscarPessoa, cronogramasDaPessoa, enderecoEvento, type Pessoa } from '../lib/pessoas'

const REGIAO_PADRAO = 'Curitiba-PR e região metropolitana'

/** Endereço completo da cliente, como no modelo (com complemento e CEP). */
function enderecoCompleto(p: Pessoa): string {
  const rua = p.logradouro ? [p.logradouro, p.numero && `nº ${p.numero}`, p.complemento].filter(Boolean).join(', ') : ''
  const cidade = p.cidade ? `${p.cidade}${p.uf ? `-${p.uf}` : ''}` : ''
  return [rua, p.bairro, cidade, p.cep && `CEP ${p.cep}`].filter(Boolean).join(', ')
}

export default function ContratoForm() {
  const [params] = useSearchParams()
  const pessoaId = params.get('pessoa')
  const navegar = useNavigate()
  const [pessoa, setPessoa] = useState<Pessoa | null>(null)
  const [ajustes, setAjustes] = useState<Ajustes | null>(null)
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([])
  const [lancId, setLancId] = useState('')
  const [data, setData] = useState('')
  const [local, setLocal] = useState('')
  const [horario, setHorario] = useState('')
  const [servicos, setServicos] = useState<string[]>(SERVICOS_PADRAO)
  const [acompanhantes, setAcompanhantes] = useState('')
  const [regiao, setRegiao] = useState(REGIAO_PADRAO)
  const [assinatura, setAssinatura] = useState(hojeISO())
  const [erro, setErro] = useState<string | null>(null)
  const [gerando, setGerando] = useState(false)
  const [pronto, setPronto] = useState<File | null>(null)

  useEffect(() => {
    if (!pessoaId) return
    Promise.all([buscarPessoa(pessoaId), lerAjustes(), lancamentosDaPessoa(pessoaId), cronogramasDaPessoa(pessoaId).catch(() => [])])
      .then(([p, a, ls, crs]) => {
        setPessoa(p)
        setAjustes(a)
        setLancamentos(ls)
        const l = ls[0]
        if (l) {
          setLancId(l.id)
          setData(l.data_evento ?? '')
        }
        const local = [p.evento_local_nome, p.evento_local_nome ? '' : enderecoEvento(p)].filter(Boolean).join('')
        setLocal(local)
        const comHora = crs.find((c) => c.hora)
        if (comHora?.hora) setHorario(comHora.hora.slice(0, 5))
        if (!l?.data_evento && crs[0]?.data) setData(crs[0].data)
      })
      .catch((e) => setErro(e.message))
  }, [pessoaId])

  const lancamento = lancamentos.find((l) => l.id === lancId) ?? null
  const pagamentos = useMemo(() => (lancamento ? pagamentosDoLancamento(lancamento) : null), [lancamento])
  const faltas = pessoa && ajustes ? pendencias(pessoa, ajustes, { lancamento, data, local, horario }) : []

  if (!pessoaId) return <p className="erro">Abra o contrato pelo cadastro da noiva.</p>
  if (!pessoa || !ajustes) return erro ? <p className="erro">{erro}</p> : <p className="suave">Carregando…</p>
  if (pessoa.tipo !== 'noiva') return <p className="erro">Por enquanto o contrato é só para noivas.</p>

  const alternar = (s: string) => setServicos((lista) => (lista.includes(s) ? lista.filter((x) => x !== s) : SERVICOS_PADRAO.filter((x) => x === s || lista.includes(x))))

  function montarDados(): DadosContrato {
    const a = ajustes!
    const p = pessoa!
    const pg = pagamentos ?? { sinal: null, parcelas: [], formaTotal: 'PIX' }
    return {
      titulo: tituloContrato(Number(assinatura.slice(0, 4))),
      papel: 'NOIVA',
      contratante: {
        nome: p.nome.trim(),
        nacionalidade: p.nacionalidade ?? '',
        estadoCivil: p.estado_civil ?? undefined,
        profissao: p.profissao ?? undefined,
        rg: p.rg ?? undefined,
        cpf: p.cpf ?? undefined,
        endereco: enderecoCompleto(p),
        email: p.email ?? undefined,
        telefone: p.telefone ?? undefined,
      },
      contratada: {
        nome: a.contratada_nome ?? '',
        nacionalidade: a.contratada_nacionalidade ?? '',
        estadoCivil: a.contratada_estado_civil ?? undefined,
        rg: a.contratada_rg ?? undefined,
        cpf: a.contratada_cpf ?? undefined,
        endereco: a.contratada_endereco ?? '',
        email: a.contratada_email ?? undefined,
        telefone: a.contratada_telefone ?? undefined,
      },
      evento: { data: data || null, local: local.trim(), horario: horario || null },
      servicos,
      acompanhantes,
      valorTotal: lancamento?.valor_total ?? 0,
      formaTotal: pg.formaTotal,
      sinal: pg.sinal,
      parcelas: pg.parcelas,
      saldoNaPrevia: true,
      chavePix: a.chave_pix ?? '',
      regiaoDeslocamento: regiao.trim() || REGIAO_PADRAO,
      enderecoEspaco: a.espaco_endereco ?? '',
      cidadeAssinatura: a.cidade_contrato ?? '',
      dataAssinatura: assinatura,
    }
  }

  async function gerar() {
    setErro(null)
    if (faltas.length && !window.confirm(`Ainda falta preencher: ${faltas.map((f) => f.texto).join(', ')}.\n\nGerar o contrato mesmo assim?`)) return
    setGerando(true)
    try {
      const dados = montarDados()
      const { gerarPdfContrato } = await import('../lib/contrato/pdf')
      const arquivo = await gerarPdfContrato(dados)
      await salvarContrato({ pessoa_id: pessoa!.id, lancamento_id: lancamento?.id ?? null, titulo: `Contrato ${dataBR(assinatura)}`, dados })
      baixarArquivo(arquivo)
      setPronto(arquivo)
    } catch (e) {
      setErro(`Não consegui gerar o contrato: ${(e as Error).message}`)
    } finally {
      setGerando(false)
    }
  }

  const podeCompartilhar = (f: File) => Boolean(navigator.canShare?.({ files: [f] }))
  const ajustesFaltando = faltas.filter((f) => f.onde === 'ajustes')
  const cadastroFaltando = faltas.filter((f) => f.onde === 'cadastro')

  return (
    <section>
      <header className="titulo">
        <h1>Contrato de {pessoa.nome.split(' ')[0]}</h1>
      </header>
      <div className="formulario">
        {(ajustesFaltando.length > 0 || cadastroFaltando.length > 0) && (
          <div className="cartao aviso">
            {ajustesFaltando.length > 0 && (
              <p>
                Nos <Link to="/ajustes">Ajustes</Link> falta: {ajustesFaltando.map((f) => f.texto).join(', ')}.
              </p>
            )}
            {cadastroFaltando.length > 0 && (
              <p>
                No <Link to={`/pessoas/${pessoa.id}`}>cadastro dela</Link> falta: {cadastroFaltando.map((f) => f.texto).join(', ')}.
              </p>
            )}
          </div>
        )}

        <fieldset>
          <legend>Valores (do financeiro)</legend>
          {lancamentos.length === 0 ? (
            <p className="pequeno">
              Ela ainda não tem lançamento no financeiro. <Link to="/financeiro/novo">Criar lançamento</Link>
            </p>
          ) : (
            <>
              {lancamentos.length > 1 && (
                <label>
                  Lançamento
                  <select value={lancId} onChange={(e) => setLancId(e.target.value)}>
                    {lancamentos.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.descricao} · {reais(l.valor_total)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {lancamento && pagamentos && (
                <ul className="resumo-contrato">
                  <li>
                    Total: <strong>{reais(lancamento.valor_total)}</strong> via {pagamentos.formaTotal}
                  </li>
                  {pagamentos.sinal && (
                    <li>
                      Sinal na assinatura: <strong>{reais(pagamentos.sinal.valor)}</strong> ({pagamentos.sinal.percentual}%)
                    </li>
                  )}
                  {pagamentos.parcelas.length > 0 && (
                    <li>
                      Saldo na prévia: <strong>{reais(pagamentos.parcelas.reduce((s, p) => s + p.valor, 0))}</strong>
                    </li>
                  )}
                </ul>
              )}
            </>
          )}
        </fieldset>

        <fieldset>
          <legend>Casamento</legend>
          <div className="linha">
            <label>
              Data
              <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </label>
            <label>
              Horário da cerimônia
              <input type="time" value={horario} onChange={(e) => setHorario(e.target.value)} />
            </label>
          </div>
          <label>
            Local
            <input value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Nome do local" />
          </label>
        </fieldset>

        <fieldset>
          <legend>Serviços contratados</legend>
          <div className="marcaveis">
            {SERVICOS_PADRAO.map((s) => (
              <label key={s} className="check marcavel">
                <input type="checkbox" checked={servicos.includes(s)} onChange={() => alternar(s)} />
                <span>{s}</span>
              </label>
            ))}
          </div>
          <label>
            Acompanhantes (quantidade e tipo)
            <textarea
              rows={2}
              value={acompanhantes}
              onChange={(e) => setAcompanhantes(e.target.value)}
              placeholder="Ex.: 3 madrinhas (penteado completo) e 1 mãe da noiva (semipreso)"
            />
            <small className="suave">Entra como um item logo depois do penteado da noiva. Deixe em branco se não houver.</small>
          </label>
        </fieldset>

        <fieldset>
          <legend>Outros dados</legend>
          <label>
            Deslocamento incluso para
            <input value={regiao} onChange={(e) => setRegiao(e.target.value)} />
          </label>
          <label>
            Data da assinatura
            <input type="date" value={assinatura} onChange={(e) => setAssinatura(e.target.value || hojeISO())} />
          </label>
        </fieldset>

        {erro && <p className="erro">{erro}</p>}
        {pronto && (
          <div className="cartao destaque item">
            <span>Contrato pronto e salvo na ficha dela.</span>
            <button type="button" onClick={() => baixarArquivo(pronto)}>
              Abrir PDF
            </button>
            {podeCompartilhar(pronto) && (
              <button type="button" className="whatsapp" onClick={() => navigator.share({ files: [pronto], title: pronto.name }).catch(() => {})}>
                Compartilhar
              </button>
            )}
          </div>
        )}
        <div className="acoes">
          <button type="button" onClick={() => navegar(`/pessoas/${pessoa.id}`)}>
            Voltar
          </button>
          <button type="button" className="primario" onClick={gerar} disabled={gerando}>
            {gerando ? 'Gerando…' : 'Gerar contrato'}
          </button>
        </div>
      </div>
    </section>
  )
}
