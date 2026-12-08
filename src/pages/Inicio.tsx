import { Link } from 'react-router-dom'
import { MENU } from '../lib/menu'

export default function Inicio() {
  return (
    <section>
      <h1>Olá, Jessica</h1>
      <p className="suave">O que vamos organizar hoje?</p>
      <div className="grade">
        {MENU.slice(1).map((m) => (
          <Link key={m.to} to={m.to} className="cartao atalho">
            <span className="icone grande" aria-hidden>{m.icone}</span>
            {m.label}
          </Link>
        ))}
      </div>
    </section>
  )
}
