import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { listarCursos, type Curso } from '../lib/cursos'
import { hojeISO, somarMeses } from '../lib/datas'
import { lerValor, reais, valorCampo } from '../lib/dinheiro'
import { buscarLancamento, excluirLancamento, FORMAS, gerarParcelas, parcelasAteEvento, salvarLancamento, type Forma, type Parcela } from '../lib/financeiro'
import { listarPessoas, ROTULO_TIPO, type Pessoa } from '../lib/pessoas'
import CampoData from '../components/CampoData'

export default function LancamentoForm() {
  const { id } = useParams()
  const navegar = useNavigate()
  const hoje = hojeISO()

  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [cursos, setCursos] = useState<Curso[]>([])
  const [pessoaId, setPessoaId] = useState('')
  const [cursoId, setCursoId] = useState('')
  const [descricao, setDescricao] = useState('')
  const [dataEvento, setDataEvento] = useState('')
  const [valor, setValor] = useState('')
  const [desconto, setDesconto] = useState('')
  const [observacoes, setObservacoes] = useState('')

  const [sinal, setSinal] = useState('')
  const [dataSinal, setDataSinal] = useState(hoje)
  const [formaSinal, setFormaSinal] = useState<Forma>('pix')
  const [sinalPago, setSinalPago] = useState(true)
  const [nParcelas, setNParcelas] = useState('1')
  const [primeiro, setPrimeiro] = useState(somarMeses(hoje, 1))
  const [forma, setForma] = useState<Forma>('pix')
  const [parcelas, setParcelas] = useState<Parcela[]>([])

  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    listarPessoas().then(setPessoas).catch(() => {})
    listarCursos().then(setCursos).catch(() => {})
    if (!id) return
    buscarLancamento(id)
      .then((l) => {
        setPessoaId(l.pessoa_id ?? '')
        setCursoId(l.curso_id ?? '')
        setDescricao(l.descricao)
        setDataEvento(l.data_evento ?? '')
        setValor(valorCampo(l.valor_bruto))
        setDesconto(valorCampo(l.desconto))
        setObservacoes(l.observacoes ?? '')
        setParcelas(l.parcelas)
      })
      .catch((e) => setErro(e.message))
  }, [id])

  const total = Math.max(lerValor(valor) - lerValor(desconto), 0)
  const soma = useMemo(() => Math.round(parcelas.reduce((s, p) => s + p.valor, 0) * 100) / 100, [parcelas])
  const diferenca = Math.round((total - soma) * 100) / 100

  function escolherCurso(idCurso: string) {
    setCursoId(idCurso)
    const c = cursos.find((x) => x.id === idCurso)
    if (c) {
      if (!descricao) setDescricao(`Curso: ${c.nome}`)
      if (!valor) setValor(valorCampo(c.valor))
    }
  }

  function escolherPessoa(idPessoa: string) {
    setPessoaId(idPessoa)
    const p = pessoas.find((x) => x.id === idPessoa)
    if (p && !descricao && p.tipo !== 'aluna') setDescricao(`Penteado ${ROTULO_TIPO[p.tipo].toLowerCase()} – ${p.nome.split(' ')[0]}`)
  }

  function ateOEvento() {
    if (dataEvento) setNParcelas(String(parcelasAteEvento(primeiro, dataEvento)))
  }

  function gerar() {
    setParcelas(
      gerarParcelas({
        total,
        sinal: lerValor(sinal),
        dataSinal,
        formaSinal,
        sinalPago,
        parcelas: Math.min(Math.max(Math.trunc(Number(nParcelas)) || 1, 1), 60),
        primeiroVencimento: primeiro,
        forma,
        dataEvento: dataEvento || null,
      }),
    )
  }

  const mudarParcela = (i: number, campos: Partial<Parcela>) => setParcelas((ps) => ps.map((p, j) => (j === i ? { ...p, ...campos } : p)))

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    if (!parcelas.length) return setErro('Gere ou adicione as parcelas antes de salvar.')
    if (diferenca !== 0) return setErro(`A soma das parcelas (${reais(soma)}) precisa ser igual ao total (${reais(total)}).`)
    if (parcelas.some((p) => p.valor <= 0)) return setErro('Todas as parcelas precisam ter valor.')
    setSalvando(true)
    try {
      await salvarLancamento(
        {
          id,
          pessoa_id: pessoaId || null,
          curso_id: cursoId || null,
          atendimento_id: null,
          descricao: descricao.trim(),
          data_evento: dataEvento || null,
          valor_bruto: lerValor(valor),
          desconto: lerValor(desconto),
          observacoes: observacoes || null,
        },
        parcelas,
      )
      navegar('/financeiro')
    } catch (e) {
      setErro((e as Error).message)
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!id || !window.confirm('Excluir este lançamento e todas as parcelas?')) return
    await excluirLancamento(id)
    navegar('/financeiro')
  }

  return (
    <section>
      <header className="titulo">
        <h1>{id ? 'Editar lançamento' : 'Novo lançamento'}</h1>
      </header>
      <form className="formulario" onSubmit={salvar}>
        <fieldset>
          <legend>O que foi acertado</legend>
          <div className="linha">
            <label>
              Cliente / aluna
              <select value={pessoaId} onChange={(e) => escolherPessoa(e.target.value)}>
                <option value="">—</option>
                {pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} ({ROTULO_TIPO[p.tipo]})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Curso (opcional)
              <select value={cursoId} onChange={(e) => escolherCurso(e.target.value)}>
                <option value="">—</option>
                {cursos.filter((c) => c.ativo || c.id === cursoId).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} – {reais(c.valor)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Descrição *
            <input required value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Penteado noiva + teste" />
          </label>
          <div className="linha">
            <label>
              Data do evento / curso
              <CampoData value={dataEvento} onChange={(e) => setDataEvento(e.target.value)} />
            </label>
            <label>
              Valor (R$) *
              <input required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
            </label>
            <label>
              Desconto (R$)
              <input inputMode="decimal" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="0,00" />
            </label>
          </div>
          <p className="total">
            Total acertado: <strong>{reais(total)}</strong>
          </p>
        </fieldset>

        <fieldset>
          <legend>Forma de pagamento</legend>
          <div className="linha">
            <label>
              Sinal / entrada (R$)
              <input inputMode="decimal" value={sinal} onChange={(e) => setSinal(e.target.value)} placeholder="0,00" />
            </label>
            <label>
              Data do sinal
              <CampoData value={dataSinal} onChange={(e) => setDataSinal(e.target.value)} />
            </label>
            <label>
              Forma do sinal
              <SelectForma valor={formaSinal} aoMudar={setFormaSinal} />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={sinalPago} onChange={(e) => setSinalPago(e.target.checked)} /> Sinal já recebido
          </label>
          <div className="linha">
            <label>
              Nº de parcelas do restante
              <input inputMode="numeric" value={nParcelas} onChange={(e) => setNParcelas(e.target.value.replace(/\D/g, '').slice(0, 2))} onBlur={() => !nParcelas && setNParcelas('1')} />
            </label>
            <label>
              1º vencimento
              <CampoData value={primeiro} onChange={(e) => setPrimeiro(e.target.value)} />
            </label>
            <label>
              Forma das parcelas
              <SelectForma valor={forma} aoMudar={setForma} />
            </label>
          </div>
          <div className="acoes esquerda">
            {dataEvento && (
              <button type="button" onClick={ateOEvento}>
                Parcelar mensalmente até o evento
              </button>
            )}
            <button type="button" className="primario" onClick={gerar} disabled={!total}>
              Gerar parcelas
            </button>
          </div>
        </fieldset>

        {parcelas.length > 0 && (
          <fieldset>
            <legend>Parcelas</legend>
            <div className="parcelas">
              {parcelas.map((p, i) => (
                <div key={i} className="parcela">
                  <span className="num">{i + 1}</span>
                  <input aria-label="Valor" className="valor" inputMode="decimal" defaultValue={valorCampo(p.valor)} key={`${i}-${p.valor}`} onBlur={(e) => mudarParcela(i, { valor: lerValor(e.target.value) })} />
                  <input aria-label="Vencimento" type="date" value={p.vencimento} onChange={(e) => mudarParcela(i, { vencimento: e.target.value })} />
                  <SelectForma valor={p.forma} aoMudar={(f) => mudarParcela(i, { forma: f })} />
                  <label className="check pequeno">
                    <input type="checkbox" checked={Boolean(p.pago_em)} onChange={(e) => mudarParcela(i, { pago_em: e.target.checked ? hoje : null })} /> pago
                  </label>
                  <button type="button" className="link" aria-label="Remover parcela" onClick={() => setParcelas((ps) => ps.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <div className="acoes esquerda">
              <button type="button" onClick={() => setParcelas((ps) => [...ps, { valor: diferenca > 0 ? diferenca : 0, vencimento: ps.at(-1)?.vencimento ?? hoje, forma, pago_em: null, observacao: null }])}>
                + Parcela
              </button>
              <span className={diferenca ? 'alerta' : 'ok'}>
                Soma {reais(soma)} {diferenca > 0 ? `(faltam ${reais(diferenca)})` : diferenca < 0 ? `(passou ${reais(-diferenca)})` : '✓ confere com o total'}
              </span>
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend>Observações</legend>
          <textarea rows={3} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
        </fieldset>

        {erro && <p className="erro">{erro}</p>}
        <div className="acoes">
          {id && (
            <button type="button" className="perigo" onClick={excluir}>
              Excluir
            </button>
          )}
          <button type="button" onClick={() => navegar('/financeiro')}>
            Cancelar
          </button>
          <button className="primario" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </section>
  )
}

function SelectForma({ valor, aoMudar }: { valor: Forma; aoMudar: (f: Forma) => void }) {
  return (
    <select value={valor} onChange={(e) => aoMudar(e.target.value as Forma)}>
      {Object.entries(FORMAS).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  )
}
