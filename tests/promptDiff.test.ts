import test from 'node:test'
import assert from 'node:assert/strict'
import { compare, compatible } from '../src/promptDiff.ts'
import type { Report } from '../src/arenaData.ts'
const report = (prompt: string, passed: number, reasons: (string | null)[]): Report => ({
  config: {
    mode: 'import',
    models: ['a', 'b'],
    prompt,
    validator: 'exact',
    cases: [
      { input: 'one', expected: '1' },
      { input: 'two', expected: '2' },
    ],
  },
  created: '',
  fingerprint: '',
  versions: { engine: '1' },
  results: ['a', 'b'].map((id, i) => ({
    id,
    model: id,
    offer: { input: '1', output: '2' } as never,
    passed: i ? passed : 2,
    interval: [],
    medianMs: null,
    timed: 0,
    cost: null,
    perSuccess: i ? '0.2' : null,
    rows: reasons.map((reason) => ({ reason, inputTokens: 2, outputTokens: 3, cost: null, output: '' })),
  })),
})
test('requires identical conditions and ordered cases', () => {
  const a = report('old', 2, [null, null]),
    b = report('new', 1, [null, 'miss'])
  assert.equal(compatible(a, b), true)
  const changed = report('new', 1, ['miss', null])
  assert.deepEqual(compare(a, b)[0].regressions, [1])
  assert.deepEqual(compare(a, changed)[0].regressions, [0])
  const other = report('new', 1, [null, 'miss'])
  other.config.cases.reverse()
  assert.equal(compatible(a, other), false)
})
