import type { Offer } from './types'
export const localIds = ['local-word', 'local-char']
export const labels = ['shipping', 'refund', 'technical', 'billing']
export type Reply = {
  output: string
  inputTokens?: number
  outputTokens?: number
  latencyMs?: number
  resolvedModel?: string
  error?: 'provider' | 'timeout' | 'incomplete' | 'skipped'
}
export type Case = { input: string; expected: string; responses?: Record<string, Reply> }
export type Config = {
  mode: 'local' | 'import'
  models: string[]
  prompt: string
  validator: 'exact' | 'json' | 'number'
  cases: Case[]
}
export type Outcome = Reply & { reason: string | null; cost: string | null }
export type Result = {
  id: string
  model: string
  offer: Offer | null
  passed: number
  interval: number[]
  medianMs: number | null
  timed: number
  cost: string | null
  perSuccess: string | null
  rows: Outcome[]
}
export type Report = {
  config: Config
  results: Result[]
  created: string
  fingerprint: string
  versions: Record<string, string>
}
export function demo(fa: boolean): Config {
  const pairs = fa
    ? [
        ['سفارش من هنوز نرسیده، کد رهگیری دارید؟', 'shipping'],
        ['دو بار از کارت من مبلغ کم شده', 'billing'],
        ['صفحه ورود خطا می‌دهد و باز نمی‌شود', 'technical'],
        ['لطفا پول این خرید را برگردانید', 'refund'],
        ['زمان تحویل بسته را از کجا ببینم؟', 'shipping'],
        ['فاکتور این ماه را دوباره بفرستید', 'billing'],
        ['می‌خواهم سفارشم را لغو کنم', 'refund'],
        ['اپلیکیشن روی گوشی من بالا نمی‌آید', 'technical'],
      ]
    : [
        ['The tracking code for my parcel is missing', 'shipping'],
        ['My invoice has two identical charges', 'billing'],
        ['An error appears on the sign in screen', 'technical'],
        ['Can I return this for a refund?', 'refund'],
        ['When will my parcel arrive?', 'shipping'],
        ['Send me a receipt for this month', 'billing'],
        ['Cancel my purchase and send the money back', 'refund'],
        ['The mobile app freezes on launch', 'technical'],
      ]
  return {
    mode: 'local',
    models: localIds,
    prompt: '',
    validator: 'exact',
    cases: pairs.map(([input, expected]) => ({ input, expected })),
  }
}
export const external = (ids: string[]): Config => ({
  mode: 'import',
  models: ids,
  prompt: '',
  validator: 'exact',
  cases: [{ input: '', expected: '' }],
})
export function parseFile(text: string, current: Config, offers: Offer[]): Config {
  const data = JSON.parse(text)
  const config = Array.isArray(data) ? { ...current, cases: data } : (data?.config ?? data)
  if (
    !config ||
    !['local', 'import'].includes(config.mode) ||
    !['exact', 'json', 'number'].includes(config.validator) ||
    typeof config.prompt !== 'string' ||
    !Array.isArray(config.models) ||
    config.models.length < 2 ||
    config.models.length > 3 ||
    new Set(config.models).size !== config.models.length ||
    !config.models.every((id: unknown) =>
      config.mode === 'local'
        ? localIds.includes(String(id)) && typeof id === 'string'
        : offers.some((o) => o.id === id),
    )
  )
    throw Error()
  if (!Array.isArray(config.cases) || !config.cases.length || config.cases.length > 24) throw Error()
  if (config.mode === 'local' && (config.prompt || config.validator !== 'exact')) throw Error()
  for (const c of config.cases) {
    if (
      typeof c?.input !== 'string' ||
      typeof c?.expected !== 'string' ||
      (config.mode === 'local' && !labels.includes(c.expected))
    )
      throw Error()
    if (c.responses !== undefined) {
      if (!c.responses || typeof c.responses !== 'object' || Array.isArray(c.responses)) throw Error()
      for (const [id, r] of Object.entries(c.responses) as [string, Reply][]) {
        if (
          r?.error !== undefined &&
          !['provider', 'timeout', 'incomplete', 'skipped'].includes(r.error)
        )
          throw Error()
        if (
          !config.models.includes(id) ||
          typeof r?.output !== 'string' ||
          ['latencyMs', 'inputTokens', 'outputTokens'].some(
            (k) => k in r && typeof r[k as keyof Reply] !== 'number',
          )
        )
          throw Error()
      }
    }
  }
  if (new Blob([JSON.stringify({ config, save: false })]).size > 262144) throw Error()
  return config
}
export function download(data: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'modellens-' + name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export async function post<T>(action: string, data: unknown): Promise<T> {
  const body = JSON.stringify(data)
  if (new Blob([body]).size > 262144) throw Error('413')
  if (import.meta.env.MODE === 'pages') {
    const { browserAction } = await import('./browserArena')
    return (await browserAction(action, data)) as T
  }
  const res = await fetch('/api/arena/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-ModelLens': 'arena-v1' },
    body,
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) throw Error(String(res.status))
  return res.json()
}
