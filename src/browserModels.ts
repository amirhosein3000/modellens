/** Tiny deterministic supervised text baselines; no remote inference. */
export const localVersion = '1.0.0'
const LABELS = ['shipping', 'refund', 'technical', 'billing'] as const

/** Authored examples; the only inputs used to fit either model. */
export const training = [
  ['shipping', 'Where is my package? The delivery is late'],
  ['shipping', 'I need tracking for my order shipment'],
  ['shipping', 'بسته من کجاست؟ ارسال سفارش دیر شده'],
  ['shipping', 'لطفا کد رهگیری مرسوله را بدهید'],
  ['refund', 'Please return my money for this purchase'],
  ['refund', 'I want a refund and to cancel the order'],
  ['refund', 'می‌خواهم پول خرید را پس بگیرم'],
  ['refund', 'درخواست بازگشت وجه و لغو سفارش دارم'],
  ['refund', 'لطفا مبلغ خرید را به حسابم برگردانید'],
  ['technical', 'The app crashes when I sign in'],
  ['technical', 'API request returns an error and will not load'],
  ['technical', 'برنامه هنگام ورود خراب می‌شود'],
  ['technical', 'درخواست API خطا می‌دهد و اجرا نمی‌شود'],
  ['technical', 'صفحه ورود من مدام خراب می‌شود'],
  ['technical', 'My login page keeps crashing'],
  ['billing', 'I was charged twice on my invoice'],
  ['billing', 'How can I update my payment card?'],
  ['billing', 'در صورتحساب من دوبار هزینه کم شده'],
  ['billing', 'چطور اطلاعات کارت پرداخت را تغییر دهم؟'],
] as const

export function normalize(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[يك]/g, (c) => (c === 'ي' ? 'ی' : 'ک'))
    .replace(/ـ/g, '')
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .join(' ')
}
function words(s: string): string[] {
  return normalize(s).match(/[\p{L}\p{N}_]+/gu) ?? []
}
function chars(s: string): string[] {
  const compact = Array.from(` ${normalize(s)} `)
  return Array.from({ length: Math.max(0, compact.length - 2) }, (_, i) =>
    compact.slice(i, i + 3).join(''),
  )
}
const docs = Object.fromEntries(
  LABELS.map((l) => [l, training.filter(([label]) => label === l).map(([, s]) => s)]),
) as Record<(typeof LABELS)[number], string[]>
const wordCounts: Record<string, Map<string, number>> = {},
  wordTotals: Record<string, number> = {}
const centroids: Record<string, Map<string, number>> = {}
for (const label of LABELS) {
  const wc = new Map<string, number>()
  for (const token of docs[label].flatMap(words)) wc.set(token, (wc.get(token) ?? 0) + 1)
  wordCounts[label] = wc
  wordTotals[label] = [...wc.values()].reduce((a, b) => a + b, 0)
  const cc = new Map<string, number>()
  for (const token of docs[label].flatMap(chars)) cc.set(token, (cc.get(token) ?? 0) + 1)
  const norm = Math.sqrt([...cc.values()].reduce((a, b) => a + b * b, 0)) || 1
  centroids[label] = new Map([...cc].map(([k, v]) => [k, v / norm]))
}
const vocab = new Set([...Object.values(wordCounts)].flatMap((m) => [...m.keys()]))

export function classify(model: string, text: string): string {
  if (model === 'local-word') {
    const tokens = words(text).filter((w) => vocab.has(w))
    const scores = Object.fromEntries(
      LABELS.map((label) => [
        label,
        Math.log(1 / LABELS.length) +
          tokens.reduce(
            (score, t) =>
              score + Math.log(((wordCounts[label].get(t) ?? 0) + 1) / (wordTotals[label] + vocab.size)),
            0,
          ),
      ]),
    )
    return LABELS.reduce((best, l) => (scores[l] > scores[best] ? l : best), LABELS[0])
  }
  if (model === 'local-char') {
    const counts = new Map<string, number>()
    for (const c of chars(text)) counts.set(c, (counts.get(c) ?? 0) + 1)
    const norm = Math.sqrt([...counts.values()].reduce((a, b) => a + b * b, 0)) || 1
    return LABELS.reduce((best, label) => {
      const score = [...counts].reduce(
        (sum, [k, v]) => sum + (v / norm) * (centroids[label].get(k) ?? 0),
        0,
      )
      const bestScore = [...counts].reduce(
        (sum, [k, v]) => sum + (v / norm) * (centroids[best].get(k) ?? 0),
        0,
      )
      return score > bestScore ? label : best
    }, LABELS[0])
  }
  throw new Error(`unknown local model: ${model}`)
}
