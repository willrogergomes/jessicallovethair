import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listarPessoas, ROTULO_TIPO, TIPOS, type Pessoa, type TipoPessoa } from '../lib/pessoas'

const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Pessoas() {
  const [pessoas, setPessoas] = useState<Pessoa[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<TipoPessoa | 'todos'>('todos')

  useEffect(() => {
    listarPessoas().then(setPessoas).catch((e) => setErro(e.message))
  }, [])

  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim())
    const termoDigitos = busca.replace(/\D/g, '')
    return (pessoas ?? []).filter(
      (p) =>
        (filtro === 'todos' || p.tipo === filtro) &&
        (!termo ||
          normalizar(p.nome).includes(termo) ||
          (termoDigitos && (p.cpf ?? '').replace(/\D/g, '').includes(termoDigitos)) ||
          (termoDigitos && (p.telefone ?? '').replace(/\D/g, '').includes(termoDigitos))),
    )
  }, [pessoas, busca, filtro])

  return (
    <section>
      <header className="titulo">
        <h1>Cadastros</h1>
        <Link to="/pessoas/nova" className="botao primario">
          + Novo cadastro
        </Link>
      </header>

      <input
        type="search"
        placeholder="Buscar por nome, CPF ou telefone"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />
      <div className="chips" role="group" aria-label="Filtrar por tipo">
        {(['todos', ...TIPOS] as const).map((t) => (
          <button key={t} className={filtro === t ? 'chip ativo' : 'chip'} onClick={() => setFiltro(t)}>
            {t === 'todos' ? 'Todos' : ROTULO_TIPO[t]}
          </button>
        ))}
      </div>

      {erro && <p className="erro">{erro}</p>}
      {!pessoas && !erro && <p className="suave">Carregando…</p>}
      {pessoas && visiveis.length === 0 && (
        <div className="cartao vazio">{pessoas.length === 0 ? 'Nenhum cadastro ainda.' : 'Nada encontrado.'}</div>
      )}

      <ul className="lista">
        {visiveis.map((p) => (
          <li key={p.id}>
            <Link to={`/pessoas/${p.id}`} className="cartao item">
              <div>
                <strong>{p.nome}</strong>
                <small className="suave">{[p.telefone, p.cidade].filter(Boolean).join(' · ')}</small>
              </div>
              <span className={`etiqueta ${p.tipo}`}>{ROTULO_TIPO[p.tipo]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
