import { test } from 'node:test'
import assert from 'node:assert/strict'
import { channelEvent, pushAnswers } from '../dist/tools.js'

const answered = { id: 'm1', project: 'web', title: '¿Postgres?', status: 'answered', answer: { text: 'Sí', choice: 'Sí', at: '' } }

test('channel event carries the answer and the ask id', () => {
  const e = channelEvent(answered)
  assert.equal(e.method, 'notifications/claude/channel')
  assert.match(e.params.content, /eligió "Sí"/)
  assert.deepEqual(e.params.meta, { ask_id: 'm1', project: 'web' })
})

test('pushAnswers notifies then acks each answer', async () => {
  const log = []
  const server = { server: { notification: async (n) => log.push(['notify', n.params.meta.ask_id]) } }
  const client = { answers: async () => [answered], ack: async (id) => log.push(['ack', id]) }
  assert.equal(await pushAnswers(server, client), 1)
  assert.deepEqual(log, [['notify', 'm1'], ['ack', 'm1']])
})
