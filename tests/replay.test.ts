import test from 'node:test'
import assert from 'node:assert/strict'
import { rank, replay } from '../src/replay.ts'
import type { Result } from '../src/arenaData.ts'
const a = {
  id: 'a',
  rows: [
    { output: 'wrong', reason: 'mismatch', cost: '0.01', latencyMs: 1 },
    { output: '{', reason: 'invalid_json', cost: '0.02', latencyMs: 3 },
  ],
} as Result
const b = {
  id: 'b',
  rows: [
    { output: 'correct', reason: null, cost: '0.08', latencyMs: 4 },
    { output: 'correct', reason: null, cost: '0.12', latencyMs: 5 },
  ],
} as Result
const limits = {
  min: 50,
  reliability: 100,
  latency: null,
  requests: 1000,
  overhead: '0.5',
  budget: null,
}
test('fallback only on visible errors, include both costs and serial timing', () => {
  const p = replay(a, b, limits)
  assert.equal(p.retries, 1)
  assert.equal(p.passes, 1)
  assert.equal(p.median, 4.5)
  assert.equal(p.total?.toString(), '0.151')
  assert.equal(p.monthly?.toString(), '75.5')
  assert.equal(p.perSuccess?.toString(), '0.151')
  assert.equal(rank([a, b], limits, true).best.second, 'b')
  assert.equal(rank([a, b], { ...limits, min: 95 }, true).best.first, 'b')
  assert.equal(rank([a, b], { ...limits, latency: 4 }, true).best, undefined)
  assert.equal(rank([a, b], { ...limits, budget: '75' }, true).best, undefined)
})
test('unknowns and skipped calls cannot manufacture savings', () => {
  const x = structuredClone(a)
  x.rows[1].cost = null
  delete x.rows[1].latencyMs
  assert.equal(replay(x, b, limits).monthly, null)
  assert.equal(replay(x, b, limits).median, null)
  x.rows[1].cost = '0'
  x.rows[1].error = 'skipped'
  assert.equal(replay(x, b, limits).eligible, false)
})
