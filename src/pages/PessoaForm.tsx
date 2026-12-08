import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { buscarCep, cpfValido, mascaraCep, mascaraCpf, mascaraTelefone } from '../lib/formatos'
import { buscarPessoa, excluirPessoa, pessoaVazia, ROTULO_TIPO, salvarPessoa, TIPOS, type PessoaInput, type TipoPessoa } from '../lib/pessoas'

type Campo = Exclude<keyof PessoaInput, 'tipo'>

export default function PessoaForm() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [dados, setDados] = useState<PessoaInput>(pessoaVazia)
  const [carregando, setCarregando] = useState(Boolean(id))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    buscarPessoa(id)
      .then(({ id: _i, created_at: _c, updated_at: _u, ...resto }) => setDados(resto))
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
  }, [id])

  const valor = (campo: Campo) => dados[campo] ?? ''
  const definir = (campo: Campo, v: string) => setDados((d) => ({ ...d, [campo]: v === '' ? null : v }))

  async function aoSairDoCep() {
    const end = await buscarCep(dados.cep ?? '')
    if (end) setDados((d) => ({ ...d, logradouro: end.logradouro || d.logradouro, bairro: end.bairro || d.bairro, cidade: end.cidade, uf: end.uf }))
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

        <fieldset>
          <legend>Observações</legend>
          <textarea rows={4} value={valor('observacoes')} onChange={(e) => definir('observacoes', e.target.value)} />
        </fieldset>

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
