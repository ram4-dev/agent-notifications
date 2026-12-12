'use client'

import { useActionState, useState } from 'react'
import { ArrowRight, Eye, EyeOff, KeyRound, LoaderCircle, LockKeyhole } from 'lucide-react'
import { login } from '../actions'
import { Brand } from '../components'

export default function Login() {
  const [state, action, pending] = useActionState(login, {})
  const [visible, setVisible] = useState(false)
  return <main className="login">
    <form action={action}>
      <Brand/>
      <h1>Entrá a tu bandeja</h1>
      <p>Revisá las preguntas de tus agentes y respondelas en un solo lugar.</p>
      <label htmlFor="key">Clave de acceso</label>
      <div className="secret">
        <KeyRound size={18}/>
        <input type={visible ? 'text' : 'password'} id="key" name="key" placeholder="Pegá tu clave de propietario" autoComplete="current-password" required/>
        <button type="button" aria-label={visible ? 'Ocultar clave' : 'Mostrar clave'} className="icon" onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff/> : <Eye/>}
        </button>
      </div>
      {state.error && <div className="error" role="alert">La clave no es válida. Revisala y volvé a intentar.</div>}
      <button className="primary" disabled={pending}>{pending ? 'Entrando…' : 'Entrar'}{pending ? <LoaderCircle className="spin" size={18}/> : <ArrowRight size={18}/>}</button>
      <small><LockKeyhole size={14}/>Acceso privado</small>
    </form>
  </main>
}
