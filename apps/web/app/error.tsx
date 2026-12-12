'use client'

import { RefreshCw } from 'lucide-react'
import { Brand } from './components'

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <main className="login">
    <div className="notice" role="alert">
      <Brand/>
      <h1>No pudimos cargar la bandeja.</h1>
      <button className="primary" onClick={retry}><RefreshCw size={16}/>Volver a intentar</button>
    </div>
  </main>
}
