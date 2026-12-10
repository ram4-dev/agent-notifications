import { notFound } from 'next/navigation'
import { getAsk } from '@/lib/asks'
import { requireOwner } from '@/lib/session'
import { AskMeta } from '../../components'
import { AnswerForm } from './answer-form'

export const dynamic = 'force-dynamic'

export default async function AskPage({ params }: { params: Promise<{ id: string }> }) {
  const caller = await requireOwner()
  const { id } = await params
  const ask = await getAsk(caller, id).catch(() => null)
  if (!ask) notFound()
  return (
    <main>
      <header>
        <a href="/" className="muted">← Bandeja</a>
      </header>
      <AskMeta ask={ask} />
      <div className="title" style={{ fontSize: 20 }}>{ask.title}</div>
      {ask.repo && <div className="muted">{ask.repo}</div>}
      {ask.context && <div className="context">{ask.context}</div>}
      {ask.links.length > 0 && (
        <ul className="links">
          {ask.links.map((l) => (
            <li key={l}>{/^https?:\/\//.test(l) ? <a href={l} target="_blank" rel="noreferrer">{l}</a> : l}</li>
          ))}
        </ul>
      )}
      {ask.status === 'open' ? (
        <AnswerForm id={ask.id} options={ask.options} />
      ) : (
        <div className="card">
          <div className="muted">{ask.status === 'cancelled' ? 'El agente la canceló.' : ask.status === 'delivered' ? 'Respondida y entregada al agente.' : 'Respondida; el agente todavía no la leyó.'}</div>
          {ask.answer && <div className="answer">{ask.answer.text}</div>}
        </div>
      )}
    </main>
  )
}
