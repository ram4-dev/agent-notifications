import { board } from '@vercel/board'
import { CHANNEL } from './constants'
import { notifyNewAsk } from './notify'
import { wakeAgent } from './wake'

export const team = board({
  watch: {
    notify: {
      tail: CHANNEL,
      run: async ({ event, board }) => {
        if (event.type !== 'message.posted' || !event.message || event.message.re !== null) return
        await notifyNewAsk(board, event.message.id)
      },
    },
    wake: {
      tail: `${CHANNEL} --label status=answered`,
      run: async ({ event, board }) => {
        if (event.type !== 'labels.changed' || event.payload.set.status !== 'answered') return
        await wakeAgent(board, String(event.payload.id))
      },
    },
  },
})

export type Team = typeof team
