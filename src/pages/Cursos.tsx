import { useEffect, useState, type FormEvent } from 'react'
import { cursoVazio, excluirCurso, listarCursos, salvarCurso, type Curso, type CursoInput } from '../lib/cursos'
import { lerValor, reais, valorCampo } from '../lib/dinheiro'

export default function Cursos() {
  const [cursos, setCursos] = useState<Curso[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [editando, setEditando] = useState<{ id?: string; dados: CursoInput } | null>(null)

  const carregar = () => listarCursos().then(setCursos).catch((e) => setErro(e.message))
  useEffect(() => {
    carregar()
  }, [])

  return (
    <section>
      <header className="titulo">
        <h1>Cursos</h1>
        {!editando && (
          <button className="primario" onClick={() => setEditando({ dados: cursoVazio })}>
            + Novo curso
          </button>
        )}
      </header>
      {erro && <p className="erro">{erro}</p>}

      {editando && (
        <CursoForm
          inicial={editando.dados}
          id={editando.id}
          aoFechar={(salvou) => {
            setEditando(null)
            if (salvou) carregar()
          }}
        />
      )}

      {cursos && cursos.length === 0 && !editando && <div className="cartao vazio">Nenhum curso cadastrado ainda.</div>}
      <ul className="lista">
        {cursos?.map((c) => (
          <li key={c.id}>
            <button className="cartao item largura" onClick={() => setEditando({ id: c.id, dados: semId(c) })}>
              <div>
                <strong>{c.nome}</strong>
                <small className="suave">
                  {[c.carga_horaria ? `${c.carga_horaria}h` : null, c.vagas ? `${c.vagas} vagas` : null].filter(Boolean).join(' · ')}
                </small>
              </div>
              <div className="direita">
                <strong>{reais(c.valor)}</strong>
                {!c.ativo && <span className="etiqueta outro">Inativo</span>}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

const semId = ({ id: _id, ...resto }: Curso): CursoInput => resto

function CursoForm({ inicial, id, aoFechar }: { inicial: CursoInput; id?: string; aoFechar: (salvou: boolean) => void }) {
  const [d, setD] = useState(inicial)
  const [valor, setValor] = useState(valorCampo(inicial.valor))
  const [custo, setCusto] = useState(valorCampo(inicial.custo_material))
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const v = lerValor(valor)
  const c = lerValor(custo)
  const vagas = d.vagas ?? 0

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    try {
      await salvarCurso({ ...d, nome: d.nome.trim(), valor: v, custo_material: c }, id)
      aoFechar(true)
    } catch (e) {
      setErro((e as Error).message)
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!id || !window.confirm(`Excluir o curso ${d.nome}?`)) return
    try {
      await excluirCurso(id)
      aoFechar(true)
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  return (
    <form className="formulario cartao destaque" onSubmit={salvar}>
      <label>
        Nome do curso *
        <input required value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} />
      </label>
      <label>
        Descrição
        <textarea rows={2} value={d.descricao ?? ''} onChange={(e) => setD({ ...d, descricao: e.target.value || null })} />
      </label>
      <div className="linha">
        <label>
          Valor por aluna (R$)
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
        </label>
        <label>
          Material por aluna (R$)
          <input inputMode="decimal" value={custo} onChange={(e) => setCusto(e.target.value)} placeholder="0,00" />
        </label>
      </div>
      <div className="linha">
        <label>
          Carga horária (h)
          <input inputMode="decimal" value={d.carga_horaria ?? ''} onChange={(e) => setD({ ...d, carga_horaria: e.target.value ? lerValor(e.target.value) : null })} />
        </label>
        <label>
          Vagas por turma
          <input inputMode="numeric" value={d.vagas ?? ''} onChange={(e) => setD({ ...d, vagas: Number(e.target.value.replace(/\D/g, '')) || null })} />
        </label>
      </div>

      <div className="calculo">
        <div>
          <small>Lucro por aluna</small>
          <strong>{reais(v - c)}</strong>
        </div>
        <div>
          <small>Turma cheia ({vagas || '–'} alunas)</small>
          <strong>{vagas ? reais(v * vagas) : '–'}</strong>
        </div>
        <div>
          <small>Lucro da turma cheia</small>
          <strong>{vagas ? reais((v - c) * vagas) : '–'}</strong>
        </div>
      </div>

      <label className="check">
        <input type="checkbox" checked={d.ativo} onChange={(e) => setD({ ...d, ativo: e.target.checked })} /> Curso ativo
      </label>

      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        {id && (
          <button type="button" className="perigo" onClick={excluir}>
            Excluir
          </button>
        )}
        <button type="button" onClick={() => aoFechar(false)}>
          Cancelar
        </button>
        <button className="primario" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </form>
  )
}
