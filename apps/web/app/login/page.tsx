'use client'

import { useActionState } from 'react'
import { login } from '../actions'

export default function Login() {
  const [state, action, pending] = useActionState(login, {})
  return (
    <main>
      <h1 style={{ marginBottom: 16 }}>Agent inbox</h1>
      <form action={action}>
        <input type="password" name="key" placeholder="Key de owner" autoComplete="current-password" required />
        {state.error && <div className="error">{state.error}</div>}
        <button disabled={pending}>Entrar</button>
      </form>
    </main>
  )
}
