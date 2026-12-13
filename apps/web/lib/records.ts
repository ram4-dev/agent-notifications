import { team } from './board'

export interface StoredRow<T> {
  id: string
  value: T
  labels: Record<string, string>
  createdAt: string
}

export async function listRecords<T>(channel: string, label: Record<string, string> = {}): Promise<StoredRow<T>[]> {
  const page = await team.threads({ channel, label: { an: label.an ?? channel.split('/').pop()!, ...label }, limit: 200 })
  const out: StoredRow<T>[] = []
  for (const thread of page.threads) {
    if (thread.message.deleted) continue
    try {
      out.push({ id: thread.message.id, value: JSON.parse(thread.message.text) as T, labels: thread.message.labels, createdAt: thread.message.createdAt })
    } catch {}
  }
  return out
}

export async function saveRecord(channel: string, value: unknown, labels: Record<string, string>, id?: string): Promise<string> {
  const message = await team.post(channel, { text: JSON.stringify(value), labels, noSync: true, ...(id ? { id } : {}) })
  return message.id
}

export async function deleteRecord(id: string): Promise<void> {
  await team.delete(id)
}
