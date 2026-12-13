import type { Board } from '@vercel/board'
import { parseWake, type Ask } from '@agent-notifications/core'
import { loadForWatcher } from './asks'

function answerText(ask: Ask): string {
  return [
    `Rama respondió tu pregunta #${ask.id} (${ask.project}): "${ask.title}"`,
    '',
    ask.answer?.choice ? `Eligió: ${ask.answer.choice}` : '',
    `Respuesta: ${ask.answer?.text}`,
  ].filter(Boolean).join('\n')
}

async function wakeCapy(ask: Ask, threadId: string): Promise<void> {
  const key = process.env.CAPY_API_KEY
  if (!key) throw new Error('CAPY_API_KEY is not set')
  const res = await fetch(`https://api.capy.ai/api/v1/threads/${encodeURIComponent(threadId)}/message`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ text: answerText(ask), delivery: 'steer', clientKey: `an-answer-${ask.id}` }),
  })
  if (!res.ok) throw new Error(`capy send-message ${res.status}: ${await res.text()}`)
}

async function wakeWebhook(ask: Ask, url: string): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ event: 'agent-answer', ask }),
    signal: AbortSignal.timeout(8_000),
  })
  if (!res.ok) throw new Error(`wake webhook ${res.status}`)
}

export async function wakeAgent(board: Board, id: string): Promise<void> {
  const ask = await loadForWatcher(board, id)
  if (ask.status !== 'answered' || !ask.answer) return
  const wake = parseWake(ask.wake)
  if (wake.kind === 'capy') {
    await wakeCapy(ask, wake.threadId)
    await board.label(id, { set: { status: 'delivered' }, if: { status: 'answered' } })
    return
  }
  if (wake.kind === 'http') {
    await wakeWebhook(ask, wake.url)
    await board.label(id, { set: { status: 'delivered' }, if: { status: 'answered' } })
    return
  }
  console.log(`[wake] ask ${ask.id} answered; ${ask.agent} (${ask.wake ?? 'no wake'}) reads it on its next check`)
}
