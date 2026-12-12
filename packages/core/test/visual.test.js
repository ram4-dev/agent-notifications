import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildVisualDoc, parseVisuals, visualProblem, VISUAL_CSP } from '../dist/index.js'

const chart = '<svg viewBox="0 0 10 10"><rect width="4" height="9" fill="var(--an-accent)"/></svg>'

test('buildVisualDoc isolates the frame and keeps inline scripts', () => {
  const doc = buildVisualDoc(chart)
  assert.ok(doc.startsWith('<!doctype html>'))
  assert.ok(doc.includes(VISUAL_CSP))
  assert.ok(doc.includes(chart))
  assert.ok(doc.includes("postMessage({an:'visual'"))
  assert.ok(doc.includes('--an-accent'))
})

test('an external resource is rejected before it renders blank', () => {
  assert.match(visualProblem('<script src="https://cdn.example/chart.js"></script>'), /afuera/)
  assert.match(visualProblem('<img src="//example.com/a.png">'), /afuera/)
  assert.match(visualProblem('<iframe srcdoc="x"></iframe>'), /iframe/)
  assert.match(visualProblem('<html><body>x</body></html>'), /fragmento/)
  assert.match(visualProblem('<div style="position: fixed"></div>'), /fixed/)
  assert.equal(visualProblem(chart), undefined)
})

test('parseVisuals keeps titles and defaults to none', () => {
  assert.deepEqual(parseVisuals(undefined), [])
  assert.deepEqual(parseVisuals([{ html: ' ' + chart + ' ', title: ' Latencia ' }]), [{ html: chart, title: 'Latencia' }])
  assert.deepEqual(parseVisuals([{ html: chart }]), [{ html: chart }])
})

test('parseVisuals enforces the limits', () => {
  assert.throws(() => parseVisuals([{ html: chart }, { html: chart }, { html: chart }]), /more than 2/)
  assert.throws(() => parseVisuals([{}]), /html is required/)
  assert.throws(() => parseVisuals('x'), /must be a list/)
  assert.throws(() => parseVisuals([{ html: 'x'.repeat(5001) }]), /longer than 5000/)
})
