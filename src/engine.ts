import { Decimal } from 'decimal.js'
import type { Offer, Feature, Currency } from './types'
export type Load = { requests: number; input: number; output: number }
export const initial: Load = { requests: 10000, input: 1000, output: 300 }
export type Money = { unit: Currency; rate?: string; at?: string }
export const digits = (s: string) =>
  s
    .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) % 16))
    .replace(/[٬,]/g, '')
    .replace(/٫/g, '.')
export function prices(o: Offer, m: Money) {
  if (o.currency !== 'USD') {
    const toman = [o.input, o.output].map((n) => new Decimal(n).div(o.currency === 'IRR' ? 10 : 1))
    if (m.unit === 'USD')
      return m.rate && new Decimal(m.rate).isPositive() ? toman.map((n) => n.div(m.rate!)) : null
    return toman.map((n) => n.mul(m.unit === 'IRR' ? 10 : 1))
  }
  if (m.unit === 'USD') return [new Decimal(o.input), new Decimal(o.output)]
  const factor = m.unit === 'IRR' ? 10 : 1
  if (o.quotedToman) return o.quotedToman.map((n) => new Decimal(n).mul(factor))
  if (!m.rate) return null
  return [o.input, o.output].map((n) => new Decimal(n).mul(m.rate!).mul(factor))
}
export function cost(o: Offer, w: Load, m: Money) {
  const p = prices(o, m)
  if (!p || !fits(o, w)) return null
  const [input, output] = p.map((v, i) =>
    v
      .mul(i ? w.output : w.input)
      .mul(w.requests)
      .div(1e6),
  )
  return { input, output, total: input.plus(output) }
}
export const fits = (o: Offer, w: Load) => o.context !== null && w.input + w.output <= o.context
export function frontier(list: Offer[], w: Load, m: Money) {
  const points = list
    .flatMap((o) => {
      const c = cost(o, w, m)
      return c ? [{ o, ...c }] : []
    })
    .sort((a, b) => a.total.cmp(b.total))
  return points.map((p) => ({
    ...p,
    efficient: !points.some(
      (q) =>
        q.total.lte(p.total) &&
        q.o.context! >= p.o.context! &&
        (q.total.lt(p.total) || q.o.context! > p.o.context!),
    ),
  }))
}
const definitions: Record<Feature, RegExp> = {
  vision: /image|photo|vision|invoice|ocr|تصویر|عکس|فاکتور|بینایی/,
  json: /json|structur|extraction|extract|استخراج|ساختار|جیسون/,
  tools: /function|tool|agent|ابزار|تابع|ایجنت/,
  reasoning: /reason|math|coding|code|programming|debug|برنامه.?نویسی|کد|ریاضی|استدلال/,
}
export function interpret(raw: string, items: Offer[]) {
  const q = digits(raw).trim().toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  const features = (Object.keys(definitions) as Feature[]).filter((f) => definitions[f].test(q))
  const match = q.match(/(\d+)\s*(k|هزار|میلیون|million)?\s*(درخواست|پیام|requests?|messages?|calls?)/)
  const count = match
    ? Number(match[1]) * (match[2] ? (/میلیون|million/.test(match[2]) ? 1e6 : 1000) : 1)
    : 0
  const requests = count >= 1 && count <= 1e8 ? count : undefined
  const preset = /summar|خلاصه/.test(q)
    ? { input: 3000, output: 300 }
    : /support|chat|پشتیبان|چت/.test(q)
      ? { input: 700, output: 180 }
      : features.includes('json')
        ? { input: 1200, output: 150 }
        : features.includes('reasoning')
          ? { input: 1500, output: 800 }
          : undefined
  const known = features.length || match || preset || /cheap|budget|cost|ارزان|اقتصادی|هزینه/.test(q)
  const names = [
    ...new Set(
      items.flatMap((o) => [
        o.apiId,
        o.model.toLowerCase(),
        o.provider.toLowerCase(),
        o.family,
        ...o.model
          .toLowerCase()
          .split(' ')
          .filter((x) => x.length > 3),
      ]),
    ),
  ].sort((a, b) => b.length - a.length)
  const name = names.find((n) => q.includes(n))
  const text = items.some((o) => matches(o, q))
    ? q
    : (name ??
      (/ایران.?نت/.test(q)
        ? 'irannet'
        : /ایرانی/.test(q)
          ? 'ایرانی'
          : /هوشوانا/.test(q)
            ? 'hooshvana'
            : /جمینای|گوگل/.test(q)
              ? 'google'
              : /کلود/.test(q)
                ? 'claude'
                : /دیپ.?سیک/.test(q)
                  ? 'deepseek'
                  : known
                    ? ''
                    : q))
  return { features, requests, preset, text }
}
export const matches = (o: Offer, text: string) =>
  [
    o.model,
    o.provider,
    o.apiId,
    o.family,
    o.provider === 'Hooshvana'
      ? 'هوشوانا ایرانی'
      : o.provider === 'IranNet'
        ? 'ایران‌نت ایران نت ایرانی'
        : '',
    { openai: 'اوپن‌ای‌آی', anthropic: 'کلود', google: 'گوگل جمینای', deepseek: 'دیپ‌سیک', meta: 'متا' }[
      o.family
    ],
  ].some((v) => v.toLowerCase().includes(text))
