import test from 'node:test'
import assert from 'node:assert/strict'
import { offers, legacy } from '../src/catalog.ts'
import { cost, initial, frontier, interpret, prices, digits } from '../src/engine.ts'
import { interval, score } from '../src/evidence.ts'
import { format } from '../src/format.ts'
const usd = { unit: 'USD' } as const
const [luna, sonnet, gemini] = offers
const hv = offers.find((o) => o.apiId === 'openai/gpt-6-luna')!
test('snapshots are attributable, unique and positive', () => {
  assert.equal(new Set(offers.map((o) => o.id)).size, offers.length)
  for (const o of offers) {
    assert.match(o.source, /^https:/)
    assert.ok(Date.parse(o.collected) <= Date.now())
    assert.ok(+o.input > 0 && +o.output > 0)
    if (o.identity === 'uncertain') assert.deepEqual(o.features, [])
  }
  assert.ok(!offers.some((o) => o.id === 'anthropic-sonnet-45'))
  assert.equal(offers.filter((o) => !legacy(o)).length, 12)
})
test('input, output, total and fractional token charges', () => {
  const c = cost(luna, initial, usd)!
  assert.equal(c.input.toString(), '1')
  assert.equal(c.output.toString(), '1.5')
  assert.equal(c.total.toString(), '2.5')
  assert.equal(cost(gemini, { requests: 1, input: 2, output: 1 }, usd)!.total.toFixed(), '0.000002')
  assert.equal(cost(sonnet, initial, usd)!.total.toString(), '75')
})
test('no implicit exchange and native quote wins', () => {
  assert.equal(prices(luna, { unit: 'IRT' }), null)
  assert.equal(prices(hv, { unit: 'IRT', rate: '999' })![0].toString(), '33600')
  assert.equal(cost(hv, initial, { unit: 'IRR' })!.total.toString(), '8400000')
  assert.equal(cost(luna, initial, { unit: 'IRR', rate: '456.78' })!.total.toString(), '11419.5')
})
test('money formatting preserves small values', () => {
  assert.equal(
    format(false, usd).cash(cost(luna, { input: 1, output: 1, requests: 1 }, usd)!.total),
    '$0.0000006',
  )
})
test('intent recognizes Persian numerals and explicit requirements', () => {
  assert.equal(digits('۱۲۳٬۴۵۶٫۷'), '123456.7')
  const i = interpret('استخراج JSON از تصویر با ۱۲ هزار درخواست', offers)
  assert.equal(i.requests, 12000)
  assert.deepEqual(i.features, ['vision', 'json'])
  assert.equal(i.text, '')
  assert.equal(interpret('I need a coding assistant for 5k requests', offers).requests, 5000)
  assert.equal(interpret('Claude Sonnet 4.6', offers).text, 'claude sonnet 4.6')
})
test('estimated cost frontier excludes dominated and unavailable quotes', () => {
  const f = frontier([sonnet, luna, hv], initial, usd)
  assert.deepEqual(
    f.map((p) => p.efficient),
    [true, true, false],
  )
  assert.equal(frontier(offers, initial, { unit: 'IRT' }).length, 7)
})
test('no wins, missing, impossible count and zero sample', () => {
  assert.throws(() => interval(0, 0))
  const result = score([luna, sonnet, gemini], initial, usd, {
    n: '100',
    counts: { [luna.id]: '0', [sonnet.id]: '110' },
    minimum: '0',
  })
  assert.equal(result.length, 1)
  assert.equal(result[0].perSuccess, null)
})
test('cost per success can reverse price order', () => {
  const r = score([luna, gemini], initial, usd, {
    n: '100',
    counts: { [luna.id]: '10', [gemini.id]: '100' },
    minimum: '0',
  })
  assert.equal(r[0].perSuccess!.toString(), '0.0025')
  assert.equal(r[1].perSuccess!.toString(), '0.0007')
  assert.deepEqual(
    r.map((p) => p.efficient),
    [false, true],
  )
  assert.ok(Math.abs(interval(50, 100)[0] - 0.40383) < 0.0001)
})
