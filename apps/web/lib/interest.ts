import { team } from './board'
import { CHANNEL } from './constants'

const channel = `${CHANNEL}/hosting`

export async function recordInterest(id: string) {
  await team.post(channel, {
    id: `hosting-${id}`,
    text: 'Interés en hosting gestionado',
    labels: { an: 'hosting-interest' },
    noSync: true,
  })
}

export async function interestCounts() {
  const now = Date.now()
  const counts = { total: 0, week: 0, month: 0 }
  let before: string | undefined
  do {
    const page = await team.threads({ channel, label: { an: 'hosting-interest' }, limit: 100, before })
    for (const { message } of page.threads) {
      if (message.deleted) continue
      const age = (now - Date.parse(message.createdAt)) / 86_400_000
      counts.total++
      if (age < 7) counts.week++
      if (age < 30) counts.month++
    }
    before = page.older ?? undefined
  } while (before)
  return counts
}
