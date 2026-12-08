import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { MENU } from '../lib/menu'
import { sairDoApp } from '../lib/sair'

export default function Layout() {
  // Confirmação dentro do app (o window.confirm pode ser bloqueado no app instalado)
  const [confirmando, setConfirmando] = useState(false)
  const [saindo, setSaindo] = useState(false)

  async function sair() {
    setSaindo(true)
    await sairDoApp()
  }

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
        <button className="link sair" onClick={() => setConfirmando(true)}>
          Sair
        </button>
        <small className="versao">Versão {__VERSAO__}</small>
      </aside>
      <header className="topo">
        <div className="marca">
          <img src="/logo.svg" alt="" width={32} height={32} />
          <span>Jessica Llovet Hair</span>
        </div>
        <button className="link" onClick={() => setConfirmando(true)}>
          Sair
        </button>
      </header>
      {confirmando && (
        <div className="fundo-modal" role="dialog" aria-modal="true" aria-labelledby="titulo-sair" onClick={() => !saindo && setConfirmando(false)}>
          <div className="cartao modal" onClick={(e) => e.stopPropagation()}>
            <strong id="titulo-sair">Sair do app?</strong>
            <p className="suave">Você vai precisar do e-mail e da senha para entrar de novo.</p>
            <div className="acoes">
              <button type="button" onClick={() => setConfirmando(false)} disabled={saindo}>
                Cancelar
              </button>
              <button type="button" className="primario" onClick={sair} disabled={saindo}>
                {saindo ? 'Saindo…' : 'Sair'}
              </button>
            </div>
          </div>
        </div>
      )}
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
