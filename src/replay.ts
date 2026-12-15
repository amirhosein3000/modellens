import { Decimal } from 'decimal.js'
import type { Outcome, Result } from './arenaData.ts'
export type Limits = {
  requests: number
  min: number
  latency: number | null
  reliability: number
  overhead: string
  budget: string | null
}
export const retry = (r: Outcome) =>
  !!r.error || r.output.trim() === '' || r.reason === 'invalid_json' || r.reason === 'invalid_number'
export function replay(primary: Result, secondary: Result | null, limits: Limits) {
  const n = primary.rows.length
  const routeFee = new Decimal(secondary ? limits.overhead : 0).div(1000)
  const rows = primary.rows.map((r, i) => {
    const fallback = secondary && retry(r) ? secondary.rows[i] : null
    const final = fallback ?? r
    const latency =
      r.latencyMs === undefined || (fallback && fallback.latencyMs === undefined)
        ? null
        : r.latencyMs + (fallback?.latencyMs ?? 0)
    const skipped = r.error === 'skipped' || fallback?.error === 'skipped'
    const cost =
      skipped || r.cost === null || fallback?.cost === null
        ? null
        : new Decimal(r.cost).plus(fallback?.cost ?? 0).plus(routeFee)
    return {
      index: i,
      rerouted: !!fallback,
      passed: final.reason === null,
      reason: final.reason,
      reliable: !final.error,
      latency,
      cost,
    }
  })
  const times = rows.flatMap((r) => (r.latency === null ? [] : [r.latency])).sort((a, b) => a - b)
  const median =
    times.length !== n ? null : (times[Math.floor((n - 1) / 2)] + times[Math.floor(n / 2)]) / 2
  const passes = rows.filter((r) => r.passed).length
  const reliable = rows.filter((r) => r.reliable).length
  const total = rows.every((r) => r.cost !== null)
    ? rows.reduce((s, r) => s.plus(r.cost!), new Decimal(0))
    : null
  const monthly = total?.mul(limits.requests).div(n) ?? null
  const perSuccess = passes && total ? total.div(passes) : null
  const eligible =
    !!perSuccess &&
    passes * 100 >= limits.min * n &&
    reliable * 100 >= limits.reliability * n &&
    (limits.latency === null || (median !== null && median <= limits.latency)) &&
    (limits.budget === null || !!monthly?.lte(limits.budget))
  return {
    first: primary.id,
    second: secondary?.id ?? null,
    passes,
    reliable,
    median,
    rows,
    total,
    monthly,
    perSuccess,
    eligible,
    retries: rows.filter((r) => r.rerouted).length,
  }
}
export function rank(results: Result[], limits: Limits, allow: boolean) {
  const policies = results.flatMap((r) => [
    replay(r, null, limits),
    ...(allow
      ? results
          .filter((s) => s.id !== r.id)
          .map((s) => replay(r, s, limits))
          .filter((p) => p.retries)
      : []),
  ])
  const eligible = policies
    .filter((p) => p.eligible)
    .sort(
      (a, b) =>
        a.monthly!.cmp(b.monthly!) ||
        b.passes - a.passes ||
        b.reliable - a.reliable ||
        a.retries - b.retries,
    )
  return { policies, best: eligible[0] }
}
