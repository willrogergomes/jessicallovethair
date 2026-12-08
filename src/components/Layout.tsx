import { NavLink, Outlet } from 'react-router-dom'
import { MENU } from '../lib/menu'
import { supabase } from '../lib/supabase'


function sair() {
  if (window.confirm('Sair do app?')) supabase.auth.signOut()
}

export default function Layout() {
  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca">
          <img src="/logo.svg" alt="" width={40} height={40} />
          <span>Jessica Llovet Hair</span>
        </div>
        <nav>
          {MENU.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === '/'}>
              <span className="icone" aria-hidden>{m.icone}</span>
              {m.label}
            </NavLink>
          ))}
        </nav>
        <button className="link sair" onClick={sair}>
          Sair
        </button>
        <small className="versao">Versão {__VERSAO__}</small>
      </aside>
      <header className="topo">
        <div className="marca">
          <img src="/logo.svg" alt="" width={32} height={32} />
          <span>Jessica Llovet Hair</span>
        </div>
        <button className="link" onClick={sair}>
          Sair
        </button>
      </header>
      <main className="conteudo">
        <Outlet />
      </main>
      <nav className="inferior">
        {MENU.slice(0, 5).map((m) => (
          <NavLink key={m.to} to={m.to} end={m.to === '/'}>
            <span className="icone" aria-hidden>{m.icone}</span>
            <small>{m.label}</small>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
