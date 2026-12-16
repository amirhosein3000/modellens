import test from 'node:test'
import assert from 'node:assert/strict'
import { prepare, compare, pythonRoute } from '../src/play.ts'
import { sampleCSV } from '../src/dataset.ts'
test('cheapest feasible route changes with quality, missing prices stay unknown', () => {
  const d = prepare(sampleCSV)
  const run = (target: number) => compare(d, ['1', '6'], '12000', target, false).best
  assert.equal(run(75).a, 0)
  assert.equal(run(90).b, 1)
  assert.equal(run(90).monthly?.toString(), '24')
  assert.equal(run(95).a, 1)
  assert.equal(compare(d, ['', ''], '1', 90, false).best, undefined)
  assert.equal(compare(d, ['0', ''], '1', 75, false).best.monthly?.toString(), '0')
  assert.ok(pythonRoute(['a', 'b']).includes('["a","b"]'))
})
test('unseen query excludes itself, normalisation is opt-in', () => {
  const d = prepare('input,expected\nred car,A\nred bus,a\nshoe,B')
  assert.equal(compare(d, ['0'], '1', 1, false).routes[0].hits, 0)
  assert.equal(compare(d, ['0'], '1', 1, true).routes[0].hits, 2)
})
import { measured } from '../src/measured.ts'
test('measured CPU evidence has exactly 16 labelled cases and no hidden execution errors', () => {
  const d = prepare(measured)
  assert.equal(d.rows.length, 16)
  assert.ok(
    d.rows.every((r) =>
      r.predictions.every((p) => ['shipping', 'billing', 'refund', 'technical'].includes(p)),
    ),
  )
  assert.deepEqual(
    compare(d, ['', ''], '1', 90, false).routes.map((r) => r.hits),
    [5, 9],
  )
})
