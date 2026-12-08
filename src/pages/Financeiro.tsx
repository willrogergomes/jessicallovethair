import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { dataBR, hojeISO, paraISO } from '../lib/datas'
import { reais } from '../lib/dinheiro'
import { FORMAS, listarLancamentos, marcarPago, parcelasEmAberto, parcelasEntre, resumo, type Lancamento, type ParcelaComLancamento } from '../lib/financeiro'

const nomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

export default function Financeiro() {
  const [mes, setMes] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [doMes, setDoMes] = useState<ParcelaComLancamento[]>([])
  const [atrasadas, setAtrasadas] = useState<ParcelaComLancamento[]>([])
  const [lancamentos, setLancamentos] = useState<Lancamento[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const hoje = hojeISO()

  const carregar = useCallback(async () => {
    try {
      const de = paraISO(mes)
      const ate = paraISO(new Date(mes.getFullYear(), mes.getMonth() + 1, 0))
      const ontem = paraISO(new Date(Date.now() - 86400000))
      const [a, b, c] = await Promise.all([parcelasEntre(de, ate), parcelasEmAberto(ontem), listarLancamentos()])
      setDoMes(a)
      setAtrasadas(b)
      setLancamentos(c)
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [mes])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function alternarPago(p: ParcelaComLancamento) {
    await marcarPago(p.id, p.pago_em ? null : hoje)
    carregar()
  }

  const r = resumo(doMes, hoje)
  const totalAtrasado = atrasadas.reduce((s, p) => s + p.valor, 0)
  const mudarMes = (delta: number) => setMes((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1))

  return (
    <section>
      <header className="titulo">
        <h1>Financeiro</h1>
        <Link to="/financeiro/novo" className="botao primario">
          + Novo lançamento
        </Link>
      </header>
      {erro && <p className="erro">{erro}</p>}

      <div className="navegar-mes">
        <button onClick={() => mudarMes(-1)} aria-label="Mês anterior">‹</button>
        <strong>{nomeMes.format(mes)}</strong>
        <button onClick={() => mudarMes(1)} aria-label="Próximo mês">›</button>
      </div>

      <div className="indicadores">
        <div className="cartao">
          <small>Recebido no mês</small>
          <strong className="ok">{reais(r.pago)}</strong>
        </div>
        <div className="cartao">
          <small>A receber no mês</small>
          <strong>{reais(r.aberto)}</strong>
        </div>
        <div className="cartao">
          <small>Em atraso (total)</small>
          <strong className={totalAtrasado ? 'alerta' : ''}>{reais(totalAtrasado)}</strong>
        </div>
      </div>

      {atrasadas.length > 0 && (
        <>
          <h2>Em atraso</h2>
          <ListaParcelas parcelas={atrasadas} hoje={hoje} aoAlternar={alternarPago} />
        </>
      )}

      <h2>Vencimentos do mês</h2>
      {doMes.length === 0 ? <div className="cartao vazio">Nenhuma parcela neste mês.</div> : <ListaParcelas parcelas={doMes} hoje={hoje} aoAlternar={alternarPago} />}

      <h2>Lançamentos</h2>
      {lancamentos && lancamentos.length === 0 && <div className="cartao vazio">Nenhum lançamento ainda.</div>}
      <ul className="lista">
        {lancamentos?.map((l) => {
          const s = resumo(l.parcelas, hoje)
          const pct = l.valor_total ? Math.round((s.pago / l.valor_total) * 100) : 100
          return (
            <li key={l.id}>
              <Link to={`/financeiro/${l.id}`} className="cartao item">
                <div>
                  <strong>{l.descricao}</strong>
                  <small className="suave">
                    {[l.pessoas?.nome, l.data_evento ? `evento ${dataBR(l.data_evento)}` : null, `${l.parcelas.length}x`].filter(Boolean).join(' · ')}
                  </small>
                  <div className="barra" aria-label={`${pct}% pago`}>
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="direita">
                  <strong>{reais(l.valor_total)}</strong>
                  <small className={s.atrasado ? 'alerta' : 'suave'}>{s.aberto ? `falta ${reais(s.aberto)}` : 'quitado'}</small>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ListaParcelas({ parcelas, hoje, aoAlternar }: { parcelas: ParcelaComLancamento[]; hoje: string; aoAlternar: (p: ParcelaComLancamento) => void }) {
  return (
    <ul className="lista">
      {parcelas.map((p) => {
        const atrasada = !p.pago_em && p.vencimento < hoje
        return (
          <li key={p.id} className="cartao item">
            <label className="check">
              <input type="checkbox" checked={Boolean(p.pago_em)} onChange={() => aoAlternar(p)} aria-label="Marcar como pago" />
              <div>
                <strong>{p.lancamentos.pessoas?.nome ?? p.lancamentos.descricao}</strong>
                <small className={atrasada ? 'alerta' : 'suave'}>
                  {dataBR(p.vencimento)} · {FORMAS[p.forma]} · {p.observacao ?? `parcela ${p.numero}`}
                  {p.pago_em ? ` · pago em ${dataBR(p.pago_em)}` : ''}
                </small>
              </div>
            </label>
            <strong className={p.pago_em ? 'ok' : atrasada ? 'alerta' : ''}>{reais(p.valor)}</strong>
          </li>
        )
      })}
    </ul>
  )
}
