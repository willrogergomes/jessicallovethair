// Integração da agenda do app com o Google Agenda da Jessica.
//
// GET  ?code=…&state=…   volta do login do Google (troca o código pelo refresh token)
// POST { acao: … }       chamado pelo app, com o login do Supabase no cabeçalho Authorization
//   iniciar     { retorno }       → { url } para abrir o login do Google
//   status                        → { conectado, email }
//   desconectar
//   enviar      { id }            cria/atualiza no Google o atendimento do app
//   excluir     { google_event_id }
//   eventos     { de, ate }       eventos marcados direto no Google (não criados pelo app)
//
// Secrets (Supabase > Edge Functions > Secrets): GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2'

const FUSO = 'America/Sao_Paulo'
const ESCOPOS = 'openid email https://www.googleapis.com/auth/calendar.events'
const MARCA = 'jessicallovethair'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID') ?? ''
const CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET') ?? ''
const REDIRECT_URI = Deno.env.get('GOOGLE_REDIRECT_URI') ?? `${SUPABASE_URL}/functions/v1/google-agenda`

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

class ErroApp extends Error {
  constructor(msg: string, public status = 400) {
    super(msg)
  }
}

const json = (dados: unknown, status = 200) => new Response(JSON.stringify(dados), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    if (req.method === 'GET') return await callback(new URL(req.url))
    if (!CLIENT_ID || !CLIENT_SECRET) throw new ErroApp('Integração com o Google ainda não configurada (faltam os secrets GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET).', 500)
    const usuario = await usuarioLogado(req)
    const corpo = await req.json().catch(() => ({}))
    switch (corpo.acao) {
      case 'iniciar':
        return json(await iniciar(usuario, String(corpo.retorno ?? '')))
      case 'status':
        return json(await status(usuario))
      case 'desconectar':
        return json(await desconectar(usuario))
      case 'enviar':
        return json(await enviar(usuario, String(corpo.id ?? '')))
      case 'excluir':
        return json(await excluir(usuario, String(corpo.google_event_id ?? '')))
      case 'eventos':
        return json(await eventos(usuario, String(corpo.de ?? ''), String(corpo.ate ?? '')))
      default:
        throw new ErroApp('Ação desconhecida')
    }
  } catch (e) {
    const status = e instanceof ErroApp ? e.status : 500
    console.error(e)
    return json({ erro: (e as Error).message }, status)
  }
})

async function usuarioLogado(req: Request): Promise<string> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw new ErroApp('Faça login no app.', 401)
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data.user) throw new ErroApp('Sessão expirada. Entre de novo no app.', 401)
  return data.user.id
}

// ---------- Login com o Google ----------

async function iniciar(owner: string, retorno: string) {
  const u = new URL(retorno)
  if (u.protocol !== 'https:' && u.hostname !== 'localhost') throw new ErroApp('Endereço de retorno inválido')
  const estado = crypto.randomUUID() + crypto.randomUUID()
  // limpa estados velhos
  await admin.from('google_oauth_estados').delete().lt('criado_em', new Date(Date.now() - 3600_000).toISOString())
  const { error } = await admin.from('google_oauth_estados').insert({ estado, owner_id: owner, retorno: u.toString() })
  if (error) throw error
  const p = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: ESCOPOS,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: estado,
  })
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${p}` }
}

async function callback(url: URL): Promise<Response> {
  const estado = url.searchParams.get('state') ?? ''
  const { data: e } = await admin.from('google_oauth_estados').select('*').eq('estado', estado).maybeSingle()
  if (!e) return new Response('Link de conexão expirado. Volte ao app e toque em "Conectar Google Agenda" de novo.', { status: 400 })
  await admin.from('google_oauth_estados').delete().eq('estado', estado)
  const voltar = (resultado: string) => {
    const r = new URL(e.retorno)
    r.searchParams.set('google', resultado)
    return Response.redirect(r.toString(), 302)
  }
  const code = url.searchParams.get('code')
  if (!code) return voltar('cancelado')

  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uri: REDIRECT_URI, grant_type: 'authorization_code' }),
  })
  const t = await r.json()
  if (!r.ok || !t.refresh_token) {
    console.error('token', t)
    return voltar('erro')
  }
  let email: string | null = null
  try {
    email = JSON.parse(atob(t.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email ?? null
  } catch {
    /* sem e-mail, tudo bem */
  }
  const { error } = await admin.from('google_conexoes').upsert({ owner_id: e.owner_id, email, refresh_token: t.refresh_token, conectado_em: new Date().toISOString() })
  if (error) throw error
  return voltar('ok')
}

async function status(owner: string) {
  const { data } = await admin.from('google_conexoes').select('email').eq('owner_id', owner).maybeSingle()
  return { conectado: Boolean(data), email: data?.email ?? null }
}

async function desconectar(owner: string) {
  const { data } = await admin.from('google_conexoes').select('refresh_token').eq('owner_id', owner).maybeSingle()
  if (data) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(data.refresh_token)}`, { method: 'POST' }).catch(() => {})
  await admin.from('google_conexoes').delete().eq('owner_id', owner)
  return { ok: true }
}

// ---------- Chamadas ao Google Agenda ----------

async function acesso(owner: string) {
  const { data } = await admin.from('google_conexoes').select('refresh_token, agenda_id').eq('owner_id', owner).maybeSingle()
  if (!data) throw new ErroApp('Google Agenda não conectado.', 409)
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token: data.refresh_token, grant_type: 'refresh_token' }),
  })
  const t = await r.json()
  if (!r.ok) {
    if (t.error === 'invalid_grant') {
      // A Jessica removeu o acesso (ou o token expirou): pede para conectar de novo
      await admin.from('google_conexoes').delete().eq('owner_id', owner)
      throw new ErroApp('A conexão com o Google expirou. Conecte o Google Agenda de novo.', 409)
    }
    throw new ErroApp(`Google: ${t.error_description ?? t.error ?? r.status}`, 502)
  }
  const agenda = encodeURIComponent(data.agenda_id)
  return async (caminho: string, init: RequestInit = {}) => {
    const resp = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${agenda}${caminho}`, {
      ...init,
      headers: { Authorization: `Bearer ${t.access_token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    })
    return resp
  }
}

function diaSeguinte(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

function somarHora(h: string, minutos: number) {
  const [hh, mm] = h.split(':').map(Number)
  const t = Math.min(hh * 60 + mm + minutos, 23 * 60 + 59)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

async function enviar(owner: string, id: string) {
  const { data: a, error } = await admin.from('atendimentos').select('*, pessoas(nome, telefone)').eq('id', id).eq('owner_id', owner).maybeSingle()
  if (error) throw error
  if (!a) throw new ErroApp('Atendimento não encontrado', 404)
  const google = await acesso(owner)

  // Cancelado no app: some do Google
  if (a.status === 'cancelado') {
    if (a.google_event_id) await excluirEvento(google, a.google_event_id)
    await admin.from('atendimentos').update({ google_event_id: null }).eq('id', id)
    return { google_event_id: null }
  }

  const inicio = a.hora_inicio?.slice(0, 5)
  const fim = a.hora_fim?.slice(0, 5) ?? (inicio ? somarHora(inicio, 60) : null)
  const descricao = [a.pessoas?.nome && `Cliente: ${a.pessoas.nome}`, a.pessoas?.telefone && `Telefone: ${a.pessoas.telefone}`, a.observacoes].filter(Boolean).join('\n')
  const evento = {
    summary: a.titulo,
    location: a.local ?? undefined,
    description: descricao || undefined,
    start: inicio ? { dateTime: `${a.data}T${inicio}:00`, timeZone: FUSO } : { date: a.data },
    end: inicio ? { dateTime: `${a.data}T${fim}:00`, timeZone: FUSO } : { date: diaSeguinte(a.data) },
    extendedProperties: { private: { app: MARCA, atendimento_id: a.id } },
  }

  let r: Response | null = null
  if (a.google_event_id) {
    r = await google(`/events/${encodeURIComponent(a.google_event_id)}`, { method: 'PATCH', body: JSON.stringify(evento) })
    if (r.status === 404 || r.status === 410) r = null // apagado lá: cria de novo
  }
  if (!r) r = await google('/events', { method: 'POST', body: JSON.stringify(evento) })
  const ev = await r.json()
  if (!r.ok) throw new ErroApp(`Google: ${ev.error?.message ?? r.status}`, 502)
  if (ev.id !== a.google_event_id) await admin.from('atendimentos').update({ google_event_id: ev.id }).eq('id', id)
  return { google_event_id: ev.id }
}

async function excluirEvento(google: Awaited<ReturnType<typeof acesso>>, eventId: string) {
  const r = await google(`/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' })
  if (!r.ok && r.status !== 404 && r.status !== 410) throw new ErroApp(`Google: não consegui excluir (${r.status})`, 502)
}

async function excluir(owner: string, eventId: string) {
  if (!eventId) return { ok: true }
  await excluirEvento(await acesso(owner), eventId)
  return { ok: true }
}

async function eventos(owner: string, de: string, ate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(de) || !/^\d{4}-\d{2}-\d{2}$/.test(ate)) throw new ErroApp('Período inválido')
  const google = await acesso(owner)
  const lista: unknown[] = []
  let pagina: string | undefined
  do {
    const p = new URLSearchParams({
      timeMin: `${de}T00:00:00-03:00`,
      timeMax: `${diaSeguinte(ate)}T00:00:00-03:00`,
      singleEvents: 'true',
      orderBy: 'startTime',
      timeZone: FUSO,
      maxResults: '250',
    })
    if (pagina) p.set('pageToken', pagina)
    const r = await google(`/events?${p}`)
    const d = await r.json()
    if (!r.ok) throw new ErroApp(`Google: ${d.error?.message ?? r.status}`, 502)
    for (const ev of d.items ?? []) {
      if (ev.status === 'cancelled') continue
      if (ev.extendedProperties?.private?.app === MARCA) continue // já está na agenda do app
      const diaInteiro = Boolean(ev.start?.date)
      lista.push({
        id: ev.id,
        titulo: ev.summary ?? '(sem título)',
        data: diaInteiro ? ev.start.date : String(ev.start?.dateTime).slice(0, 10),
        hora_inicio: diaInteiro ? null : String(ev.start?.dateTime).slice(11, 16),
        hora_fim: diaInteiro ? null : String(ev.end?.dateTime).slice(0, 10) === String(ev.start?.dateTime).slice(0, 10) ? String(ev.end?.dateTime).slice(11, 16) : '23:59',
        local: ev.location ?? null,
        link: ev.htmlLink ?? null,
      })
    }
    pagina = d.nextPageToken
  } while (pagina && lista.length < 1000)
  return { eventos: lista }
}
