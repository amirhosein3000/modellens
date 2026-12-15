import type { Decimal } from 'decimal.js'
import type { Feature, Offer } from './types'
import type { Money } from './engine'
export type T = (fa: string, en: string) => string
export function format(fa: boolean, m: Money) {
  const t: T = (a, b) => (fa ? a : b)
  const locale = fa ? 'fa-IR' : 'en-US'
  const num = (n: number) => n.toLocaleString(locale)
  const cash = (v: Decimal | undefined | null) => {
    if (!v) return '—'
    const digits = v.isZero() ? 2 : Math.min(14, Math.max(m.unit === 'USD' ? 2 : 0, 3 - v.e))
    const value = v.toDecimalPlaces(digits).toFixed()
    const [whole, fraction = ''] = value.split('.')
    const group = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    if (m.unit === 'USD') return '$' + group + (fraction ? '.' + fraction.padEnd(2, '0') : '.00')
    const local = group + (fraction ? '.' + fraction : '')
    return (
      (fa
        ? local
            .replace(/\d/g, (n) => '۰۱۲۳۴۵۶۷۸۹'[+n])
            .replace(/,/g, '٬')
            .replace('.', '٫')
        : local) +
      ' ' +
      (m.unit === 'IRT' ? t('تومان', 'IRT') : t('ریال', 'IRR'))
    )
  }
  const features: Record<Feature, string> = {
    vision: t('پردازش تصویر', 'Vision'),
    json: t('خروجی JSON', 'JSON output'),
    tools: t('فراخوانی ابزار', 'Tool calling'),
    reasoning: t('استدلال', 'Reasoning'),
  }
  const provider = (s: string) =>
    s === 'Hooshvana' ? t('هوشوانا', 'Hooshvana') : s === 'IranNet' ? t('ایران‌نت', 'IranNet') : s
  const date = (s: string) =>
    new Date(s).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
  const context = (o: Offer) =>
    o.context
      ? o.context >= 1e6
        ? Number((o.context / 1e6).toFixed(2)) + 'M'
        : o.context / 1000 + 'K'
      : '—'
  return { t, num, cash, features, provider, date, context }
}
