import { useEffect, useState, type FormEvent } from 'react'
import { CAMPOS_AJUSTES, lerAjustes, salvarAjustes, type Ajustes as TipoAjustes } from '../lib/configuracoes'
import { mascaraCpf, mascaraTelefone } from '../lib/formatos'

const vazio = Object.fromEntries(CAMPOS_AJUSTES.map((c) => [c, null])) as unknown as TipoAjustes

export default function Ajustes() {
  const [a, setA] = useState<TipoAjustes>(vazio)
  const [msg, setMsg] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    lerAjustes().then(setA).catch((e) => setErro(e.message))
  }, [])

  const campo = (k: keyof TipoAjustes, rotulo: string, extra: { placeholder?: string; mascara?: (v: string) => string; inputMode?: 'numeric' | 'email' | 'tel' } = {}) => (
    <label>
      {rotulo}
      <input
        value={a[k] ?? ''}
        inputMode={extra.inputMode}
        placeholder={extra.placeholder}
        onChange={(e) => setA((x) => ({ ...x, [k]: extra.mascara ? extra.mascara(e.target.value) : e.target.value }))}
      />
    </label>
  )

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setMsg(null)
    setSalvando(true)
    try {
      await salvarAjustes(a)
      setMsg('Ajustes salvos.')
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section>
      <header className="titulo">
        <h1>Ajustes</h1>
      </header>
      <form className="formulario" onSubmit={salvar}>
        <fieldset>
          <legend>Meu espaço</legend>
          {campo('espaco_endereco', 'Endereço do espaço (onde faço as prévias)', { placeholder: 'Rua, número, sala, bairro, cidade - UF, CEP' })}
        </fieldset>

        <fieldset>
          <legend>Meus dados no contrato</legend>
          <p className="pequeno">Aparecem como "PENTEADISTA" nos contratos gerados.</p>
          {campo('contratada_nome', 'Nome completo')}
          <div className="linha">
            {campo('contratada_nacionalidade', 'Nacionalidade', { placeholder: 'brasileira' })}
            {campo('contratada_estado_civil', 'Estado civil', { placeholder: 'casada' })}
          </div>
          <div className="linha">
            {campo('contratada_rg', 'RG')}
            {campo('contratada_cpf', 'CPF', { mascara: mascaraCpf, inputMode: 'numeric' })}
          </div>
          {campo('contratada_endereco', 'Endereço residencial', { placeholder: 'Rua, número, apto, bairro, cidade - UF, CEP' })}
          <div className="linha">
            {campo('contratada_email', 'E-mail', { inputMode: 'email' })}
            {campo('contratada_telefone', 'Telefone', { mascara: mascaraTelefone, inputMode: 'tel' })}
          </div>
          <div className="linha">
            {campo('chave_pix', 'Chave Pix (como sai no contrato)', { placeholder: 'chave CPF 000.000.000-00 (NOME - Banco)' })}
            {campo('cidade_contrato', 'Cidade da assinatura', { placeholder: 'Curitiba-PR' })}
          </div>
        </fieldset>

        {erro && <p className="erro">{erro}</p>}
        {msg && <p className="ok">{msg}</p>}
        <div className="acoes">
          <button className="primario" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </section>
  )
}
