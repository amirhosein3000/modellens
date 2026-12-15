import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prices, initial } from '../src/engine.ts'
import { offers } from '../src/catalog.ts'
import { sellers } from '../src/sellers.ts'
import iran from '../backend/iran_offers.json' with { type: 'json' }
import type { Offer } from '../src/types'
test('rial-only price, no automatic conversion or capability inheritance', () => {
  const o = iran[0] as Offer
  assert.equal(prices(o, { unit: 'USD' }), null)
  assert.equal(prices(o, { unit: 'USD', rate: '100000' })![0].toString(), '0.41')
  assert.equal(prices(o, { unit: 'IRR' })![1].toString(), '2048000')
  assert.equal(prices(o, { unit: 'IRT' })![1].toString(), '204800')
  const peers = sellers(o, [...offers, o], initial, { unit: 'USD' })
  assert.equal(peers.length, 3)
  assert.equal(peers.at(-1)?.total, undefined)
  assert.deepEqual(o.features, [])
})
