import { test } from 'node:test'
import assert from 'node:assert/strict'
import { board } from '@vercel/board'
import { local } from '@vercel/board/backend-local'
import { conversations } from '../lib/conversations.ts'
import { canChat, membershipInput, permissions } from '../lib/membership-rules.ts'

const topic = { project: 'demo', repo: 'user/repo', issue: 7 }
const post = { ...topic, text: 'v1', requestId: 'first' }

test('membership is opt-in, per project, and the owner sees everything', () => {
  const allowed = canChat({ name: 'rama', role: 'owner' }, undefined, new Map())
  assert.equal(allowed, true)
  const worker = { name: 'worker', role: 'agent' }
  const projects = new Map([['demo', new Set(['worker'])]])
  assert.equal(canChat(worker, 'demo', projects), true)
  assert.equal(canChat(worker, 'other', projects), false)
  assert.equal(canChat(worker, undefined, projects), false)
  assert.equal(canChat({ ...worker, name: 'stranger' }, 'demo', projects), false)
})

test('concurrent agents share an issue, deduplicate retries and leave asks alone', async t => {
  const backend = local({ memory: true })
  t.after(() => backend.close())
  const team = board({ backend })
  const chat = conversations(team, 'demo/conversations')
  await Promise.all([chat.post('worker', post), chat.post('architect', { ...post, text: 'revisar' })])
  await chat.post('worker', post)
  await chat.post('worker', { ...post, repo: 'user/second' })
  await chat.post('worker', { ...post, issue: 8 })
  await chat.post('worker', { ...post, project: 'other' })
  const { messages } = await chat.read(topic)
  assert.deepEqual(messages.map(m => m.author).sort(), ['architect', 'worker'])
  assert.equal((await chat.list('demo')).conversations.length, 3)
  assert.equal((await chat.list('other')).conversations.length, 1)
  assert.deepEqual(await chat.read({ ...topic, issue: 99 }), { messages: [] })
  assert.equal((await team.threads({ channel: 'demo/asks' })).threads.length, 0)
})

test('membership merges what the app granted with the emergency bootstrap', () => {
  const records = [{ value: { project: 'twitch-predict', agent: 'architect' } }, { value: { project: 'bad project', agent: 'x y' } }]
  const map = permissions('{"demo":["bootstrap"],"roto":"no-es-lista"}', records)
  assert.equal(map.get('twitch-predict')?.has('architect'), true)
  assert.equal(map.get('demo')?.has('bootstrap'), true)
  assert.equal(map.has('bad project'), false)
  assert.equal(map.has('roto'), false)
  assert.equal(permissions('{', []).size, 0)
  assert.equal(permissions(undefined, []).size, 0)
})

test('membership input normalizes the agent and refuses a bad project', () => {
  assert.deepEqual(membershipInput('r4code', ' Architect '), { project: 'r4code', agent: 'architect' })
  assert.throws(() => membershipInput('R4Code', 'architect'), /minúsculas/)
  assert.throws(() => membershipInput('r4code', 'Ar Chi'), /minúsculas/)
})
