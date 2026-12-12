import { ArrowLeft } from 'lucide-react'
import { Brand } from './components'

export default function NotFound() {
  return <main className="login">
    <div className="notice">
      <Brand/>
      <h1>No encontramos esta página.</h1>
      <a href="/"><ArrowLeft size={16}/>Volver a la bandeja</a>
    </div>
  </main>
}
