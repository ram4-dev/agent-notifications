import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@agent-notifications/core'
import { main } from '../dist/main.js'

function fakeClient(calls) {
  const ask = { id: 'm1', project: 'web', title: 't', status: 'open', priority: 'p2', context: '', kind: 'question', blocking: false, options: [], links: [], agent: 'a', createdAt: '' }
  return new Client({
    url: 'http://x',
    key: 'k',
    fetch: async (url, init) => {
      calls.push({ url: String(url), method: init.method, body: init.body ? JSON.parse(init.body) : undefined, auth: init.headers.authorization })
      return new Response(JSON.stringify({ ask, asks: [ask] }), { status: 200 })
    },
  })
}

test('ask posts the fields and prints the id', async () => {
  const calls = []
  const lines = []
  const code = await main(['ask', '¿Uso', 'Postgres?', '--project', 'web', '--option', 'Sí', '--option', 'No', '--priority', 'p1', '--wake', 'capy:abc'], fakeClient(calls), (s) => lines.push(s))
  assert.equal(code, 0)
  assert.deepEqual(lines, ['m1'])
  assert.equal(calls[0].url, 'http://x/api/v1/asks')
  assert.equal(calls[0].auth, 'Bearer k')
  assert.equal(calls[0].body.title, '¿Uso Postgres?')
  assert.deepEqual(calls[0].body.options, ['Sí', 'No'])
  assert.equal(calls[0].body.wake, 'capy:abc')
})

test('answers lists answered asks', async () => {
  const calls = []
  await main(['answers'], fakeClient(calls), () => {})
  assert.equal(calls[0].url, 'http://x/api/v1/asks?status=answered')
})

test('ack needs an id', async () => {
  await assert.rejects(main(['ack'], fakeClient([]), () => {}), /falta el id/)
})
