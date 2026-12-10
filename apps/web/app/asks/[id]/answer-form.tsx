'use client'

import { useActionState } from 'react'
import { answer } from '../../actions'

export function AnswerForm({ id, options }: { id: string; options: string[] }) {
  const [state, action, pending] = useActionState(answer, {})
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {options.length > 0 && (
        <div className="options">
          {options.map((o) => (
            <label className="option" key={o}>
              <input type="radio" name="choice" value={o} required />
              {o}
            </label>
          ))}
        </div>
      )}
      <textarea name="text" placeholder={options.length ? 'Comentario (opcional)' : 'Tu respuesta'} required={options.length === 0} />
      {state.error && <div className="error">{state.error}</div>}
      <button disabled={pending}>{pending ? 'Enviando…' : 'Responder'}</button>
    </form>
  )
}
