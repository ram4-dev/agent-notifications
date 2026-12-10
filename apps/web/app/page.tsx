import type { Ask } from '@agent-notifications/core'
import { listAsks } from '@/lib/asks'
import { byUrgency } from '@/lib/order'
import { requireOwner } from '@/lib/session'
import { logout } from './actions'
import { AskCard } from './components'
import { PushToggle } from './push-toggle'

export const dynamic = 'force-dynamic'

export default async function Inbox({ searchParams }: { searchParams: Promise<{ respondida?: string }> }) {
  const caller = await requireOwner()
  const [open, answered, delivered, params] = await Promise.all([
    listAsks(caller, { status: 'open' }),
    listAsks(caller, { status: 'answered' }),
    listAsks(caller, { status: 'delivered' }),
    searchParams,
  ])
  const recent: Ask[] = [...answered, ...delivered]
    .sort((a, b) => (b.answer?.at ?? b.createdAt).localeCompare(a.answer?.at ?? a.createdAt))
    .slice(0, 15)
  return (
    <main>
      <header>
        <h1>Pendientes {open.length > 0 && <span className="muted">({open.length})</span>}</h1>
        <form action={logout}>
          <button className="ghost">Salir</button>
        </form>
      </header>
      {params.respondida && <div className="ok">Respuesta enviada.</div>}
      <PushToggle />
      {open.length === 0 ? <div className="empty">Nada pendiente.</div> : open.sort(byUrgency).map((a) => <AskCard key={a.id} ask={a} />)}
      {recent.length > 0 && (
        <>
          <h2>Respondidas</h2>
          {recent.map((a) => (
            <AskCard key={a.id} ask={a} />
          ))}
        </>
      )}
    </main>
  )
}
