import { ArrowLeft } from 'lucide-react'
import { requireOwner } from '@/lib/session'
import { interestCounts } from '@/lib/interest'
import s from '../site/site.module.css'

export const metadata = { title: 'Interés en hosting · Agent Inbox', robots: { index: false } }

export default async function Interest() {
  await requireOwner()
  const { total, week, month } = await interestCounts()
  return <main className={s.stats}>
    <a href="/"><ArrowLeft size={16}/>Bandeja</a>
    <h1>Interés en hosting</h1>
    <dl>
      <div><dt>Total</dt><dd>{total}</dd></div>
      <div><dt>Últimos 30 días</dt><dd>{month}</dd></div>
      <div><dt>Últimos 7 días</dt><dd>{week}</dd></div>
    </dl>
    <p>Contamos el primer clic en «Me interesa el hosting» por navegador. Tus clics con sesión iniciada y las visitas directas a «Próximamente» no suman. La cookie dura un año; cambiar de dispositivo o borrar las cookies puede contar dos veces a la misma persona.</p>
    <a href="/inicio">Ver la landing →</a>
  </main>
}
