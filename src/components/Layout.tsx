import { NavLink, Outlet } from 'react-router-dom'
import { MENU } from '../lib/menu'
import { supabase } from '../lib/supabase'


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
        <button className="link sair" onClick={() => supabase.auth.signOut()}>
          Sair
        </button>
      </aside>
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
