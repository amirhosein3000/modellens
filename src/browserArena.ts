import { Decimal } from 'decimal.js'
import { classify, training, localVersion, normalize } from './browserModels.ts'
import { grade, validateExpected } from './browserGrade.ts'
import { parseFile, type Config, type Reply, type Report, type Result } from './arenaData.ts'
import type { Offer } from './types'
import { offers as seed } from './catalog.ts'
import routes from '../backend/openrouter.json' with { type: 'json' }
import iran from '../backend/iran_offers.json' with { type: 'json' }

const catalog: Offer[] = [...seed, ...(routes as Offer[]), ...(iran as Offer[])]
const storageKey = 'modellens-pages-v1:'
function interval(k: number, n: number) {
  const z = 1.95996398454,
    p = k / n,
    center = p + (z * z) / (2 * n),
    radius = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)
  return [
    Math.max(0, (center - radius) / (1 + (z * z) / n)),
    Math.min(1, (center + radius) / (1 + (z * z) / n)),
  ]
}
async function digest(input: unknown) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(input)))
  return [...new Uint8Array(hash)].map((x) => x.toString(16).padStart(2, '0')).join('')
}
function validate(r: Reply | undefined): asserts r is Reply {
  if (
    !r ||
    r.output.length > 8192 ||
    [r.inputTokens, r.outputTokens].some(
      (n) => n !== undefined && (!Number.isInteger(n) || n < 0 || n > 1e7),
    ) ||
    (r.latencyMs !== undefined &&
      (!Number.isFinite(r.latencyMs) || r.latencyMs < 0 || r.latencyMs > 3600000)) ||
    (r.resolvedModel !== undefined &&
      (typeof r.resolvedModel !== 'string' || r.resolvedModel.length > 128))
  )
    throw Error('422')
}
export async function evaluateBrowser(input: Config): Promise<Report> {
  const config = parseFile(JSON.stringify(input), input, catalog)
  const local = config.mode === 'local'
  const used = new Set<string>()
  if (config.prompt.length > 2000) throw Error('422')
  for (const row of config.cases) {
    const key = normalize(row.input)
    if (
      !key ||
      used.has(key) ||
      row.input.length > 2000 ||
      row.expected.length > 2000 ||
      !validateExpected(config.validator, row.expected) ||
      (local &&
        (training.some(([, s]) => normalize(s) === key) || Object.keys(row.responses ?? {}).length))
    )
      throw Error('422')
    used.add(key)
  }
  const results: Result[] = config.models.map((id) => {
    const offer = local ? null : catalog.find((o) => o.id === id)!
    const rows = config.cases.map((row, index) => {
      let r = row.responses?.[id]
      if (local) {
        const start = performance.now()
        const output = classify(id, row.input)
        r = { output, latencyMs: performance.now() - start }
      }
      validate(r)
      const cost =
        offer?.currency === 'USD' && r.inputTokens !== undefined && r.outputTokens !== undefined
          ? new Decimal(offer.input)
              .mul(r.inputTokens)
              .plus(new Decimal(offer.output).mul(r.outputTokens))
              .div(1e6)
              .toFixed()
          : null
      return { ...r, index, cost, reason: r.error ?? grade(config.validator, row.expected, r.output) }
    })
    const times = rows
      .flatMap((r) => (r.latencyMs === undefined ? [] : [r.latencyMs]))
      .sort((a, b) => a - b)
    const timed = times.length,
      passed = rows.filter((r) => r.reason === null).length
    const total = rows.every((r) => r.cost !== null)
      ? rows.reduce((v, r) => v.plus(r.cost!), new Decimal(0))
      : null
    return {
      id,
      model: offer?.model ?? (id === 'local-word' ? 'Word NB' : 'Char 3-gram'),
      offer,
      rows,
      passed,
      interval: interval(passed, rows.length),
      timed,
      medianMs: timed ? (times[Math.floor(timed / 2)] + times[Math.floor((timed - 1) / 2)]) / 2 : null,
      cost: total?.toFixed() ?? null,
      perSuccess: passed && total ? total.div(passed).toFixed() : null,
    }
  })
  const versions: Report['versions'] = { validator: 'ml-browser-1' }
  if (local) {
    versions.local = localVersion
    versions.trainingHash = await digest(training)
  }
  return {
    config,
    results,
    created: new Date().toISOString(),
    versions,
    fingerprint: await digest([config, versions, results.map((r) => r.offer)]),
  }
}
export async function browserAction(action: string, data: unknown) {
  if (action === 'run') {
    const { config, save } = data as { config: Config; save: boolean }
    const report = await evaluateBrowser(config)
    const ticket = save ? crypto.randomUUID() : null
    if (ticket) localStorage.setItem(storageKey + ticket, JSON.stringify(report))
    return { report, ticket }
  }
  const key = storageKey + (data as { ticket: string }).ticket
  if (action === 'delete') {
    localStorage.removeItem(key)
    return {}
  }
  const raw = localStorage.getItem(key)
  if (action !== 'open' || !raw) throw Error('404')
  return JSON.parse(raw)
}
