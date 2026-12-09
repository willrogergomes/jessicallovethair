import type { InputHTMLAttributes } from 'react'
import { diaDaSemana } from '../lib/datas'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value'> & { value: string }

/** Campo de data com o dia da semana em destaque ao lado. */
export default function CampoData({ value, ...resto }: Props) {
  const valida = /^\d{4}-\d{2}-\d{2}$/.test(value)
  const dia = valida ? diaDaSemana(value) : ''
  const fimDeSemana = valida && [0, 6].includes(new Date(`${value}T12:00`).getDay())
  return (
    <div className="campo-data">
      <input type="date" value={value} {...resto} />
      {dia && <span className={fimDeSemana ? 'dia-semana fds' : 'dia-semana'}>{dia.replace('-feira', '')}</span>}
    </div>
  )
}
