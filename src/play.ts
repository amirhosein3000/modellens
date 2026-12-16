import { Decimal } from 'decimal.js'
import { interval } from './evidence.ts'
import { parseDataset, type Dataset } from './dataset.ts'

export function prepare(csv: string) {
  const data = parseDataset(csv)
  if (
    data.models.some((m) => m.length > 70) ||
    data.rows.some((r) => [r.input, r.expected, ...r.predictions].some((x) => x.length > 4096))
  )
    throw Error()
  if (data.models.length) return { ...data, local: false }
  if (data.rows.length < 2) throw Error()
  // Leave each query out and compare word overlap with every other labelled example.
  const words = data.rows.map(
    (r) =>
      new Set(
        r.input
          .toLowerCase()
          .match(/[\p{L}\p{N}]+/gu)
          ?.slice(0, 100),
      ),
  )
  const rows = data.rows.map((r, i) => {
    let best = 0,
      label = ''
    words.forEach((s, j) => {
      if (i === j) return
      let n = 0
      for (const x of s) if (words[i].has(x)) n++
      const sim = n / (s.size + words[i].size - n)
      if (sim > best) {
        best = sim
        label = data.rows[j].expected
      }
    })
    return { ...r, predictions: [label] }
  })
  return { models: ['Word overlap'], rows, local: true }
}
export function compare(data: Dataset, rates: string[], volume: string, target: number, loose: boolean) {
  const n = data.rows.length
  const normalize = (s: string) =>
    loose ? s.normalize('NFKC').toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ') : s
  const price = (i: number) => (/^\d{1,9}(\.\d{1,8})?$/.test(rates[i] ?? '') ? new Decimal(rates[i]) : null)
  function route(a: number, b: number) {
    const answers = data.rows.map((r) => r.predictions[a] || r.predictions[b] || '')
    const misses = answers.flatMap((x, i) => (normalize(x) === normalize(data.rows[i].expected) ? [] : [i]))
    const retries = b < 0 ? 0 : data.rows.filter((r) => !r.predictions[a]).length
    const first = price(a),
      second = b < 0 ? new Decimal(0) : price(b)
    const monthly =
      first && second && /^[1-9]\d{0,8}$/.test(volume)
        ? first
            .mul(n)
            .add(second.mul(retries))
            .mul(volume)
            .div(n * 1000)
        : null
    const hits = n - misses.length
    return { a, b, misses, retries, hits, monthly, range: interval(hits, n), pass: hits * 100 >= target * n }
  }
  const routes = data.models.flatMap((_, i) => [
    route(i, -1),
    ...data.models.flatMap((_, j) =>
      j !== i && data.rows.some((r) => !r.predictions[i]) ? [route(i, j)] : [],
    ),
  ])
  const best = routes
    .filter((x) => x.pass && x.monthly !== null)
    .sort((x, y) => x.monthly!.cmp(y.monthly!) || y.hits - x.hits || x.retries - y.retries)[0]
  return { routes, best }
}
export function pythonRoute(names: string[]) {
  return `"""Call route(text, predict) with your own predict(model, text) function.
A missing or empty answer activates the next provider. Exceptions propagate.
Running this file reads a JSON object mapping model names to answers from stdin.
"""
import json
import sys
MODELS = ${JSON.stringify(names)}
def route(text, predict):
    for model in MODELS:
        answer = predict(model, text)
        if answer is not None and answer.strip():
            return answer.strip()
    return ""
if __name__ == "__main__":
    answers = json.load(sys.stdin)
    print(route("", lambda model, _: answers.get(model)))
`
}
