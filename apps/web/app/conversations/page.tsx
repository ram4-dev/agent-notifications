import { requireOwner } from '@/lib/session'
import { Chat } from './chat'
import './chat.css'

export default async function ConversationsPage() {
  await requireOwner()
  return <Chat/>
}
