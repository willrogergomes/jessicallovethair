import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listarCronogramas, type Cronograma } from '../lib/cronogramas'
import { dataBR } from '../lib/datas'

export default function Cronogramas() {
  const [lista, setLista] = useState<Cronograma[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    listarCronogramas().then(setLista).catch((e) => setErro(e.message))
  }, [])

  return (
    <section>
      <header className="titulo">
        <h1>Cronogramas</h1>
        <Link to="/cronogramas/novo" className="botao primario">
          + Novo cronograma
        </Link>
      </header>
      <p className="suave">Monte o passo a passo do dia da noiva ou do evento e gere o PDF para enviar.</p>
      {erro && <p className="erro">{erro}</p>}
      {lista && lista.length === 0 && <div className="cartao vazio">Nenhum cronograma ainda.</div>}
      <ul className="lista">
        {lista?.map((c) => (
          <li key={c.id}>
            <Link to={`/cronogramas/${c.id}`} className="cartao item">
              <div>
                <strong>{c.titulo}</strong>
                <small className="suave">{[dataBR(c.data), c.pessoas?.nome, c.local].filter(Boolean).join(' · ')}</small>
              </div>
              <span className="etiqueta">{c.itens.length} horários</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
