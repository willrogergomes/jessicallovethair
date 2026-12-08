import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.tsx'
import { useAuth } from './lib/auth.tsx'
import { supabaseConfigurado } from './lib/supabase.ts'
import EmBreve from './pages/EmBreve.tsx'
import Inicio from './pages/Inicio.tsx'
import Login from './pages/Login.tsx'
import PessoaForm from './pages/PessoaForm.tsx'
import Pessoas from './pages/Pessoas.tsx'

export default function App() {
  const { session, carregando } = useAuth()

  if (!supabaseConfigurado) {
    return (
      <main className="centro">
        <div className="cartao">
          <h1>Configuração pendente</h1>
          <p>
            Defina <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> (veja o README).
          </p>
        </div>
      </main>
    )
  }

  if (carregando) return <main className="centro">Carregando…</main>
  if (!session) return <Login />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="pessoas" element={<Pessoas />} />
        <Route path="pessoas/nova" element={<PessoaForm />} />
        <Route path="pessoas/:id" element={<PessoaForm />} />
        <Route path="financeiro" element={<EmBreve titulo="Financeiro" />} />
        <Route path="agenda" element={<EmBreve titulo="Agenda" />} />
        <Route path="cronogramas" element={<EmBreve titulo="Cronogramas" />} />
        <Route path="deslocamento" element={<EmBreve titulo="Deslocamento" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
