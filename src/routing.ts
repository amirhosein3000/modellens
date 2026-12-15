import { Decimal } from 'decimal.js'
import { cost, type Load, type Money } from './engine.ts'
import { decide, type Fixture } from './matching.ts'
import type { Offer } from './types'
export function project(
  offer: Offer,
  w: Load,
  m: Money,
  rows: Fixture[],
  mode: 'both' | 'different' | 'none',
  cache: number,
  fee: string,
) {
  const reference = cost(offer, w, m)
  if (!reference || !rows.length) return null
  const decisions = rows.map((row) => {
    const label = decide(row).label
    const auto = mode !== 'none' && (label === 'different' || (mode === 'both' && label === 'match'))
    return { id: row.id, label, auto, correct: label === row.expected }
  })
  const auto = decisions.filter((x) => x.auto)
  const calls = new Decimal(w.requests)
    .mul(rows.length - auto.length)
    .div(rows.length)
    .mul(100 - cache)
    .div(100)
    .ceil()
  const baseline = reference.total
  const overhead = new Decimal(fee || '0').mul(w.requests).div(1000)
  const routed = reference.total.mul(calls).div(w.requests).plus(overhead)
  return {
    decisions,
    accepted: auto.length,
    errors: auto.filter((x) => !x.correct).length,
    baseline,
    routed,
    overhead,
    calls: calls.toNumber(),
    difference: baseline.minus(routed),
  }
}
