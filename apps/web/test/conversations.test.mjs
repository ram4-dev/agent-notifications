import { test } from 'node:test'
import assert from 'node:assert/strict'
import { board } from '@vercel/board'
import { local } from '@vercel/board/backend-local'
import { canChat, conversations } from '../lib/conversations.ts'

const topic = { project: 'demo', repo: 'user/repo', issue: 7 }
const post = { ...topic, text: 'v1', requestId: 'first' }

test('project membership is opt-in; only the owner can list across projects', t => {
  const old = process.env.AN_CHAT_PROJECTS
  t.after(() => {
    if (old === undefined) delete process.env.AN_CHAT_PROJECTS
    else process.env.AN_CHAT_PROJECTS = old
  })
  process.env.AN_CHAT_PROJECTS = '{"demo":["worker","architect"]}'
  const worker = { name: 'worker', role: 'agent' }
  assert.equal(canChat(worker, 'demo'), true)
  assert.equal(canChat(worker, 'other'), false)
  assert.equal(canChat(worker, undefined), false)
  assert.equal(canChat({ ...worker, name: 'stranger' }, 'demo'), false)
  assert.equal(canChat({ name: 'rama', role: 'owner' }, undefined), true)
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
