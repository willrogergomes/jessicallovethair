import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.tsx'
import { useAuth } from './lib/auth.tsx'
import { supabaseConfigurado } from './lib/supabase.ts'
import Agenda from './pages/Agenda.tsx'
import AtendimentoForm from './pages/AtendimentoForm.tsx'
import CronogramaForm from './pages/CronogramaForm.tsx'
import Cronogramas from './pages/Cronogramas.tsx'
import Cursos from './pages/Cursos.tsx'
import Ajustes from './pages/Ajustes'
import ContratoForm from './pages/ContratoForm'
import Deslocamento from './pages/Deslocamento.tsx'
import Financeiro from './pages/Financeiro.tsx'
import Inicio from './pages/Inicio.tsx'
import LancamentoForm from './pages/LancamentoForm.tsx'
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
        <Route path="financeiro" element={<Financeiro />} />
        <Route path="financeiro/novo" element={<LancamentoForm />} />
        <Route path="financeiro/:id" element={<LancamentoForm />} />
        <Route path="cursos" element={<Cursos />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="agenda/novo" element={<AtendimentoForm />} />
        <Route path="agenda/:id" element={<AtendimentoForm />} />
        <Route path="cronogramas" element={<Cronogramas />} />
        <Route path="cronogramas/novo" element={<CronogramaForm />} />
        <Route path="cronogramas/:id" element={<CronogramaForm />} />
        <Route path="deslocamento" element={<Deslocamento />} />
        <Route path="contratos/novo" element={<ContratoForm />} />
        <Route path="ajustes" element={<Ajustes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
