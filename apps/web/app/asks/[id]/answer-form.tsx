'use client'

import { useActionState } from 'react'
import { LoaderCircle, MessageSquareText, Send } from 'lucide-react'
import { answer } from '../../actions'

export function AnswerForm({ id, hasOptions }: { id: string; hasOptions: boolean }) {
  const [state, action, pending] = useActionState(answer, {})
  const prompt = hasOptions ? 'Comentario opcional' : 'Escribí tu respuesta'
  return <form className="reply" id="reply" action={action}>
    {state.error && <p className="error" role="alert">{state.error}</p>}
    <div className="composer">
      <input type="hidden" name="id" value={id}/>
      <MessageSquareText size={19}/>
      <textarea name="text" rows={1} aria-label={prompt} placeholder={prompt + '…'} required={!hasOptions}
        maxLength={hasOptions ? 3798 : 4000}
        onInput={({currentTarget: el}) => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px' }}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) event.currentTarget.form?.requestSubmit()
        }}/>
      <button className="primary" disabled={pending} aria-label="Responder">
        <span>{pending ? 'Enviando' : 'Responder'}</span>{pending ? <LoaderCircle className="spin" size={17}/> : <Send size={16}/>}
      </button>
    </div>
  </form>
}
