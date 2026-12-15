import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decide, overlap, suite } from '../src/matching.ts'
const cases = JSON.parse(readFileSync('backend/matching_cases.json', 'utf8'))
test('variant evidence with mixed digits, conflicting capacities and missing model', () => {
  for (const [id, expected] of Object.entries({
    d01: 'match',
    d02: 'different',
    t02: 'different',
    t03: 'review',
    t04: 'review',
    t10: 'review',
    t12: 'match',
    t22: 'different',
  })) {
    const row = cases.find((r: { id: string }) => r.id === id)
    assert.equal(row.expected, expected)
    assert.equal(decide(row).label, expected)
    assert.equal(decide({ left: row.right, right: row.left }).label, expected)
  }
  assert.equal(decide({ left: 'unknown phone', right: 'unknown phone' }).label, 'review')
  assert.equal(
    overlap({ left: 'Galaxy A55 5G 128GB RAM 8GB', right: 'Galaxy A55 5G 256GB RAM 8GB' }, 65),
    'match',
  )
})
test('export four disjoint batches for each candidate, no development examples', () => {
  const rows = [0, 1, 2, 3].flatMap((i) => suite(cases, 'test', i).cases)
  assert.equal(new Set(rows.map((r) => r.input)).size, 24)
  assert.ok(
    rows.every((r) =>
      cases.some(
        (c: { left: string; right: string; split: string }) =>
          c.split === 'test' && r.input === 'Title A: ' + c.left + '\nTitle B: ' + c.right,
      ),
    ),
  )
})
