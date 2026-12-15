import test from 'node:test'
import assert from 'node:assert/strict'
import { parseWorkload } from '../src/workload.ts'

test('parses Persian ecommerce volume, quality and monthly budget', () => {
  assert.deepEqual(
    parseWorkload(
      'فروشگاه اینترنتی دارم. روزانه ۵۰۰۰ محصول جدید اضافه می‌کنم و می‌خوام مشخصات محصولات رو از عنوان فارسی استخراج کنم. دقت بالای ۹۵ درصد می‌خوام و بودجه‌م ماهانه ۳ میلیون تومنه.',
    ),
    {
      task: 'extraction',
      persian: true,
      volume: 5000,
      requests: 150000,
      period: 'day',
      minSuccess: 0.95,
      budget: '3000000',
      currency: 'IRT',
    },
  )
})

test('parses English matching request volume', () => {
  assert.deepEqual(parseWorkload('Match products for 2.5k requests per month'), {
    task: 'matching',
    volume: 2500,
    requests: 2500,
    period: 'month',
  })
})

test('model names do not trigger tasks or volume', () => {
  assert.deepEqual(parseWorkload('Claude Sonnet 4.6 and GPT-4o'), {})
  assert.deepEqual(parseWorkload('GPT-6 Luna'), {})
})

test('parses bounded latency, quality, volume and currency budgets', () => {
  assert.deepEqual(
    parseWorkload('At least 95% success, under 2 seconds, 300 requests per month, budget $25'),
    {
      requests: 300,
      volume: 300,
      period: 'month',
      minSuccess: 0.95,
      maxLatencyMs: 2000,
      budget: '25',
      currency: 'USD',
    },
  )
  assert.equal(
    parseWorkload('حداقل ۹۰٪ موفقیت، حداکثر ۵۰۰ میلی‌ثانیه، ماهانه ۱۰۰۰ درخواست، بودجه ۲ میلیون تومان')
      .maxLatencyMs,
    500,
  )
  assert.equal(parseWorkload('دقت ۱۲۰ درصد').minSuccess, undefined)
  assert.equal(parseWorkload('روزانه ۵ میلیون درخواست').requests, undefined)
  assert.equal(parseWorkload('بودجه 1e99 دلار').budget, undefined)
})
