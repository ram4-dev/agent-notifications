import { LoaderCircle } from 'lucide-react'
import { Brand } from './components'

export default function Loading() {
  return <main className="login">
    <div className="notice" role="status">
      <Brand/>
      <p><LoaderCircle className="spin" size={18}/>Cargando…</p>
    </div>
  </main>
}
