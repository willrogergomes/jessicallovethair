import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { buscarCronograma, cronogramaVazio, excluirCronograma, MODELO_NOIVA, ordenarItens, salvarCronograma, type CronogramaInput, type ItemCronograma } from '../lib/cronogramas'
import { baixarArquivo, gerarPdfCronograma, telefoneWhatsApp, textoCronograma } from '../lib/pdfCronograma'
import { listarPessoas, localEvento, ROTULO_TIPO, type Pessoa } from '../lib/pessoas'
import CampoData from '../components/CampoData'

export default function CronogramaForm() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [busca] = useSearchParams()
  const [d, setD] = useState<CronogramaInput>(cronogramaVazio())
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [gerando, setGerando] = useState(false)
  // PDF pronto para compartilhar num segundo toque, quando o navegador exige
  const [pronto, setPronto] = useState<{ arquivo: File; texto: string } | null>(null)

  useEffect(() => {
    listarPessoas()
      .then((lista) => {
        setPessoas(lista)
        // Vindo da ficha da cliente: já começa com ela escolhida
        const pid = busca.get('pessoa')
        if (!id && pid) preencherComPessoa(lista.find((p) => p.id === pid))
      })
      .catch(() => {})
    if (id)
      buscarCronograma(id)
        .then(({ id: _i, pessoas: _p, ...resto }) => setD(resto))
        .catch((e) => setErro(e.message))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const campo = <K extends keyof CronogramaInput>(k: K, v: CronogramaInput[K]) => setD((x) => ({ ...x, [k]: v }))
  const mudarItem = (i: number, c: Partial<ItemCronograma>) => setD((x) => ({ ...x, itens: x.itens.map((it, j) => (j === i ? { ...it, ...c } : it)) }))
  const removerItem = (i: number) => setD((x) => ({ ...x, itens: x.itens.filter((_, j) => j !== i) }))
  const adicionarItem = () =>
    setD((x) => {
      const ultima = ordenarItens(x.itens).at(-1)?.hora
      return { ...x, itens: [...x.itens, { hora: ultima ? somarMinutos(ultima, 30) : '', descricao: '' }] }
    })

  function preencherComPessoa(p: Pessoa | undefined) {
    if (!p) return
    setD((x) => ({
      ...x,
      pessoa_id: p.id,
      titulo: x.titulo || `Dia ${p.tipo === 'noiva' ? 'da noiva' : 'do evento'} – ${p.nome.split(' ')[0]}`,
      local: x.local || localEvento(p) || null,
    }))
  }

  function escolherPessoa(pid: string) {
    if (!pid) return setD((x) => ({ ...x, pessoa_id: null }))
    preencherComPessoa(pessoas.find((x) => x.id === pid))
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

  /** Salva e monta o cronograma completo (com a cliente) para o PDF/WhatsApp. */
  async function prepararEnvio() {
    setPronto(null)
    if (!d.titulo.trim()) {
      setErro('Dê um título ao cronograma antes de gerar o PDF.')
      return null
    }
    const novoId = await salvar()
    if (!novoId) return null
    setGerando(true)
    try {
      const pessoa = pessoas.find((p) => p.id === d.pessoa_id)
      const c = { ...limpo(), id: novoId, pessoas: pessoa ? { nome: pessoa.nome, tipo: pessoa.tipo, evento_local_nome: pessoa.evento_local_nome } : null }
      const arquivo = await gerarPdfCronograma(c)
      if (!id) navegar(`/cronogramas/${novoId}`, { replace: true })
      return { c, pessoa, arquivo, texto: textoCronograma(c) }
    } catch (e) {
      setErro(`Não consegui gerar o PDF: ${(e as Error).message}`)
      return null
    } finally {
      setGerando(false)
    }
  }

  const podeCompartilhar = (arquivo: File) => Boolean(navigator.canShare?.({ files: [arquivo] }))

  async function gerarPdf() {
    const r = await prepararEnvio()
    if (!r) return
    baixarArquivo(r.arquivo)
    // No celular (principalmente no app instalado do iPhone) o download nem sempre abre:
    // deixa os botões prontos para abrir ou compartilhar num toque novo.
    setPronto({ arquivo: r.arquivo, texto: r.texto })
  }

  async function compartilhar(arquivo: File, texto: string) {
    try {
      await navigator.share({ files: [arquivo], title: arquivo.name, text: texto })
      setPronto(null)
    } catch (e) {
      // O navegador pode exigir um toque novo depois de gerar o PDF
      if ((e as Error).name === 'NotAllowedError') setPronto({ arquivo, texto })
      else if ((e as Error).name !== 'AbortError') setErro('Não foi possível compartilhar. Tente baixar o PDF.')
    }
  }

  async function enviarWhatsApp() {
    const r = await prepararEnvio()
    if (!r) return
    // Celular: compartilha o próprio PDF (a Jessica escolhe o WhatsApp e o contato)
    if (podeCompartilhar(r.arquivo)) return compartilhar(r.arquivo, r.texto)
    // Computador: abre o WhatsApp com o texto do cronograma e baixa o PDF para anexar
    baixarArquivo(r.arquivo)
    const fone = telefoneWhatsApp(r.pessoa?.telefone)
    window.open(`https://wa.me/${fone ?? ''}?text=${encodeURIComponent(r.texto)}`, '_blank', 'noopener')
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
              <CampoData value={d.data ?? ''} onChange={(e) => campo('data', e.target.value || null)} />
            </label>
          </div>
          <label>
            Horário do evento (sai na capa)
            <input type="time" value={d.hora?.slice(0, 5) ?? ''} onChange={(e) => campo('hora', e.target.value || null)} />
          </label>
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
                  <input aria-label="O que acontece" value={it.descricao} onChange={(e) => mudarItem(i, { descricao: e.target.value })} placeholder="O que acontece (sai em negrito)" />
                  <input aria-label="Detalhe" className="detalhe" value={it.detalhe ?? ''} onChange={(e) => mudarItem(i, { detalhe: e.target.value || undefined })} placeholder="Complemento (opcional, sem negrito)" />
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
        {pronto && (
          <div className="cartao destaque item">
            <span>PDF pronto.</span>
            <button type="button" onClick={() => baixarArquivo(pronto.arquivo)}>
              Abrir PDF
            </button>
            {podeCompartilhar(pronto.arquivo) && (
              <button type="button" className="whatsapp" onClick={() => compartilhar(pronto.arquivo, pronto.texto)}>
                Compartilhar
              </button>
            )}
          </div>
        )}
        <div className="acoes">
          {id && (
            <button type="button" className="perigo" onClick={excluir}>
              Excluir
            </button>
          )}
          <button type="button" onClick={gerarPdf} disabled={ocupado || gerando}>
            {gerando ? 'Gerando PDF…' : 'Baixar PDF'}
          </button>
          <button type="button" className="whatsapp" onClick={enviarWhatsApp} disabled={ocupado || gerando}>
            Enviar no WhatsApp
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
