import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseWake, wakeProblem, validateAskInput } from '../dist/index.js'

test('parseWake reads the harness and its target', () => {
  assert.deepEqual(parseWake('capy:jam_abc'), { kind: 'capy', threadId: 'jam_abc' })
  assert.deepEqual(parseWake('https://hooks.example.com/an?x=1'), { kind: 'http', url: 'https://hooks.example.com/an?x=1' })
  assert.deepEqual(parseWake(undefined), { kind: 'none' })
  assert.deepEqual(parseWake('claude:session-1'), { kind: 'none', ref: 'claude:session-1' })
  assert.deepEqual(parseWake('capy:'), { kind: 'none', ref: 'capy:' })
})

test('a webhook cannot point at a private address', () => {
  assert.equal(wakeProblem('https://hooks.example.com/an'), undefined)
  assert.match(wakeProblem('http://localhost:8788/answer'), /privada/)
  assert.match(wakeProblem('http://127.0.0.1/answer'), /privada/)
  assert.match(wakeProblem('http://192.168.1.10:8080/x'), /privada/)
  assert.match(wakeProblem('http://169.254.169.254/latest/meta-data'), /privada/)
  assert.equal(wakeProblem('http://api.internal:9000/x'), undefined)
})

test('an ask rejects a private wake url', () => {
  assert.throws(() => validateAskInput({ project: 'web', title: 't', context: 'ctx', wake: 'http://127.0.0.1/x' }), /privada/)
  assert.equal(validateAskInput({ project: 'web', title: 't', context: 'ctx', wake: 'https://hooks.example.com/x' }).wake, 'https://hooks.example.com/x')
})
