import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@agent-notifications/core'
import { main } from '../dist/main.js'

test('chat CLI uses the project and issue, not a caller-provided author', async () => {
  const calls = []
  const client = new Client({ url: 'http://local', key: 'example', fetch: async (url, init) => {
    calls.push([url, init.body && JSON.parse(init.body)])
    return Response.json({ message: { id: '12' }, messages: [], conversations: [] })
  } })
  const args = ['--project', 'demo', '--repo', 'Team/Repo', '--issue', '42']
  const lines = []
  for (const cmd of [['post', 'hola', '--request-id', 'abc'], ['read'], ['list']]) {
    await main(['chat', ...cmd, ...args], client, str => lines.push(str))
  }
  assert.equal(lines[0], '12')
  assert.deepEqual(calls[0][1], { project: 'demo', repo: 'team/repo', issue: 42, text: 'hola', requestId: 'abc' })
  assert.match(calls[1][0], /conversations\?project=demo&repo=team%2Frepo&issue=42$/)
  assert.match(calls[2][0], /conversations\?project=demo$/)
  await assert.rejects(main(['chat', 'post', ' ', ...args], client), /mensaje/)
  await assert.rejects(main(['chat', 'read', '--project', 'demo', '--repo', 'a/b'], client), /issue/)
  assert.equal(calls.length, 3)
})
