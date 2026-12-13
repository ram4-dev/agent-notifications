import { listAsks } from '@/lib/asks'
import { byUrgency } from '@/lib/order'
import { owner } from '@/lib/session'
import { Inbox } from './inbox'
import { Landing } from './site/landing'

export default async function Home() {
  const caller = await owner()
  if (!caller) return <Landing/>
  const [open, answered, delivered] = await Promise.all([
    listAsks(caller, { status: 'open' }),
    listAsks(caller, { status: 'answered' }),
    listAsks(caller, { status: 'delivered' }),
  ])
  const recent = [...answered, ...delivered]
    .sort((a, b) => (b.answer?.at ?? b.createdAt).localeCompare(a.answer?.at ?? a.createdAt))
  return <Inbox open={open.sort(byUrgency)} recent={recent} now={Date.now()} />
}
