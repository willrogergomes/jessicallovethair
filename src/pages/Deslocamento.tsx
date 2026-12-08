import { useEffect, useMemo, useState } from 'react'
import { calcularDeslocamento, lerConfiguracoes, salvarConfiguracoes, type Configuracoes } from '../lib/configuracoes'
import { lerValor, reais, valorCampo } from '../lib/dinheiro'
import { listarPessoas, type Pessoa } from '../lib/pessoas'

const enderecoDe = (p: Pessoa) => [p.logradouro && `${p.logradouro}${p.numero ? `, ${p.numero}` : ''}`, p.bairro, p.cidade && `${p.cidade}${p.uf ? ` - ${p.uf}` : ''}`].filter(Boolean).join(', ')

export default function Deslocamento() {
  const [config, setConfig] = useState<Configuracoes>({ consumo_km_l: null, preco_combustivel: null, endereco_saida: null })
  const [consumo, setConsumo] = useState('')
  const [preco, setPreco] = useState('')
  const [saida, setSaida] = useState('')
  const [editandoCarro, setEditandoCarro] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [destino, setDestino] = useState('')
  const [km, setKm] = useState('')
  const [idaEVolta, setIdaEVolta] = useState(true)
  const [viagens, setViagens] = useState(1)
  const [pedagio, setPedagio] = useState('')
  const [estacionamento, setEstacionamento] = useState('')

  useEffect(() => {
    lerConfiguracoes()
      .then((c) => {
        setConfig(c)
        setConsumo(c.consumo_km_l ? valorCampo(c.consumo_km_l) : '')
        setPreco(c.preco_combustivel ? valorCampo(c.preco_combustivel) : '')
        setSaida(c.endereco_saida ?? '')
        if (!c.consumo_km_l || !c.preco_combustivel) setEditandoCarro(true)
      })
      .catch((e) => setErro(e.message))
    listarPessoas().then(setPessoas).catch(() => {})
  }, [])

  async function salvarCarro() {
    setErro(null)
    const nova = { consumo_km_l: lerValor(consumo) || null, preco_combustivel: lerValor(preco) || null, endereco_saida: saida.trim() || null }
    try {
      await salvarConfiguracoes(nova)
      setConfig(nova)
      setEditandoCarro(false)
      setMsg('Dados do carro salvos.')
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  const r = useMemo(
    () =>
      calcularDeslocamento({
        km: lerValor(km),
        idaEVolta,
        viagens,
        consumo: config.consumo_km_l ?? 0,
        preco: config.preco_combustivel ?? 0,
        pedagio: lerValor(pedagio),
        estacionamento: lerValor(estacionamento),
      }),
    [km, idaEVolta, viagens, config, pedagio, estacionamento],
  )

  const linkMapa = destino.trim()
    ? `https://www.google.com/maps/dir/?api=1&travelmode=driving${config.endereco_saida ? `&origin=${encodeURIComponent(config.endereco_saida)}` : ''}&destination=${encodeURIComponent(destino)}`
    : null

  return (
    <section>
      <header className="titulo">
        <h1>Deslocamento</h1>
      </header>
      {erro && <p className="erro">{erro}</p>}

      {editandoCarro ? (
        <div className="formulario cartao destaque">
          <strong>Dados do carro</strong>
          <div className="linha">
            <label>
              Consumo médio (km/l)
              <input inputMode="decimal" value={consumo} onChange={(e) => setConsumo(e.target.value)} placeholder="Ex.: 11,5" />
            </label>
            <label>
              Preço do combustível (R$/l)
              <input inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="Ex.: 6,19" />
            </label>
          </div>
          <label>
            Endereço de saída (para abrir a rota no mapa)
            <input value={saida} onChange={(e) => setSaida(e.target.value)} placeholder="Seu estúdio ou casa" />
          </label>
          <div className="acoes">
            {config.consumo_km_l && (
              <button type="button" onClick={() => setEditandoCarro(false)}>
                Cancelar
              </button>
            )}
            <button className="primario" onClick={salvarCarro}>
              Salvar dados do carro
            </button>
          </div>
        </div>
      ) : (
        <div className="cartao item">
          <div>
            <strong>
              {valorCampo(config.consumo_km_l ?? 0)} km/l · {reais(config.preco_combustivel)}/l
            </strong>
            <small className="suave">{config.endereco_saida ? `Saída: ${config.endereco_saida}` : 'Sem endereço de saída'}</small>
          </div>
          <button className="link" onClick={() => setEditandoCarro(true)}>
            Atualizar
          </button>
        </div>
      )}
      {msg && !editandoCarro && <p className="ok">{msg}</p>}

      <h2>Calcular uma viagem</h2>
      <div className="formulario">
        <div className="linha">
          <label>
            Cliente (preenche o destino)
            <select
              defaultValue=""
              onChange={(e) => {
                const p = pessoas.find((x) => x.id === e.target.value)
                if (p) setDestino(enderecoDe(p))
              }}
            >
              <option value="">—</option>
              {pessoas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Destino
            <input value={destino} onChange={(e) => setDestino(e.target.value)} placeholder="Endereço do evento" />
          </label>
        </div>
        {linkMapa && (
          <a className="botao" href={linkMapa} target="_blank" rel="noreferrer">
            Ver distância no Google Maps ↗
          </a>
        )}
        <div className="linha">
          <label>
            Distância só de ida (km)
            <input inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="0" />
          </label>
          <label>
            Nº de viagens
            <input type="number" min={1} value={viagens} onChange={(e) => setViagens(Number(e.target.value) || 1)} />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={idaEVolta} onChange={(e) => setIdaEVolta(e.target.checked)} /> Contar ida e volta
        </label>
        <div className="linha">
          <label>
            Pedágio por trecho (R$)
            <input inputMode="decimal" value={pedagio} onChange={(e) => setPedagio(e.target.value)} placeholder="0,00" />
          </label>
          <label>
            Estacionamento por viagem (R$)
            <input inputMode="decimal" value={estacionamento} onChange={(e) => setEstacionamento(e.target.value)} placeholder="0,00" />
          </label>
        </div>

        <div className="calculo">
          <div>
            <small>Combustível ({valorCampo(r.litros) || '0'} l para {valorCampo(r.kmTotal) || '0'} km)</small>
            <strong>{reais(r.combustivel)}</strong>
          </div>
          <div>
            <small>Pedágios e estacionamento</small>
            <strong>{reais(r.extras)}</strong>
          </div>
          <div>
            <small>Custo aproximado</small>
            <strong className="grande-valor">{reais(r.total)}</strong>
          </div>
        </div>
        <small className="suave">Use "Nº de viagens" para somar a prévia e o dia do evento no mesmo endereço.</small>
      </div>
    </section>
  )
}
