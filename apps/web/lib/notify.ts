import { kindLabel, priorityLabel } from '@agent-notifications/core'
import type { Board } from '@vercel/board'
import { loadForWatcher } from './asks'

export async function notifyNewAsk(board: Board, id: string): Promise<void> {
  const ask = await loadForWatcher(board, id)
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chat = process.env.TELEGRAM_CHAT_ID
  if (!token || !chat) {
    console.log(`[notify] new ask ${ask.id} from ${ask.agent} on ${ask.project}: ${ask.title}`)
    return
  }
  const header = `${ask.priority === 'p0' ? '🔴' : ask.priority === 'p1' ? '🟠' : '⚪️'} ${ask.project} · ${kindLabel(ask.kind)} · ${priorityLabel(ask.priority)}${ask.blocking ? ' · bloquea' : ''}`
  const context = ask.context.length > 600 ? `${ask.context.slice(0, 600)}…` : ask.context
  const text = [header, '', ask.title, context && `\n${context}`, `\n— ${ask.agent} · #${ask.id}`].filter(Boolean).join('\n')
  const buttons = ask.options.map((o, i) => [{ text: o.slice(0, 60), callback_data: `a:${ask.id}:${i}` }])
  const base = process.env.AN_PUBLIC_URL
  if (base) buttons.push([{ text: 'Abrir', url: `${base.replace(/\/+$/, '')}/asks/${ask.id}` } as never])
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chat,
      text,
      reply_markup: { inline_keyboard: buttons, ...(buttons.length ? {} : {}) },
      link_preview_options: { is_disabled: true },
    }),
  })
  if (!res.ok) throw new Error(`telegram sendMessage ${res.status}: ${await res.text()}`)
}
