import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateAskInput, ValidationError } from '../dist/index.js'

const chart = '<svg viewBox="0 0 10 10"><rect width="4" height="9"/></svg>'

test('an ask carries visuals', () => {
  const ask = validateAskInput({ project: 'web', title: 't', context: 'ctx', visuals: [{ html: chart, title: 'Carga' }] })
  assert.deepEqual(ask.visuals, [{ html: chart, title: 'Carga' }])
})

test('visuals default to an empty list', () => {
  assert.deepEqual(validateAskInput({ project: 'web', title: 't', context: 'ctx' }).visuals, [])
})

test('a bad visual is a validation error, not a crash', () => {
  assert.throws(() => validateAskInput({ project: 'web', title: 't', context: 'ctx', visuals: [{ html: '<script src="https://x/y.js"></script>' }] }), ValidationError)
})
