import test from 'node:test'
import assert from 'node:assert/strict'
import { offers } from '../src/catalog.ts'
import { project } from '../src/routing.ts'
import { overlap, score, decide, type Fixture } from '../src/matching.ts'
import challenge from '../backend/challenge_cases.json' with { type: 'json' }
const rows = challenge as Fixture[]
const w = { requests: 150000, input: 180, output: 8 }
test('challenge evidence remains reproducible and abstentions are not counted as merges', () => {
  const rules = score(rows, (x) => decide(x).label)
  assert.deepEqual([rules.correct, rules.falseMerges, rules.reviews], [9, 0, 8])
  assert.equal(score(rows, (x) => overlap(x, 55)).falseMerges, 2)
  assert.equal(overlap({ left: '', right: '' }, 55), 'review')
})
test('routing applies cache only after local decisions and charges overhead on every input', () => {
  const m = { unit: 'USD' as const }
  const route = project(offers[0], w, m, rows, 'both', 25, '0.01')!
  assert.equal(route.calls, 75000)
  assert.equal(route.overhead.toString(), '1.5')
  assert.ok(route.routed.eq(route.baseline.div(2).plus('1.5')))
  assert.equal(project(offers[0], w, m, rows, 'none', 0, '')!.difference.toString(), '0')
  assert.equal(project(offers[0], w, { unit: 'IRR' }, rows, 'both', 0, '0'), null)
})
