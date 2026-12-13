import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commandFor, answerText } from '../dist/adapters.js'
import { deliver } from '../dist/main.js'

const ask = (wake) => ({
  id: 'm1', project: 'web', title: '¿Postgres?', context: '', kind: 'question', priority: 'p2',
  blocking: false, options: [], links: [], visuals: [], agent: 'claude', status: 'answered',
  createdAt: '2026-12-12T00:00:00Z', ...(wake ? { wake } : {}),
  answer: { text: 'Sí, Postgres', at: '2026-12-12T01:00:00Z' },
})

test('each harness gets its own command', () => {
  assert.deepEqual(commandFor(ask('codex:sess-1')).args.slice(0, 3), ['queue', '--thread', 'sess-1'])
  assert.ok(commandFor(ask('codex:sess-1')).args.includes('--resume'))
  assert.deepEqual(commandFor(ask('opencode:abc')).args.slice(0, 3), ['run', '-s', 'abc'])
  assert.deepEqual(commandFor(ask('opencode:abc'), { AN_OPENCODE_SERVER: 'http://localhost:4096' }).args.slice(0, 4),
    ['run', '--attach', 'http://localhost:4096', '-s'])
  assert.deepEqual(commandFor(ask('pi:s1')).args.slice(0, 3), ['--session', 's1', '-p'])
  assert.deepEqual(commandFor(ask('claude:s2')).args.slice(0, 3), ['--resume', 's2', '-p'])
})

test('a shell wake gets the answer in the environment', () => {
  const command = commandFor(ask('shell:echo "$AN_ANSWER" > /tmp/an'))
  assert.equal(command.file, '/bin/sh')
  assert.equal(command.env.AN_ANSWER, 'Sí, Postgres')
  assert.equal(command.env.AN_ASK_ID, 'm1')
})

test('capy and webhooks are the gateway’s job, not the daemon’s', () => {
  assert.equal(commandFor(ask('capy:jam_1')), null)
  assert.equal(commandFor(ask('https://hooks.example.com/x')), null)
  assert.equal(commandFor(ask()), null)
  assert.equal(commandFor(ask('claude-code:zzz')), null)
})

test('the answer text names the ask and the choice', () => {
  const text = answerText({ ...ask(), answer: { text: 'ambas', choice: 'Ambas', at: '' } })
  assert.match(text, /#m1/)
  assert.match(text, /Eligió: Ambas/)
  assert.match(text, /Respuesta: ambas/)
})

test('deliver skips what it cannot route and never acks it', () => {
  const lines = []
  assert.equal(deliver(ask(), (l) => lines.push(l)), 'skip')
  assert.equal(deliver(ask('capy:jam'), () => {}), 'skip')
  assert.equal(deliver(ask('codex:s1'), () => {}), 'sent')
})
