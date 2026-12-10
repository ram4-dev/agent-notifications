import { createHash } from 'node:crypto'
import { sendNotification, setVapidDetails, type PushSubscription } from 'web-push'
import type { Ask } from '@agent-notifications/core'
import { kindLabel } from '@agent-notifications/core'
import { team } from './board'
import { CHANNEL } from './constants'

export const PUSH_CHANNEL = CHANNEL.replace(/\/[^/]+$/, '/push')

type Stored = { id: string; subscription: PushSubscription }

function configured(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  if (!pub || !priv) return false
  setVapidDetails(process.env.VAPID_SUBJECT || 'https://agent-notifications-seven.vercel.app', pub, priv)
  return true
}

function endpointKey(endpoint: string): string {
  return createHash('sha256').update(endpoint).digest('hex').slice(0, 32)
}

async function stored(): Promise<Stored[]> {
  const page = await team.threads({ channel: PUSH_CHANNEL, label: { an: 'push' }, limit: 100 })
  const out: Stored[] = []
  for (const t of page.threads) {
    if (t.message.deleted) continue
    try {
      out.push({ id: t.message.id, subscription: JSON.parse(t.message.text) })
    } catch {}
  }
  return out
}

export async function saveSubscription(subscription: PushSubscription): Promise<void> {
  if (!subscription?.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) throw new Error('bad subscription')
  const key = endpointKey(subscription.endpoint)
  const existing = await team.threads({ channel: PUSH_CHANNEL, label: { an: 'push', endpoint: key }, limit: 1 })
  if (existing.threads.some((t) => !t.message.deleted)) return
  await team.post(PUSH_CHANNEL, {
    text: JSON.stringify({ endpoint: subscription.endpoint, keys: subscription.keys }),
    labels: { an: 'push', endpoint: key },
    noSync: true,
  })
}

export async function removeSubscription(endpoint: string): Promise<void> {
  const key = endpointKey(endpoint)
  for (const s of await stored()) if (endpointKey(s.subscription.endpoint) === key) await team.delete(s.id)
}

export async function pushNewAsk(ask: Ask): Promise<number> {
  if (!configured()) return 0
  const payload = JSON.stringify({
    title: `${ask.priority.toUpperCase()} · ${ask.project}${ask.blocking ? ' · bloquea' : ''}`,
    body: `${kindLabel(ask.kind)}: ${ask.title}`,
    url: `/asks/${ask.id}`,
    tag: ask.id,
  })
  let sent = 0
  for (const s of await stored()) {
    try {
      await sendNotification(s.subscription, payload, { TTL: 24 * 3600, urgency: ask.priority === 'p0' || ask.priority === 'p1' ? 'high' : 'normal' })
      sent++
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) await team.delete(s.id)
      else console.error(`[push] ${status ?? ''} ${(error as Error).message}`)
    }
  }
  return sent
}
