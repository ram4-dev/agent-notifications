import type { Board } from '@vercel/board'
import { loadForWatcher } from './asks'
import { pushNewAsk } from './push'

export async function notifyNewAsk(board: Board, id: string): Promise<void> {
  const ask = await loadForWatcher(board, id)
  if (ask.status !== 'open') return
  const sent = await pushNewAsk(ask)
  console.log(`[notify] ask ${ask.id} from ${ask.agent} on ${ask.project}: push to ${sent} device(s)`)
}
