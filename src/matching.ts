import { digits } from './engine.ts'
export type Label = 'match' | 'different' | 'review'
export type Pair = { left: string; right: string }
export type Fixture = Pair & {
  id: string
  expected: Label
  reasonFa: string
  reasonEn: string
  split: string
}
const normalize = (s: string) =>
  digits(s)
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c،()]/g, ' ')
    .replace(/فایو\s*جی/g, '5g')
    .replace(/پیکسل/g, 'pixel')
    .replace(/پوکو/g, 'poco')
    .replace(/ردمی/g, 'redmi')
    .replace(/نوت/g, 'note')
    .replace(/پرو/g, 'pro')
    .replace(/مکس/g, 'max')
    .replace(/آی\s*فون/g, 'iphone')
    .replace(/اولترا/g, 'ultra')
    .replace(/رم/g, 'ram')
    .replace(/گیگابایت|گیگ/g, 'gb')
    .replace(/\s+/g, ' ')
    .trim()

export function extract(title: string) {
  const s = normalize(title)
  const accessory = /قاب|کاور|محافظ|کابل|گلس|شارژر|\b(case|cover|protector|cable|charger)\b/.test(s)
  const model = s
    .match(
      /\b(?:(?:iphone|pixel|oneplus)\s*\d{1,2}[a-z]?|(?:[asx]\d{1,3}[a-z]?|(?:redmi )?note \d{1,2}))(?: (?:pro|fe|ultra|max|plus)){0,2}\b/,
    )?.[0]
    ?.replace(/^redmi /, '')
  const storage = s.match(/\b(32|64|128|256|512|1024)\s*(?:gb|\/)|حافظه\s*(32|64|128|256|512|1024)\b/)
  const ram = s.match(
    /ram\s*(2|3|4|6|8|12|16|24)(?:\s*gb)?\b|\b(2|3|4|6|8|12|16|24)\s*gb\s*ram\b|\/\s*(2|3|4|6|8|12|16|24)\b/,
  )
  const network = s.match(/\b[45]g\b/)?.[0]
  return {
    accessory,
    model,
    network,
    storage: storage?.[1] ?? storage?.[2],
    ram: ram?.[1] ?? ram?.[2] ?? ram?.[3],
  }
}
export function decide({ left, right }: Pair) {
  const a = extract(left),
    b = extract(right)
  const answer = (label: Label, reason: string) => ({ label, reason, a, b })
  if (a.accessory || b.accessory)
    return answer(a.accessory === b.accessory ? 'review' : 'different', 'accessory')
  for (const field of ['model', 'storage', 'ram', 'network'] as const) {
    if (a[field] && b[field] && a[field] !== b[field]) return answer('different', field)
  }
  for (const field of ['model', 'storage', 'ram'] as const) {
    if (!a[field] || !b[field]) return answer('review', field)
  }
  return answer('match', 'same')
}
export function overlap({ left, right }: Pair, threshold: number): Label {
  if (!left.trim() || !right.trim()) return 'review'
  const tokens = (s: string) => new Set(normalize(s).split(/\s+/))
  const a = tokens(left),
    b = tokens(right)
  const similarity = [...a].filter((v) => b.has(v)).length / new Set([...a, ...b]).size
  return similarity >= threshold / 100 ? 'match' : similarity < 0.25 ? 'different' : 'review'
}
export function score(rows: Fixture[], predict: (r: Fixture) => Label) {
  const results = rows.map((row) => ({ ...row, label: predict(row) }))
  return {
    correct: results.filter((r) => r.label === r.expected).length,
    falseMerges: results.filter((r) => r.label === 'match' && r.expected !== 'match').length,
    reviews: results.filter((r) => r.label === 'review').length,
    results,
  }
}
export function suite(rows: Fixture[], prompt: string, batch: number) {
  return {
    mode: 'import',
    models: ['gpt-6-luna', 'gpt-6.1-terra'],
    prompt,
    validator: 'exact',
    cases: rows
      .filter((r) => r.split !== 'dev')
      .slice(batch * 6, batch * 6 + 6)
      .map((r) => ({ input: 'Title A: ' + r.left + '\nTitle B: ' + r.right, expected: r.expected })),
  }
}
