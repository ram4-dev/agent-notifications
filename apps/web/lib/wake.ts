import type { Board } from '@vercel/board'
import { loadForWatcher } from './asks'

export async function wakeAgent(board: Board, id: string): Promise<void> {
  const ask = await loadForWatcher(board, id)
  if (ask.status !== 'answered' || !ask.answer) return
  const [kind, target] = (ask.wake ?? '').split(/:(.*)/s)
  if (kind === 'capy' && target) {
    const key = process.env.CAPY_API_KEY
    if (!key) {
      console.log(`[wake] capy key missing; ${ask.agent} will read ask ${ask.id} on its next check`)
      return
    }
    const text = [
      `Rama respondió tu pregunta #${ask.id} (${ask.project}): "${ask.title}"`,
      '',
      ask.answer.choice ? `Eligió: ${ask.answer.choice}` : '',
      `Respuesta: ${ask.answer.text}`,
    ].filter(Boolean).join('\n')
    const res = await fetch(`https://api.capy.ai/api/v1/threads/${encodeURIComponent(target)}/message`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ text, delivery: 'steer', clientKey: `an-answer-${ask.id}` }),
    })
    if (!res.ok) throw new Error(`capy send-message ${res.status}: ${await res.text()}`)
    await board.label(id, { set: { status: 'delivered' }, if: { status: 'answered' } })
    return
  }
  console.log(`[wake] ask ${ask.id} answered; ${ask.agent} (${ask.wake ?? 'no wake'}) reads it on its next check`)
}
