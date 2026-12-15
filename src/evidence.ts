import type { Offer } from './types'
import { cost, type Load, type Money } from './engine.ts'
// Wilson 95% score interval for independent Bernoulli outcomes.
export function interval(passed: number, n: number) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(passed) || n < 1 || passed < 0 || passed > n)
    throw new RangeError('Invalid sample')
  const z = 1.95996398454,
    p = passed / n,
    d = 1 + (z * z) / n,
    center = p + (z * z) / (2 * n)
  const radius = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)
  return [Math.max(0, (center - radius) / d), Math.min(1, (center + radius) / d)]
}
export type Evidence = { n: string; minimum: string; counts: Record<string, string> }
export function score(items: Offer[], w: Load, m: Money, e: Evidence) {
  const n = Number(e.n)
  if (!Number.isInteger(n) || n < 1 || n > 1e6) return []
  const sample = items.flatMap((o) => {
    const c = cost(o, w, m),
      hits = Number(e.counts[o.id])
    if (!c || !e.counts[o.id] || !Number.isSafeInteger(hits) || hits < 0 || hits > n) return []
    const rate = hits / n
    return [
      {
        o,
        rate,
        hits,
        range: interval(hits, n),
        perSuccess: hits ? c.total.mul(n).div(w.requests).div(hits) : null,
      },
    ]
  })
  return sample.map((p) => ({
    ...p,
    efficient:
      p.perSuccess !== null &&
      !sample.some(
        (q) =>
          q.perSuccess &&
          p.perSuccess &&
          q.rate >= p.rate &&
          q.perSuccess.lte(p.perSuccess) &&
          (q.rate > p.rate || q.perSuccess.lt(p.perSuccess)),
      ),
  }))
}
