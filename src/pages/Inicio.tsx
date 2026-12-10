import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listarAtendimentos, type Atendimento } from '../lib/agenda'
import { dataBR, dataCurta, hojeISO, hora, paraISO } from '../lib/datas'
import { reais } from '../lib/dinheiro'
import { parcelasEmAberto, type ParcelaComLancamento } from '../lib/financeiro'
import { MENU } from '../lib/menu'

export default function Inicio() {
  const hoje = hojeISO()
  const [em7] = useState(() => paraISO(new Date(Date.now() + 7 * 86400000)))
  const [proximos, setProximos] = useState<Atendimento[]>([])
  const [receber, setReceber] = useState<ParcelaComLancamento[]>([])

  useEffect(() => {
    listarAtendimentos(hoje, em7).then((a) => setProximos(a.filter((x) => x.status === 'agendado'))).catch(() => {})
    parcelasEmAberto(em7).then(setReceber).catch(() => {})
  }, [hoje, em7])

  return (
    <section>
      <h1 className="assinatura">Olá, Jéssica</h1>
      <p className="suave">O que vamos organizar hoje?</p>

      <div className="painel">
        <div>
          <h2>Próximos 7 dias</h2>
          {proximos.length === 0 && <div className="cartao vazio">Nenhum atendimento marcado.</div>}
          <ul className="lista">
            {proximos.map((a) => (
              <li key={a.id}>
                <Link to={`/agenda/${a.id}`} className="cartao item">
                  <div>
                    <strong>{a.titulo}</strong>
                    <small className="suave">{[dataCurta(a.data), hora(a.hora_inicio), a.local].filter(Boolean).join(' · ')}</small>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>A receber até {dataBR(em7).slice(0, 5)}</h2>
          {receber.length === 0 && <div className="cartao vazio">Nada pendente.</div>}
          <ul className="lista">
            {receber.map((p) => (
              <li key={p.id}>
                <Link to="/financeiro" className="cartao item">
                  <div>
                    <strong>{p.lancamentos.pessoas?.nome ?? p.lancamentos.descricao}</strong>
                    <small className={p.vencimento < hoje ? 'alerta' : 'suave'}>{p.vencimento < hoje ? `atrasada desde ${dataBR(p.vencimento)}` : dataBR(p.vencimento)}</small>
                  </div>
                  <strong>{reais(p.valor)}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grade">
        {MENU.slice(1).map((m) => (
          <Link key={m.to} to={m.to} className="cartao atalho">
            <span className="icone grande" aria-hidden>{m.icone}</span>
            {m.label}
          </Link>
        ))}
      </div>
      <p className="versao">Versão {__VERSAO__}</p>
    </section>
  )
}
