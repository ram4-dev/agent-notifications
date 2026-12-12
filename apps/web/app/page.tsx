import { listAsks } from '@/lib/asks'
import { byUrgency } from '@/lib/order'
import { requireOwner } from '@/lib/session'
import { Inbox } from './inbox'

export default async function Home() {
  const caller = await requireOwner()
  const [open, answered, delivered] = await Promise.all([
    listAsks(caller, { status: 'open' }),
    listAsks(caller, { status: 'answered' }),
    listAsks(caller, { status: 'delivered' }),
  ])
  const recent = [...answered, ...delivered]
    .sort((a, b) => (b.answer?.at ?? b.createdAt).localeCompare(a.answer?.at ?? a.createdAt))
  return <Inbox open={open.sort(byUrgency)} recent={recent} now={Date.now()} />
}
