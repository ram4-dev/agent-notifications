import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateAskInput, validateAnswerInput, ValidationError, isAgentName } from '../dist/index.js'

test('defaults: question, p2, not blocking', () => {
  const a = validateAskInput({ project: 'web', title: '¿Uso Postgres?', context: 'Necesito elegir la base del proyecto.' })
  assert.equal(a.kind, 'question')
  assert.equal(a.priority, 'p2')
  assert.equal(a.blocking, false)
  assert.deepEqual(a.options, [])
})

test('options make it a decision unless kind is given', () => {
  assert.equal(validateAskInput({ project: 'web', title: 't', context: 'ctx', options: ['a', 'b'] }).kind, 'decision')
  assert.equal(validateAskInput({ project: 'web', title: 't', context: 'ctx', options: ['a'], kind: 'question' }).kind, 'question')
})

test('rejects missing context and incomplete decisions', () => {
  assert.throws(() => validateAskInput({ project: 'web', title: 't' }), /context/)
  assert.throws(() => validateAskInput({ project: 'web', title: 't', context: '   ' }), /context/)
  assert.throws(() => validateAskInput({ project: 'web', title: 't', context: 'ctx', kind: 'decision' }), /at least 2 options/)
  assert.throws(() => validateAskInput({ project: 'web', title: 't', context: 'ctx', kind: 'decision', options: ['a'] }), /at least 2 options/)
  assert.throws(() => validateAskInput({ project: 'web', title: 't', context: 'ctx', options: ['solo'] }), /at least 2 options/)
  assert.doesNotThrow(() => validateAskInput({ project: 'web', title: 't', context: 'ctx', kind: 'decision', options: ['a', 'b'] }))
})

test('rejects bad input', () => {
  assert.throws(() => validateAskInput({ title: 't' }), ValidationError)
  assert.throws(() => validateAskInput({ project: 'web', title: 't', context: 'ctx', priority: 'p9' }), /priority/)
  assert.throws(() => validateAskInput({ project: 'a\nb', title: 't', context: 'ctx' }), /project/)
  assert.throws(() => validateAskInput({ project: 'web', title: 't', context: 'ctx', blocking: 'yes' }), /blocking/)
  assert.throws(() => validateAskInput('x'), ValidationError)
})

test('answer takes text or a choice', () => {
  assert.deepEqual(validateAnswerInput({ choice: 'B' }), { text: 'B', choice: 'B' })
  assert.deepEqual(validateAnswerInput({ text: 'dale' }), { text: 'dale' })
  assert.throws(() => validateAnswerInput({}), /required/)
})

test('agent names', () => {
  assert.ok(isAgentName('grokbot'))
  assert.ok(isAgentName('claude-mac'))
  assert.ok(!isAgentName('Claude'))
  assert.ok(!isAgentName('1bot'))
})
