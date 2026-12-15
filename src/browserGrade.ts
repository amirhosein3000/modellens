import Decimal from 'decimal.js'

type Validator = 'exact' | 'json' | 'number'
const MAX_DEPTH = 32

function parse(raw: string): unknown {
  // JSON.parse loses integer/decimal precision. Tokenize numbers before parsing,
  // then revive them as Decimal while retaining duplicate-key detection.
  let i = 0
  function ws() {
    while (/[ \t\r\n]/.test(raw[i] ?? '') && i < raw.length) i++
  }
  function string(): string {
    const start = i++
    while (i < raw.length) {
      if (raw[i] === '\\') {
        i += 2
        continue
      }
      if (raw[i++] === '"') return JSON.parse(raw.slice(start, i))
    }
    throw Error()
  }
  function value(depth: number): unknown {
    if (depth > MAX_DEPTH) throw Error()
    ws()
    const c = raw[i]
    if (c === '"') return string()
    if (c === '{') {
      i++
      ws()
      const out: Record<string, unknown> = Object.create(null)
      if (raw[i] === '}') {
        i++
        return out
      }
      while (true) {
        ws()
        if (raw[i] !== '"') throw Error()
        const k = string()
        if (Object.hasOwn(out, k)) throw Error()
        ws()
        if (raw[i++] !== ':') throw Error()
        out[k] = value(depth + 1)
        ws()
        const d = raw[i++]
        if (d === '}') return out
        if (d !== ',') throw Error()
      }
    }
    if (c === '[') {
      i++
      ws()
      const out: unknown[] = []
      if (raw[i] === ']') {
        i++
        return out
      }
      while (true) {
        out.push(value(depth + 1))
        ws()
        const d = raw[i++]
        if (d === ']') return out
        if (d !== ',') throw Error()
      }
    }
    for (const [word, v] of [
      ['true', true],
      ['false', false],
      ['null', null],
    ] as const)
      if (raw.startsWith(word, i)) {
        i += word.length
        return v
      }
    const m = raw.slice(i).match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/)
    if (!m) throw Error()
    i += m[0].length
    const num = new Decimal(m[0])
    if (!num.isFinite()) throw Error()
    return num
  }
  const result = value(0)
  ws()
  if (i !== raw.length) throw Error()
  return result
}

function compare(a: unknown, b: unknown, depth = 0): string | null {
  if (depth > MAX_DEPTH) return 'too_deep'
  const kind = (v: unknown) =>
    v instanceof Decimal ? 'number' : Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v
  if (kind(a) !== kind(b)) return 'wrong_type'
  if (a instanceof Decimal && b instanceof Decimal) return a.equals(b) ? null : 'mismatch'
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return 'mismatch'
    for (let i = 0; i < a.length; i++) {
      const r = compare(a[i], b[i], depth + 1)
      if (r) return r
    }
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    const x = a as Record<string, unknown>,
      y = b as Record<string, unknown>
    for (const k of Object.keys(x)) {
      if (!Object.hasOwn(y, k)) return 'missing_field'
      const r = compare(x[k], y[k], depth + 1)
      if (r) return r
    }
  } else if (a !== b) return 'mismatch'
  return null
}

export function validateExpected(validator: Validator, expected: string): boolean {
  if (validator === 'exact') return expected.trim().length > 0
  try {
    const parsed = parse(expected)
    return validator === 'json'
      ? parsed !== null &&
          typeof parsed === 'object' &&
          !(parsed instanceof Decimal) &&
          !Array.isArray(parsed)
      : parsed instanceof Decimal
  } catch {
    return false
  }
}

export function grade(validator: Validator, expected: string, actual: string): string | null {
  if (validator === 'exact') return actual.trim() === expected.trim() ? null : 'mismatch'
  try {
    return compare(parse(expected), parse(actual))
  } catch {
    return validator === 'json' ? 'invalid_json' : 'invalid_number'
  }
}
