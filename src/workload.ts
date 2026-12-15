import { digits } from './engine.ts'

export type WorkloadIntent = {
  task?: 'matching' | 'extraction' | 'support' | 'summary' | 'coding' | 'vision'
  requests?: number
  period?: 'day' | 'month'
  volume?: number
  minSuccess?: number
  maxLatencyMs?: number
  budget?: string
  currency?: 'IRT' | 'IRR' | 'USD'
  persian?: boolean
}

export function parseWorkload(raw: string): WorkloadIntent {
  const q = digits(raw).toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  const out: WorkloadIntent = {}
  if (/[\u0600-\u06ff]/.test(raw)) out.persian = true
  if (/extract|extraction|استخراج/.test(q)) out.task = 'extraction'
  else if (/support|customer service|پشتیبان|خدمات مشتری/.test(q)) out.task = 'support'
  else if (/summar|خلاصه/.test(q)) out.task = 'summary'
  else if (/\bcod(?:e|ing)\b|برنامه.?نویسی/.test(q)) out.task = 'coding'
  else if (/\bvision\b|تصویر|عکس|بینایی/.test(q)) out.task = 'vision'
  else if (/\bmatch(?:ing)?\b|\bcompare\b|مقایسه|تطبیق/.test(q)) out.task = 'matching'

  const unit = '(?:product|products|item|items|request|requests|call|calls|پیام|درخواست|محصول|محصولات)'
  const count = q.match(
    new RegExp(`(?<![\\w.-])(\\d+(?:\\.\\d+)?)(?![\\d.-])\\s*(k|هزار|میلیون|million)?\\s*${unit}`, 'i'),
  )
  if (count) {
    let n =
      Number(count[1]) *
      (/میلیون|million/i.test(count[2] ?? '') ? 1e6 : /k|هزار/i.test(count[2] ?? '') ? 1000 : 1)
    out.period = /day|daily|روزانه|هر روز/.test(q) ? 'day' : 'month'
    if (out.period === 'day') n *= 30
    if (Number.isFinite(n) && n >= 1 && n <= 1e8) {
      out.volume =
        Number(count[1]) *
        (/میلیون|million/i.test(count[2] ?? '') ? 1e6 : /k|هزار/i.test(count[2] ?? '') ? 1000 : 1)
      out.requests = Math.round(n)
    } else delete out.period
  }
  const success = q.match(
    /(?:minimum|at least|success|accuracy|دقت|موفقیت)?[^\d]{0,16}(\d+(?:\.\d+)?)\s*(?:%|٪|درصد|percent)/,
  )
  if (success) {
    const n = Number(success[1]) / 100
    if (Number.isFinite(n) && n > 0 && n <= 1) out.minSuccess = n
  }
  const budget = q.match(
    /(?:budget|بودجه)[^\d$]{0,20}([$]?\d+(?:\.\d+)?)(?![\d.e+-])(?:\s*(هزار|میلیون|million|k))?\s*(تومان|تومن|ریال|دلار|tomans?|rials?|dollars?|usd)?/,
  )
  if (budget) {
    const amount =
      Number(budget[1].replace('$', '')) *
      (/میلیون|million/i.test(budget[2] ?? '') ? 1e6 : /هزار|k/i.test(budget[2] ?? '') ? 1000 : 1)
    if (Number.isFinite(amount) && amount > 0 && amount <= 1e12) {
      out.budget = String(amount)
      if (/ریال|rial/.test(budget[3] ?? '')) out.currency = 'IRR'
      else if (/تومان|تومن|toman/.test(budget[3] ?? '')) out.currency = 'IRT'
      else if (budget[3] || budget[1].startsWith('$')) out.currency = 'USD'
    }
  }
  const latency = q.match(
    /(?:under|within|at most|less than|حداکثر|کمتر از)?\s*(\d+(?:\.\d+)?)\s*(milliseconds?|msecs?|ms|میلی[\s‌]*ثانیه|ثانیه|seconds?|secs?|s)(?![a-z])/i,
  )
  if (latency) {
    const amount = Number(latency[1]) * (/^(?:s|sec|second|seconds|ثانیه)/i.test(latency[2]) ? 1000 : 1)
    if (Number.isFinite(amount) && amount > 0 && amount <= 300000) out.maxLatencyMs = amount
  }
  return out
}
