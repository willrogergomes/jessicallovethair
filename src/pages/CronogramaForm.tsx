import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { buscarCronograma, cronogramaVazio, excluirCronograma, MODELO_NOIVA, ordenarItens, salvarCronograma, type CronogramaInput, type ItemCronograma } from '../lib/cronogramas'
import { baixarPdfCronograma } from '../lib/pdfCronograma'
import { listarPessoas, ROTULO_TIPO, type Pessoa } from '../lib/pessoas'

export default function CronogramaForm() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [d, setD] = useState<CronogramaInput>(cronogramaVazio())
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    listarPessoas().then(setPessoas).catch(() => {})
    if (id)
      buscarCronograma(id)
        .then(({ id: _i, pessoas: _p, ...resto }) => setD(resto))
        .catch((e) => setErro(e.message))
  }, [id])

  const campo = <K extends keyof CronogramaInput>(k: K, v: CronogramaInput[K]) => setD((x) => ({ ...x, [k]: v }))
  const mudarItem = (i: number, c: Partial<ItemCronograma>) => setD((x) => ({ ...x, itens: x.itens.map((it, j) => (j === i ? { ...it, ...c } : it)) }))
  const removerItem = (i: number) => setD((x) => ({ ...x, itens: x.itens.filter((_, j) => j !== i) }))
  const adicionarItem = () =>
    setD((x) => {
      const ultima = ordenarItens(x.itens).at(-1)?.hora
      return { ...x, itens: [...x.itens, { hora: ultima ? somarMinutos(ultima, 30) : '', descricao: '' }] }
    })

  function escolherPessoa(pid: string) {
    const p = pessoas.find((x) => x.id === pid)
    setD((x) => ({ ...x, pessoa_id: pid || null, titulo: x.titulo || (p ? `Dia ${p.tipo === 'noiva' ? 'da noiva' : 'do evento'} – ${p.nome.split(' ')[0]}` : '') }))
  }

  const limpo = (): CronogramaInput => ({ ...d, titulo: d.titulo.trim(), itens: ordenarItens(d.itens.filter((i) => i.descricao.trim() || i.hora)) })

  async function salvar(e?: FormEvent) {
    e?.preventDefault()
    setErro(null)
    setOcupado(true)
    try {
      const dados = limpo()
      const novoId = await salvarCronograma(dados, id)
      setD(dados)
      return novoId
    } catch (e) {
      setErro((e as Error).message)
      return null
    } finally {
      setOcupado(false)
    }
  }

  async function salvarEVoltar(e: FormEvent) {
    if (await salvar(e)) navegar('/cronogramas')
  }

  async function gerarPdf() {
    if (!d.titulo.trim()) return setErro('Dê um título ao cronograma antes de gerar o PDF.')
    const novoId = await salvar()
    if (!novoId) return
    const pessoa = pessoas.find((p) => p.id === d.pessoa_id)
    await baixarPdfCronograma({ ...limpo(), id: novoId, pessoas: pessoa ? { nome: pessoa.nome, tipo: pessoa.tipo } : null })
    if (!id) navegar(`/cronogramas/${novoId}`, { replace: true })
  }

  async function excluir() {
    if (!id || !window.confirm('Excluir este cronograma?')) return
    await excluirCronograma(id)
    navegar('/cronogramas')
  }

  return (
    <section>
      <header className="titulo">
        <h1>{id ? 'Editar cronograma' : 'Novo cronograma'}</h1>
      </header>
      <form className="formulario" onSubmit={salvarEVoltar}>
        <fieldset>
          <legend>Evento</legend>
          <div className="linha">
            <label>
              Cliente
              <select value={d.pessoa_id ?? ''} onChange={(e) => escolherPessoa(e.target.value)}>
                <option value="">—</option>
                {pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} ({ROTULO_TIPO[p.tipo]})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Data
              <input type="date" value={d.data ?? ''} onChange={(e) => campo('data', e.target.value || null)} />
            </label>
          </div>
          <label>
            Título *
            <input required value={d.titulo} onChange={(e) => campo('titulo', e.target.value)} placeholder="Ex.: Casamento Ana & Pedro" />
          </label>
          <label>
            Local
            <input value={d.local ?? ''} onChange={(e) => campo('local', e.target.value || null)} placeholder="Onde será a produção" />
          </label>
        </fieldset>

        <fieldset>
          <legend>Horários</legend>
          {d.itens.length === 0 && (
            <div className="vazio">
              Comece do zero ou use a sugestão para o dia da noiva.
              <div className="acoes centro-acoes">
                <button type="button" onClick={() => campo('itens', MODELO_NOIVA)}>
                  Usar sugestão do dia da noiva
                </button>
              </div>
            </div>
          )}
          <div className="itens-cronograma">
            {d.itens.map((it, i) => (
              <div key={i} className="item-cronograma">
                <input aria-label="Horário" type="time" value={it.hora} onChange={(e) => mudarItem(i, { hora: e.target.value })} />
                <div className="textos">
                  <input aria-label="O que acontece" value={it.descricao} onChange={(e) => mudarItem(i, { descricao: e.target.value })} placeholder="O que acontece" />
                  <input aria-label="Detalhe" className="detalhe" value={it.detalhe ?? ''} onChange={(e) => mudarItem(i, { detalhe: e.target.value || undefined })} placeholder="Detalhe (opcional)" />
                </div>
                <button type="button" className="link" aria-label="Remover horário" onClick={() => removerItem(i)}>
                  ✕
                </button>
              </div>
            ))}
          </div>
          <div className="acoes esquerda">
            <button type="button" onClick={adicionarItem}>
              + Horário
            </button>
            {d.itens.length > 1 && (
              <button type="button" className="link" onClick={() => campo('itens', ordenarItens(d.itens))}>
                Ordenar por horário
              </button>
            )}
          </div>
        </fieldset>

        <fieldset>
          <legend>Observações (saem no PDF)</legend>
          <textarea rows={3} value={d.observacoes ?? ''} onChange={(e) => campo('observacoes', e.target.value || null)} />
        </fieldset>

        {erro && <p className="erro">{erro}</p>}
        <div className="acoes">
          {id && (
            <button type="button" className="perigo" onClick={excluir}>
              Excluir
            </button>
          )}
          <button type="button" onClick={gerarPdf} disabled={ocupado}>
            Salvar e gerar PDF
          </button>
          <button className="primario" disabled={ocupado}>
            {ocupado ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </section>
  )
}

function somarMinutos(hora: string, min: number): string {
  const [h, m] = hora.split(':').map(Number)
  const t = (h * 60 + m + min) % (24 * 60)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
