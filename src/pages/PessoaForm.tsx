import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { dataBR } from '../lib/datas'
import { buscarCep, cpfValido, mascaraCep, mascaraCpf, mascaraTelefone } from '../lib/formatos'
import { buscarPessoa, cronogramasDaPessoa, excluirPessoa, pessoaVazia, ROTULO_TIPO, salvarPessoa, TIPOS, type PessoaInput, type TipoPessoa } from '../lib/pessoas'

type Campo = Exclude<keyof PessoaInput, 'tipo'>

export default function PessoaForm() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [dados, setDados] = useState<PessoaInput>(pessoaVazia)
  const [carregando, setCarregando] = useState(Boolean(id))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [cronogramas, setCronogramas] = useState<Awaited<ReturnType<typeof cronogramasDaPessoa>>>([])

  useEffect(() => {
    if (!id) return
    buscarPessoa(id)
      .then(({ id: _i, created_at: _c, updated_at: _u, ...resto }) => setDados(resto))
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
    cronogramasDaPessoa(id).then(setCronogramas).catch(() => {})
  }, [id])

  const valor = (campo: Campo) => dados[campo] ?? ''
  const definir = (campo: Campo, v: string) => setDados((d) => ({ ...d, [campo]: v === '' ? null : v }))

  async function aoSairDoCep() {
    const end = await buscarCep(dados.cep ?? '')
    if (end) setDados((d) => ({ ...d, logradouro: end.logradouro || d.logradouro, bairro: end.bairro || d.bairro, cidade: end.cidade, uf: end.uf }))
  }

  async function aoSairDoCepEvento() {
    const end = await buscarCep(dados.evento_cep ?? '')
    if (end)
      setDados((d) => ({
        ...d,
        evento_logradouro: end.logradouro || d.evento_logradouro,
        evento_bairro: end.bairro || d.evento_bairro,
        evento_cidade: end.cidade,
        evento_uf: end.uf,
      }))
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    if (dados.cpf && !cpfValido(dados.cpf)) {
      setErro('CPF inválido. Confira os números.')
      return
    }
    setSalvando(true)
    try {
      await salvarPessoa({ ...dados, nome: dados.nome.trim() }, id)
      navegar('/pessoas')
    } catch (e) {
      setErro((e as Error).message)
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!id || !window.confirm(`Excluir o cadastro de ${dados.nome}?`)) return
    try {
      await excluirPessoa(id)
      navegar('/pessoas')
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  if (carregando) return <p className="suave">Carregando…</p>

  const texto = (campo: Campo, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, mascara?: (v: string) => string) => (
    <label>
      {rotulo}
      <input value={valor(campo)} onChange={(e) => definir(campo, mascara ? mascara(e.target.value) : e.target.value)} {...props} />
    </label>
  )

  return (
    <section>
      <header className="titulo">
        <h1>{id ? 'Editar cadastro' : 'Novo cadastro'}</h1>
      </header>
      <form className="formulario" onSubmit={salvar}>
        <fieldset>
          <legend>Tipo</legend>
          <div className="chips">
            {TIPOS.map((t) => (
              <button type="button" key={t} className={dados.tipo === t ? 'chip ativo' : 'chip'} onClick={() => setDados((d) => ({ ...d, tipo: t as TipoPessoa }))}>
                {ROTULO_TIPO[t]}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Dados pessoais</legend>
          <label>
            Nome completo *
            <input required value={dados.nome} onChange={(e) => setDados((d) => ({ ...d, nome: e.target.value }))} />
          </label>
          <div className="linha">
            {texto('cpf', 'CPF', { inputMode: 'numeric', placeholder: '000.000.000-00' }, mascaraCpf)}
            {texto('rg', 'RG')}
          </div>
          <div className="linha">
            {texto('data_nascimento', 'Data de nascimento', { type: 'date' })}
            {texto('telefone', 'Telefone / WhatsApp', { inputMode: 'tel' }, mascaraTelefone)}
          </div>
          <div className="linha">
            {texto('email', 'E-mail', { type: 'email' })}
            {texto('instagram', 'Instagram', { placeholder: '@' })}
          </div>
        </fieldset>

        <fieldset>
          <legend>Endereço</legend>
          <div className="linha">
            <label>
              CEP
              <input inputMode="numeric" value={valor('cep')} onChange={(e) => definir('cep', mascaraCep(e.target.value))} onBlur={aoSairDoCep} placeholder="00000-000" />
            </label>
            {texto('numero', 'Número')}
          </div>
          {texto('logradouro', 'Rua / Avenida')}
          <div className="linha">
            {texto('complemento', 'Complemento')}
            {texto('bairro', 'Bairro')}
          </div>
          <div className="linha">
            {texto('cidade', 'Cidade')}
            {texto('uf', 'UF', { maxLength: 2 }, (v) => v.toUpperCase())}
          </div>
        </fieldset>

        {dados.tipo !== 'aluna' && (
          <fieldset>
            <legend>Local do evento</legend>
            <small className="suave">Usado no deslocamento e nos cronogramas. Se ela fechar outro evento, é só atualizar aqui.</small>
            {texto('evento_local_nome', 'Nome do local', { placeholder: 'Salão, igreja, hotel…' })}
            <div className="linha">
              <label>
                CEP
                <input inputMode="numeric" value={valor('evento_cep')} onChange={(e) => definir('evento_cep', mascaraCep(e.target.value))} onBlur={aoSairDoCepEvento} placeholder="00000-000" />
              </label>
              {texto('evento_numero', 'Número')}
            </div>
            {texto('evento_logradouro', 'Rua / Avenida / Estrada')}
            <div className="linha">
              {texto('evento_bairro', 'Bairro')}
              {texto('evento_cidade', 'Cidade')}
              {texto('evento_uf', 'UF', { maxLength: 2 }, (v) => v.toUpperCase())}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend>Observações</legend>
          <textarea rows={4} value={valor('observacoes')} onChange={(e) => definir('observacoes', e.target.value)} />
        </fieldset>

        {id && (
          <fieldset>
            <legend>Cronogramas</legend>
            {cronogramas.length === 0 && <small className="suave">Nenhum cronograma para ela ainda.</small>}
            <ul className="lista">
              {cronogramas.map((c) => (
                <li key={c.id}>
                  <Link to={`/cronogramas/${c.id}`} className="cartao item">
                    <div>
                      <strong>{c.titulo}</strong>
                      <small className="suave">{[dataBR(c.data), c.local].filter(Boolean).join(' · ')}</small>
                    </div>
                    <span className="etiqueta">{c.itens.length} horários</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link to={`/cronogramas/novo?pessoa=${id}`} className="botao">
              + Novo cronograma para ela
            </Link>
          </fieldset>
        )}

        {id && (
          <fieldset>
            <legend>Contratos</legend>
            <small className="suave">Os contratos gerados para ela vão aparecer aqui quando o modelo de contrato estiver pronto.</small>
          </fieldset>
        )}

        {erro && <p className="erro">{erro}</p>}
        <div className="acoes">
          {id && (
            <button type="button" className="perigo" onClick={excluir}>
              Excluir
            </button>
          )}
          <button type="button" onClick={() => navegar('/pessoas')}>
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
