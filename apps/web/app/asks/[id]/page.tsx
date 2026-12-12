import { ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import { AskError, getAsk } from '@/lib/asks'
import { requireOwner } from '@/lib/session'
import { AskDetail, Project } from '../../components'

export default async function AskPage({ params }: { params: Promise<{ id: string }> }) {
  const caller = await requireOwner()
  const { id } = await params
  const ask = await getAsk(caller, id).catch(error => {
    if (error instanceof AskError && error.status === 404) notFound()
    throw error
  })
  return <main className="standalone">
    <header className="toolbar"><a className="back" href="/"><ArrowLeft size={18}/>Bandeja</a><Project name={ask.project}/></header>
    <AskDetail ask={ask} now={Date.now()} />
  </main>
}
