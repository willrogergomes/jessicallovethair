import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CATEGORIAS, listarAtendimentos, STATUS, type Atendimento } from '../lib/agenda'
import { dataCurta, hojeISO, hora, paraISO } from '../lib/datas'

const nomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
const DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export default function Agenda() {
  const hoje = hojeISO()
  const [mes, setMes] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [dia, setDia] = useState(hoje)
  const [itens, setItens] = useState<Atendimento[]>([])
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    const de = paraISO(mes)
    const ate = paraISO(new Date(mes.getFullYear(), mes.getMonth() + 1, 0))
    listarAtendimentos(de, ate).then(setItens).catch((e) => setErro(e.message))
  }, [mes])

  const porDia = useMemo(() => {
    const m = new Map<string, Atendimento[]>()
    for (const a of itens) m.set(a.data, [...(m.get(a.data) ?? []), a])
    return m
  }, [itens])

  const celulas = useMemo(() => {
    const inicio = mes.getDay()
    const dias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
    return [...Array(inicio).fill(null), ...Array.from({ length: dias }, (_, i) => paraISO(new Date(mes.getFullYear(), mes.getMonth(), i + 1)))]
  }, [mes])

  const mudarMes = (delta: number) => {
    const novo = new Date(mes.getFullYear(), mes.getMonth() + delta, 1)
    setMes(novo)
    setDia(paraISO(novo))
  }

  const doDia = porDia.get(dia) ?? []

  return (
    <section>
      <header className="titulo">
        <h1>Agenda</h1>
        <Link to={`/agenda/novo?data=${dia}`} className="botao primario">
          + Novo atendimento
        </Link>
      </header>
      {erro && <p className="erro">{erro}</p>}

      <div className="agenda">
        <div className="cartao calendario">
          <div className="navegar-mes">
            <button onClick={() => mudarMes(-1)} aria-label="Mês anterior">‹</button>
            <strong>{nomeMes.format(mes)}</strong>
            <button onClick={() => mudarMes(1)} aria-label="Próximo mês">›</button>
          </div>
          <div className="grade-mes">
            {DIAS.map((d, i) => (
              <span key={i} className="cab">{d}</span>
            ))}
            {celulas.map((iso, i) =>
              iso ? (
                <button
                  key={iso}
                  className={['dia', iso === dia && 'sel', iso === hoje && 'hoje', porDia.has(iso) && 'tem'].filter(Boolean).join(' ')}
                  onClick={() => setDia(iso)}
                >
                  {Number(iso.slice(8))}
                  {porDia.has(iso) && <i>{porDia.get(iso)!.filter((a) => a.status !== 'cancelado').length || ''}</i>}
                </button>
              ) : (
                <span key={`v${i}`} />
              ),
            )}
          </div>
        </div>

        <div>
          <h2 className="dia-titulo">{dataCurta(dia)}</h2>
          {doDia.length === 0 && <div className="cartao vazio">Nada marcado neste dia.</div>}
          <ul className="lista">
            {doDia.map((a) => (
              <li key={a.id}>
                <Link to={`/agenda/${a.id}`} className={`cartao item ${a.status}`}>
                  <div>
                    <strong>
                      {hora(a.hora_inicio) && <span className="hora">{hora(a.hora_inicio)}{a.hora_fim ? `–${hora(a.hora_fim)}` : ''}</span>} {a.titulo}
                    </strong>
                    <small className="suave">{[a.pessoas?.nome, a.local].filter(Boolean).join(' · ')}</small>
                  </div>
                  <span className={`etiqueta ${a.categoria === 'curso' ? 'aluna' : a.status === 'cancelado' ? 'outro' : ''}`}>
                    {a.status === 'agendado' ? CATEGORIAS[a.categoria] : STATUS[a.status]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
