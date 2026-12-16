import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDataset, sampleCSV, templateCSV } from '../src/dataset.ts'

test('parses BOM, CRLF, escaped quotes, multiline fields, and abstentions', () => {
  const parsed = parseDataset('\uFEFFinput,expected,A\r\n"question\r\ncontinued","say ""yes""",\r\n')
  assert.deepEqual(parsed, {
    models: ['A'],
    rows: [{ input: 'question\r\ncontinued', expected: 'say "yes"', predictions: [''] }],
  })
})

test('accepts zero model columns and Persian samples', () => {
  assert.equal(parseDataset('input,expected\nx,y').rows.length, 1)
  const sample = parseDataset(sampleCSV)
  assert.equal(sample.models.join(','), 'Model A,Model B')
  assert.equal(sample.rows.length, 12)
  assert.equal(sample.rows.filter((r) => r.predictions[0] === '').length, 2)
  assert.equal(sample.rows.filter((r) => r.predictions[0] === r.expected).length, 9)
  assert.equal(sample.rows.filter((r) => r.predictions[1] === r.expected).length, 12)
  assert.equal(sample.rows.filter((r) => (r.predictions[0] || r.predictions[1]) === r.expected).length, 11)
  assert.equal(parseDataset(templateCSV).rows.length, 1)
})

test('rejects malformed, duplicate, and ragged data with stable codes', () => {
  for (const [csv, code] of [
    ['input,expected\n"x,y', 'MALFORMED_CSV'],
    ['input,expected\nx,y\nx,z', 'INVALID_ROWS'],
    ['input,expected,A\nx,y', 'INVALID_ROWS'],
    ['input,expected\nx,y,z', 'INVALID_ROWS'],
  ]) {
    assert.throws(() => parseDataset(csv), new RegExp(code))
  }
})
