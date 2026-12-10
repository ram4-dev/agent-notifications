import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateAskInput, validateAnswerInput, ValidationError, isAgentName } from '../dist/index.js'

test('defaults: question, p2, not blocking', () => {
  const a = validateAskInput({ project: 'web', title: '¿Uso Postgres?' })
  assert.equal(a.kind, 'question')
  assert.equal(a.priority, 'p2')
  assert.equal(a.blocking, false)
  assert.deepEqual(a.options, [])
})

test('options make it a decision unless kind is given', () => {
  assert.equal(validateAskInput({ project: 'web', title: 't', options: ['a', 'b'] }).kind, 'decision')
  assert.equal(validateAskInput({ project: 'web', title: 't', options: ['a'], kind: 'question' }).kind, 'question')
})

test('rejects bad input', () => {
  assert.throws(() => validateAskInput({ title: 't' }), ValidationError)
  assert.throws(() => validateAskInput({ project: 'web', title: 't', priority: 'p9' }), /priority/)
  assert.throws(() => validateAskInput({ project: 'a\nb', title: 't' }), /project/)
  assert.throws(() => validateAskInput({ project: 'web', title: 't', blocking: 'yes' }), /blocking/)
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
