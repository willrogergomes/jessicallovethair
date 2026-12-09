import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { atendimentoVazio, buscarAtendimento, CATEGORIAS, excluirAtendimento, salvarAtendimento, STATUS, type AtendimentoInput, type Categoria, type Status } from '../lib/agenda'
import { listarCursos, type Curso } from '../lib/cursos'
import { hojeISO } from '../lib/datas'
import { listarPessoas, ROTULO_TIPO, type Pessoa } from '../lib/pessoas'
import CampoData from '../components/CampoData'

export default function AtendimentoForm() {
  const { id } = useParams()
  const [busca] = useSearchParams()
  const navegar = useNavigate()
  const [d, setD] = useState<AtendimentoInput>(() => ({ ...atendimentoVazio(busca.get('data') ?? hojeISO()), hora_inicio: busca.get('hora') }))
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [cursos, setCursos] = useState<Curso[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    listarPessoas().then(setPessoas).catch(() => {})
    listarCursos().then(setCursos).catch(() => {})
    if (id)
      buscarAtendimento(id)
        .then(({ id: _i, pessoas: _p, google_event_id: _g, ...resto }) => setD(resto))
        .catch((e) => setErro(e.message))
  }, [id])

  const voltar = () => navegar('/agenda')
  const campo = <K extends keyof AtendimentoInput>(k: K, v: AtendimentoInput[K]) => setD((x) => ({ ...x, [k]: v }))

  function escolherPessoa(pid: string) {
    const p = pessoas.find((x) => x.id === pid)
    setD((x) => ({ ...x, pessoa_id: pid || null, titulo: x.titulo || (p ? `${ROTULO_TIPO[p.tipo]} – ${p.nome.split(' ')[0]}` : '') }))
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    try {
      const aviso = await salvarAtendimento({ ...d, titulo: d.titulo.trim() }, id)
      if (aviso) window.alert(aviso)
      voltar()
    } catch (e) {
      setErro((e as Error).message)
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!id || !window.confirm('Excluir este atendimento?')) return
    const aviso = await excluirAtendimento(id)
    if (aviso) window.alert(aviso)
    voltar()
  }

  return (
    <section>
      <header className="titulo">
        <h1>{id ? 'Editar atendimento' : 'Novo atendimento'}</h1>
      </header>
      <form className="formulario" onSubmit={salvar}>
        <fieldset>
          <legend>Tipo</legend>
          <div className="chips">
            {(Object.keys(CATEGORIAS) as Categoria[]).map((c) => (
              <button type="button" key={c} className={d.categoria === c ? 'chip ativo' : 'chip'} onClick={() => campo('categoria', c)}>
                {CATEGORIAS[c]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Detalhes</legend>
          <div className="linha">
            <label>
              Cliente / aluna
              <select value={d.pessoa_id ?? ''} onChange={(e) => escolherPessoa(e.target.value)}>
                <option value="">—</option>
                {pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} ({ROTULO_TIPO[p.tipo]})
                  </option>
                ))}
              </select>
            </label>
            {d.categoria === 'curso' && (
              <label>
                Curso
                <select value={d.curso_id ?? ''} onChange={(e) => campo('curso_id', e.target.value || null)}>
                  <option value="">—</option>
                  {cursos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <label>
            Título *
            <input required value={d.titulo} onChange={(e) => campo('titulo', e.target.value)} placeholder="Ex.: Noiva Ana – casamento" />
          </label>
          <div className="linha">
            <label>
              Data *
              <CampoData required value={d.data} onChange={(e) => campo('data', e.target.value)} />
            </label>
            <label>
              Início
              <input type="time" value={d.hora_inicio?.slice(0, 5) ?? ''} onChange={(e) => campo('hora_inicio', e.target.value || null)} />
            </label>
            <label>
              Fim
              <input type="time" value={d.hora_fim?.slice(0, 5) ?? ''} onChange={(e) => campo('hora_fim', e.target.value || null)} />
            </label>
          </div>
          <label>
            Local
            <input value={d.local ?? ''} onChange={(e) => campo('local', e.target.value || null)} placeholder="Endereço, salão, igreja…" />
          </label>
          {id && (
            <div className="chips">
              {(Object.keys(STATUS) as Status[]).map((s) => (
                <button type="button" key={s} className={d.status === s ? 'chip ativo' : 'chip'} onClick={() => campo('status', s)}>
                  {STATUS[s]}
                </button>
              ))}
            </div>
          )}
          <label>
            Observações
            <textarea rows={3} value={d.observacoes ?? ''} onChange={(e) => campo('observacoes', e.target.value || null)} />
          </label>
        </fieldset>
        {erro && <p className="erro">{erro}</p>}
        <div className="acoes">
          {id && (
            <button type="button" className="perigo" onClick={excluir}>
              Excluir
            </button>
          )}
          <button type="button" onClick={voltar}>
            Cancelar
          </button>
          <button className="primario" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </section>
  )
}
