import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CATEGORIAS, enviarPendentesAoGoogle, listarAtendimentos, STATUS, type Atendimento } from '../lib/agenda'
import { dataCurta, deISO, hojeISO, hora, paraISO } from '../lib/datas'
import { conectarGoogle, desconectarGoogle, eventosGoogle, googleLembrado, lembrarGoogle, statusGoogle, type EventoGoogle } from '../lib/google'

const nomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
const nomeMesCurto = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
const DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const DIAS_SEMANA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']
const ALTURA_HORA = 48 // px
const HORA_INICIAL_VISIVEL = 7

type Modo = 'lista' | 'semana' | 'mes'
const DIAS_LISTA = 28
const DIA_ABREV = ['DOM.', 'SEG.', 'TER.', 'QUA.', 'QUI.', 'SEX.', 'SÁB.']

function modoInicial(): Modo {
  const salvo = localStorage.getItem('agenda-modo')
  if (salvo === 'lista' || salvo === 'semana' || salvo === 'mes') return salvo
  // Celular: lista no estilo "Programação" do Google; computador: grade da semana
  return window.matchMedia('(max-width: 620px)').matches ? 'lista' : 'semana'
}

/** Item da agenda: do app ou só do Google. */
interface Item {
  chave: string
  titulo: string
  data: string
  inicio: string | null
  fim: string | null
  subtitulo: string
  origem: 'app' | 'google'
  categoria?: Atendimento['categoria']
  status?: Atendimento['status']
  href: string
}

const somarDias = (iso: string, n: number) => {
  const d = deISO(iso)
  d.setDate(d.getDate() + n)
  return paraISO(d)
}
const inicioDaSemana = (iso: string) => somarDias(iso, -deISO(iso).getDay())
const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))

function doApp(a: Atendimento): Item {
  return {
    chave: a.id,
    titulo: a.titulo,
    data: a.data,
    inicio: a.hora_inicio ? hora(a.hora_inicio) : null,
    fim: a.hora_fim ? hora(a.hora_fim) : null,
    subtitulo: [a.pessoas?.nome, a.local].filter(Boolean).join(' · '),
    origem: 'app',
    categoria: a.categoria,
    status: a.status,
    href: `/agenda/${a.id}`,
  }
}

function doGoogle(e: EventoGoogle): Item {
  return { chave: `g-${e.id}`, titulo: e.titulo, data: e.data, inicio: e.hora_inicio, fim: e.hora_fim, subtitulo: e.local ?? '', origem: 'google', href: e.link ?? 'https://calendar.google.com' }
}

/** Distribui eventos que se sobrepõem lado a lado, como no Google Agenda. */
function emColunas(itens: Item[]) {
  const ordenados = [...itens].sort((a, b) => minutos(a.inicio!) - minutos(b.inicio!))
  const saida: { item: Item; ini: number; fim: number; col: number; cols: number }[] = []
  let grupo: typeof saida = []
  let fimGrupo = -1
  const fecharGrupo = () => {
    const cols = Math.max(1, ...grupo.map((g) => g.col + 1))
    grupo.forEach((g) => (g.cols = cols))
    grupo = []
  }
  for (const item of ordenados) {
    const ini = minutos(item.inicio!)
    const fim = Math.max(item.fim ? minutos(item.fim) : ini + 60, ini + 30)
    if (ini >= fimGrupo) fecharGrupo()
    const ocupadas = new Set(grupo.filter((g) => g.fim > ini).map((g) => g.col))
    let col = 0
    while (ocupadas.has(col)) col++
    const novo = { item, ini, fim, col, cols: 1 }
    grupo.push(novo)
    saida.push(novo)
    fimGrupo = Math.max(fimGrupo, fim)
  }
  fecharGrupo()
  return saida
}

function Evento({ item, estilo, compacto }: { item: Item; estilo?: React.CSSProperties; compacto?: boolean }) {
  const classe = ['evento', `de-${item.origem}`, item.categoria, item.status].filter(Boolean).join(' ')
  const conteudo = (
    <>
      <strong>{item.titulo}</strong>
      {!compacto && (
        <small>
          {item.inicio ? `${item.inicio}${item.fim ? ` – ${item.fim}` : ''}` : 'Dia todo'}
          {item.subtitulo && <span className="sub"> · {item.subtitulo}</span>}
        </small>
      )}
    </>
  )
  const parar = (e: MouseEvent) => e.stopPropagation()
  return item.origem === 'google' ? (
    <a className={classe} style={estilo} href={item.href} target="_blank" rel="noopener" onClick={parar} title={`${item.titulo} (Google Agenda)`}>
      {conteudo}
    </a>
  ) : (
    <Link className={classe} style={estilo} to={item.href} onClick={parar} title={item.titulo}>
      {conteudo}
    </Link>
  )
}

export default function Agenda() {
  const hoje = hojeISO()
  const navegar = useNavigate()
  const [busca, setBusca] = useSearchParams()
  const [modo, setModo] = useState<Modo>(modoInicial)
  const [dia, setDia] = useState(hoje)
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([])
  const [doGoogleLista, setDoGoogleLista] = useState<EventoGoogle[]>([])
  const [google, setGoogle] = useState<{ conectado: boolean; email: string | null } | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const corpo = useRef<HTMLDivElement>(null)

  useEffect(() => localStorage.setItem('agenda-modo', modo), [modo])

  // Período visível
  const [de, ate] = useMemo(() => {
    if (modo === 'lista') return [dia, somarDias(dia, DIAS_LISTA - 1)]
    if (modo === 'semana') {
      const ini = inicioDaSemana(dia)
      return [ini, somarDias(ini, 6)]
    }
    const d = deISO(dia)
    return [paraISO(new Date(d.getFullYear(), d.getMonth(), 1)), paraISO(new Date(d.getFullYear(), d.getMonth() + 1, 0))]
  }, [modo, dia])

  // Volta do login do Google e situação da conexão
  useEffect(() => {
    const r = busca.get('google')
    if (r) {
      setAviso(r === 'ok' ? 'Google Agenda conectado! Copiando os próximos atendimentos para lá…' : r === 'cancelado' ? 'Conexão com o Google cancelada.' : 'Não foi possível conectar ao Google. Tente de novo.')
      setBusca({}, { replace: true })
      if (r === 'ok') {
        lembrarGoogle(true)
        enviarPendentesAoGoogle()
          .then((n) => setAviso(`Google Agenda conectado! ${n ? `${n} atendimento(s) copiado(s) para lá.` : ''} O que você salvar aqui vai para lá automaticamente.`))
          .catch((e) => setAviso(`Google Agenda conectado, mas não consegui copiar os atendimentos: ${e.message}`))
      }
    }
    statusGoogle()
      .then((s) => {
        setGoogle(s)
        lembrarGoogle(s.conectado)
      })
      .catch(() => setGoogle({ conectado: googleLembrado(), email: null }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setErro(null)
    listarAtendimentos(de, ate).then(setAtendimentos).catch((e) => setErro(e.message))
  }, [de, ate])

  useEffect(() => {
    if (!google?.conectado) return setDoGoogleLista([])
    eventosGoogle(de, ate)
      .then(setDoGoogleLista)
      .catch((e) => setAviso(`Não consegui ler o Google Agenda: ${e.message}`))
  }, [de, ate, google?.conectado])

  // Começa a grade da semana às 7h, como no Google
  useEffect(() => {
    if (modo === 'semana' && corpo.current) corpo.current.scrollTop = HORA_INICIAL_VISIVEL * ALTURA_HORA - 10
  }, [modo])

  const itens = useMemo(() => [...atendimentos.map(doApp), ...doGoogleLista.map(doGoogle)], [atendimentos, doGoogleLista])
  const porDia = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const i of itens) m.set(i.data, [...(m.get(i.data) ?? []), i])
    for (const lista of m.values()) lista.sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? ''))
    return m
  }, [itens])

  const andar = (delta: number) => {
    if (modo === 'lista') return setDia(somarDias(dia, DIAS_LISTA * delta))
    if (modo === 'semana') return setDia(somarDias(dia, 7 * delta))
    const d = deISO(dia)
    setDia(paraISO(new Date(d.getFullYear(), d.getMonth() + delta, 1)))
  }

  const tituloPeriodo = useMemo(() => {
    if (modo === 'mes') return nomeMes.format(deISO(dia))
    const a = deISO(de)
    const b = deISO(ate)
    if (a.getMonth() === b.getMonth()) return nomeMes.format(a)
    const ma = nomeMesCurto.format(a).replace('.', '')
    const mb = nomeMesCurto.format(b).replace('.', '')
    return a.getFullYear() === b.getFullYear() ? `${ma} – ${mb} de ${b.getFullYear()}` : `${ma} ${a.getFullYear()} – ${mb} ${b.getFullYear()}`
  }, [modo, dia, de, ate])

  function novoNoHorario(e: MouseEvent<HTMLDivElement>, data: string) {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    const h = Math.min(23, Math.max(0, Math.floor(y / ALTURA_HORA)))
    navegar(`/agenda/novo?data=${data}&hora=${String(h).padStart(2, '0')}:00`)
  }

  async function alternarGoogle() {
    setAviso(null)
    try {
      if (google?.conectado) {
        if (!window.confirm('Desconectar o Google Agenda? Os eventos que já estão lá continuam lá.')) return
        await desconectarGoogle()
        lembrarGoogle(false)
        setGoogle({ conectado: false, email: null })
      } else {
        await conectarGoogle()
      }
    } catch (e) {
      setAviso((e as Error).message)
    }
  }

  const diasSemana = Array.from({ length: 7 }, (_, i) => somarDias(de, i))
  const agora = new Date()
  const minutoAgora = agora.getHours() * 60 + agora.getMinutes()

  const celulasMes = useMemo(() => {
    if (modo !== 'mes') return []
    const primeiro = deISO(de)
    const dias = deISO(ate).getDate()
    return [...Array(primeiro.getDay()).fill(null), ...Array.from({ length: dias }, (_, i) => paraISO(new Date(primeiro.getFullYear(), primeiro.getMonth(), i + 1)))]
  }, [modo, de, ate])

  const doDia = porDia.get(dia) ?? []

  return (
    <section>
      <header className="titulo">
        <h1>Agenda</h1>
        <Link to={`/agenda/novo?data=${dia}`} className="botao primario">
          + Novo atendimento
        </Link>
      </header>
      {erro && <p className="erro">{erro}</p>}
      {aviso && <p className="cartao destaque aviso-agenda">{aviso}</p>}

      <div className="barra-agenda">
        <button onClick={() => setDia(hoje)}>Hoje</button>
        <button onClick={() => andar(-1)} aria-label="Anterior" className="seta">
          ‹
        </button>
        <button onClick={() => andar(1)} aria-label="Próximo" className="seta">
          ›
        </button>
        <strong className="periodo">{tituloPeriodo}</strong>
        <div className="alternar">
          <button className={modo === 'lista' ? 'ativo' : ''} onClick={() => setModo('lista')}>
            Lista
          </button>
          <button className={modo === 'semana' ? 'ativo' : ''} onClick={() => setModo('semana')}>
            Semana
          </button>
          <button className={modo === 'mes' ? 'ativo' : ''} onClick={() => setModo('mes')}>
            Mês
          </button>
        </div>
      </div>

      {modo === 'lista' ? (
        <Programacao de={de} hoje={hoje} porDia={porDia} />
      ) : modo === 'semana' ? (
        <div className="cartao semana">
          <div className="semana-cab">
            <span />
            {diasSemana.map((d, i) => (
              <button key={d} className={['cab-dia', d === hoje && 'hoje'].filter(Boolean).join(' ')} onClick={() => navegar(`/agenda/novo?data=${d}`)} title="Novo atendimento neste dia">
                <small>{DIAS_SEMANA[i]}</small>
                <b>{Number(d.slice(8))}</b>
              </button>
            ))}
          </div>
          <div className="semana-dia-inteiro">
            <span className="rotulo-hora">dia todo</span>
            {diasSemana.map((d) => (
              <div key={d}>
                {(porDia.get(d) ?? [])
                  .filter((i) => !i.inicio)
                  .map((i) => (
                    <Evento key={i.chave} item={i} compacto />
                  ))}
              </div>
            ))}
          </div>
          <div className="semana-corpo" ref={corpo}>
            <div className="semana-grade" style={{ height: 24 * ALTURA_HORA }}>
              <div className="horas">
                {Array.from({ length: 24 }, (_, h) => (
                  <span key={h} style={{ top: h * ALTURA_HORA }}>
                    {h ? `${String(h).padStart(2, '0')}:00` : ''}
                  </span>
                ))}
              </div>
              {diasSemana.map((d) => (
                <div key={d} className={['coluna', d === hoje && 'hoje'].filter(Boolean).join(' ')} onClick={(e) => novoNoHorario(e, d)}>
                  {emColunas((porDia.get(d) ?? []).filter((i) => i.inicio)).map(({ item, ini, fim, col, cols }) => (
                    <Evento
                      key={item.chave}
                      item={item}
                      compacto={fim - ini < 45}
                      estilo={{
                        top: (ini / 60) * ALTURA_HORA,
                        height: ((fim - ini) / 60) * ALTURA_HORA - 2,
                        left: `calc(${(col / cols) * 100}% + 1px)`,
                        width: `calc(${100 / cols}% - 3px)`,
                      }}
                    />
                  ))}
                  {d === hoje && <div className="agora" style={{ top: (minutoAgora / 60) * ALTURA_HORA }} />}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="agenda">
          <div className="cartao calendario">
            <div className="grade-mes">
              {DIAS.map((d, i) => (
                <span key={i} className="cab">
                  {d}
                </span>
              ))}
              {celulasMes.map((iso, i) =>
                iso ? (
                  <button key={iso} className={['dia', iso === dia && 'sel', iso === hoje && 'hoje', porDia.has(iso) && 'tem'].filter(Boolean).join(' ')} onClick={() => setDia(iso)}>
                    {Number(iso.slice(8))}
                    {porDia.has(iso) && <i>{porDia.get(iso)!.filter((a) => a.status !== 'cancelado').length || ''}</i>}
                  </button>
                ) : (
                  <span key={`v${i}`} />
                ),
              )}
            </div>
          </div>

          <div>
            <h2 className="dia-titulo">{dataCurta(dia)}</h2>
            {doDia.length === 0 && <div className="cartao vazio">Nada marcado neste dia.</div>}
            <ul className="lista">
              {doDia.map((a) => {
                const conteudo = (
                  <>
                    <div>
                      <strong>
                        {a.inicio && (
                          <span className="hora">
                            {a.inicio}
                            {a.fim ? `–${a.fim}` : ''}
                          </span>
                        )}{' '}
                        {a.titulo}
                      </strong>
                      <small className="suave">{a.subtitulo}</small>
                    </div>
                    <span className={`etiqueta ${a.origem === 'google' ? 'google' : a.categoria === 'curso' ? 'aluna' : a.status === 'cancelado' ? 'outro' : ''}`}>
                      {a.origem === 'google' ? 'Google' : a.status === 'agendado' ? CATEGORIAS[a.categoria!] : STATUS[a.status!]}
                    </span>
                  </>
                )
                return (
                  <li key={a.chave}>
                    {a.origem === 'google' ? (
                      <a href={a.href} target="_blank" rel="noopener" className="cartao item">
                        {conteudo}
                      </a>
                    ) : (
                      <Link to={a.href} className={`cartao item ${a.status}`}>
                        {conteudo}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}

      <div className="cartao google-agenda">
        <div>
          <strong>Google Agenda</strong>
          <small className="suave">
            {google?.conectado
              ? `Conectado${google.email ? ` a ${google.email}` : ''}. O que você salvar aqui vai para lá, e o que estiver marcado lá aparece aqui. Os lembretes chegam pelo app Google Agenda.`
              : 'Conecte para salvar os atendimentos no seu Google Agenda, ver aqui o que está marcado lá e receber lembretes no celular.'}
          </small>
        </div>
        {google && (
          <button onClick={alternarGoogle} className={google.conectado ? '' : 'primario'}>
            {google.conectado ? 'Desconectar' : 'Conectar Google Agenda'}
          </button>
        )}
      </div>
    </section>
  )
}

const mesLongo = new Intl.DateTimeFormat('pt-BR', { month: 'long' })
const mesCurto = new Intl.DateTimeFormat('pt-BR', { month: 'short' })

/** "DEZEMBRO 14 – 20" ou "DEZ. 28 – JAN. 3" */
function rotuloSemana(ini: string) {
  const a = deISO(ini)
  const b = deISO(somarDias(ini, 6))
  const texto = a.getMonth() === b.getMonth() ? `${mesLongo.format(a)} ${a.getDate()} – ${b.getDate()}` : `${mesCurto.format(a)} ${a.getDate()} – ${mesCurto.format(b)} ${b.getDate()}`
  return texto.toUpperCase()
}

/** Lista de compromissos por dia, como a "Programação" do Google Agenda no celular. */
function Programacao({ de, hoje, porDia }: { de: string; hoje: string; porDia: Map<string, Item[]> }) {
  const dias = Array.from({ length: DIAS_LISTA }, (_, i) => somarDias(de, i))
  const blocos: { semana: string; dias: string[] }[] = []
  for (const d of dias) {
    const semana = somarDias(d, -((deISO(d).getDay() + 6) % 7)) // semanas de segunda a domingo, como no Google
    if (blocos.at(-1)?.semana !== semana) blocos.push({ semana, dias: [] })
    if (porDia.has(d) || d === hoje) blocos.at(-1)!.dias.push(d)
  }
  return (
    <div className="programacao">
      {blocos.map((b, i) => (
        <div key={b.semana} className="prog-semana">
          {(i > 0 || b.semana === de) && <p className="prog-rotulo">{rotuloSemana(b.semana)}</p>}
          {b.dias.length === 0 && <p className="prog-vazio">Nada marcado nesta semana.</p>}
          {b.dias.map((d) => (
            <div key={d} className={['prog-dia', d === hoje && 'hoje'].filter(Boolean).join(' ')}>
              <Link to={`/agenda/novo?data=${d}`} className="prog-data" title="Novo atendimento neste dia">
                <small>{DIA_ABREV[deISO(d).getDay()]}</small>
                <b>{Number(d.slice(8))}</b>
              </Link>
              <div className="prog-itens">
                {(porDia.get(d) ?? []).length === 0 && <p className="prog-vazio">Nada marcado hoje.</p>}
                {(porDia.get(d) ?? []).map((item) => (
                  <Evento key={item.chave} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
