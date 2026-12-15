import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grade, validateExpected } from '../src/browserGrade.ts'

test('exact grading trims only outer whitespace', () => {
  assert.equal(grade('exact', ' x ', 'x'), null)
  assert.equal(grade('exact', 'x', ' y '), 'mismatch')
})
test('JSON number precision, missing fields, extras and type', () => {
  assert.equal(grade('json', '{"n":9007199254740993}', '{"n":9007199254740993}'), null)
  assert.equal(grade('json', '{"x":1}', '{}'), 'missing_field')
  assert.equal(grade('json', '{"x":1}', '{"x":1,"y":2}'), null)
  assert.equal(grade('json', '{"x":1}', '{"x":"1"}'), 'wrong_type')
})
test('duplicate keys and malformed input are invalid', () => {
  assert.equal(grade('json', '{}', '{"a":1,"a":2}'), 'invalid_json')
  assert.equal(grade('number', '1', 'NaN'), 'invalid_number')
})
test('expected validator shape and recursion limit', () => {
  assert.equal(validateExpected('json', '{}'), true)
  assert.equal(validateExpected('json', '[]'), false)
  assert.equal(validateExpected('number', '1e3'), true)
  const deep = '['.repeat(34) + '0' + ']'.repeat(34)
  assert.equal(grade('json', deep, deep), 'invalid_json')
})
