import { rmSync, writeFileSync } from 'node:fs'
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
  const code = await main(['ask', '¿Uso', 'Postgres?', '--project', 'web', '--context', 'necesito elegir la base', '--option', 'Sí', '--option', 'No', '--priority', 'p1', '--wake', 'capy:abc'], fakeClient(calls), (s) => lines.push(s))
  assert.equal(code, 0)
  assert.deepEqual(lines, ['m1'])
  assert.equal(calls[0].url, 'http://x/api/v1/asks')
  assert.equal(calls[0].auth, 'Bearer k')
  assert.equal(calls[0].body.title, '¿Uso Postgres?')
  assert.deepEqual(calls[0].body.options, ['Sí', 'No'])
  assert.equal(calls[0].body.wake, 'capy:abc')
})

test('ask attaches an html file as a visual, titled from <title>', async () => {
  const calls = []
  const file = new URL('./chart.html', import.meta.url)
  writeFileSync(file, '<title>Latencia p95</title><svg viewBox="0 0 10 10"><rect width="4" height="9"/></svg>')
  try {
    await main(['ask', '¿Subimos el límite?', '--project', 'web', '--context', 'el límite actual es 60', '--html', file.pathname], fakeClient(calls), () => {})
  } finally {
    rmSync(file)
  }
  assert.deepEqual(calls[0].body.visuals, [{ title: 'Latencia p95', html: '<title>Latencia p95</title><svg viewBox="0 0 10 10"><rect width="4" height="9"/></svg>' }])
})

test('ask rejects a missing context or an incomplete decision before calling the gateway', async () => {
  const calls = []
  await assert.rejects(main(['ask', '¿Migro?', '--project', 'web', '--kind', 'decision'], fakeClient(calls), () => {}), /context/)
  assert.equal(calls.length, 0)
  await assert.rejects(main(['ask', '¿Migro?', '--project', 'web', '--context', 'hay que migrar la tabla', '--kind', 'decision', '--option', 'Ahora'], fakeClient(calls), () => {}), /at least 2 options/)
  assert.equal(calls.length, 0)
  await assert.rejects(main(['ask', '¿Migro?', '--project', 'web', '--context', 'hay que migrar la tabla', '--kind', 'decision'], fakeClient(calls), () => {}), /at least 2 options/)
  assert.equal(calls.length, 0)
})

test('answers lists answered asks', async () => {
  const calls = []
  await main(['answers'], fakeClient(calls), () => {})
  assert.equal(calls[0].url, 'http://x/api/v1/asks?status=answered')
})

test('ack needs an id', async () => {
  await assert.rejects(main(['ack'], fakeClient([]), () => {}), /falta el id/)
})
