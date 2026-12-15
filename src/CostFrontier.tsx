import { useState } from 'react'
import { Decimal } from 'decimal.js'
import { format } from './format'
import { digits } from './engine'
import type { Result } from './arenaData'
import './scatter.css'

export function CostFrontier({ fa, results, n }: { fa: boolean; results: Result[]; n: number }) {
  const { t, cash, num, provider } = format(fa, { unit: 'USD' })
  const [min, minimum] = useState(0),
    [latency, limit] = useState('')
  const [selected, select] = useState('')
  const available = results.filter((r) => r.perSuccess !== null)
  if (!available.length)
    return (
      <p>
        {t(
          'برای مقایسهٔ هزینه، حداقل یک قبولی و مصرف توکن همهٔ نمونه‌ها لازم است.',
          'Cost comparison requires at least one pass and token counts on every case.',
        )}
      </p>
    )
  const complete = available.length === results.length
  const eligible = available
    .filter(
      (r) =>
        r.passed * 100 >= min * n &&
        (!latency || (r.timed === n && r.medianMs !== null && r.medianMs <= Number(latency))),
    )
    .map((r) => ({ ...r, amount: new Decimal(r.perSuccess!) }))
    .sort((a, b) => a.amount.cmp(b.amount) || b.passed - a.passed)
  const maximum = Decimal.max(...available.map((r) => new Decimal(r.perSuccess!)))
  const maxCost = Decimal.max(new Decimal('0.000001'), ...eligible.map((r) => r.amount))
  return (
    <section className="quality">
      <h2>{t('مرز هزینه و موفقیت', 'Cost–success frontier')}</h2>
      <p>
        {t(
          'طول نوار هزینهٔ تخمینی هر موفقیت است. گزینه‌های سبز با هزینه کمتر یا مساوی، رقیبی با نرخ موفقیت بهتر ندارند.',
          'Bars show estimated USD per success. Teal marks offers where no alternative improves cost or success without sacrificing the other.',
        )}
      </p>
      <div className="constraints">
        <label>
          {t('حداقل موفقیت', 'Minimum success')} · {num(min)}%
          <input type="range" value={min} onChange={(e) => minimum(+e.target.value)} min="0" max="100" />
        </label>
        <label>
          {t('سقف میانهٔ زمان پاسخ (ms)', 'Maximum median latency (ms)')}
          <input
            inputMode="decimal"
            dir="ltr"
            value={latency}
            onChange={(e) => {
              const s = digits(e.target.value)
              if (!s || /^\d{1,7}(\.\d{0,3})?$/.test(s)) limit(s)
            }}
            placeholder={t('بدون سقف', 'No limit')}
          />
        </label>
      </div>
      {!complete && (
        <small>
          {t(
            'موارد بدون موفقیت یا با مصرف نامعلوم کنار گذاشته شدند.',
            'Offers with no successful cases or missing usage are excluded.',
          )}
        </small>
      )}
      {latency && (
        <small>{t('فقط موارد دارای زمان همهٔ نمونه‌ها', 'Requires latency data on all cases.')}</small>
      )}
      <div aria-live="polite">
        {eligible.length > 0 && (
          <div className="scatter-wrap">
            <h3>{t('کیفیت در برابر هزینهٔ هر موفقیت', 'Quality vs USD per success')}</h3>
            <p>
              {t(
                'محور افقی: هزینهٔ USD؛ محور عمودی: درصد موفقیت. هر نقطه را انتخاب کنید.',
                'The horizontal axis shows USD per success. The vertical axis shows pass rate. Select overlapping points by provider below.',
              )}
            </p>
            <div
              className="scatter"
              dir="ltr"
              role="group"
              aria-label={t('نمودار هزینه و کیفیت', 'Cost and quality scatter plot')}
            >
              <span className="scatter-y-top">100%</span>
              <span className="scatter-y-bottom">0%</span>
              <div className="scatter-field">
                <span className="scatter-grid scatter-mid" />
                <span className="scatter-grid scatter-end" />
                {eligible.map((r) => {
                  const x = r.amount.div(maxCost).mul(100).toNumber()
                  const y = 100 - (r.passed * 100) / n

                  return (
                    <button
                      key={r.id}
                      type="button"
                      className={'scatter-dot ' + (selected === r.id ? 'chosen' : '')}
                      style={{ left: x + '%', top: y + '%', zIndex: selected === r.id ? 3 : 1 }}
                      onClick={() => select(r.id)}
                      aria-pressed={selected === r.id}
                      aria-label={`${r.model}: ${num(r.passed)}/${num(n)}, ${cash(r.amount)} USD per success`}
                      title={`${r.model} · ${cash(r.amount)} USD · ${num(r.passed)}/${num(n)}`}
                    />
                  )
                })}
              </div>
              <div className="scatter-x-labels">
                <span>$0</span>
                <span>
                  <bdi>{cash(maxCost)} USD</bdi>
                </span>
              </div>
            </div>
            <div className="scatter-legend" role="group" aria-label={t('انتخاب گزینه', 'Select offer')}>
              {eligible.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={selected === r.id}
                  onClick={() => select(r.id)}
                >
                  <bdi>{r.model}</bdi> · {provider(r.offer!.provider)}
                </button>
              ))}
            </div>
            {eligible
              .filter((r) => r.id === selected)
              .map((r) => (
                <p aria-live="polite" key={r.id}>
                  <bdi>{r.model}</bdi> · {num(r.passed)}/{num(n)} · <bdi>{cash(r.amount)} USD</bdi>
                </p>
              ))}
          </div>
        )}
        {eligible.map((r) => {
          const efficient = !eligible.some(
            (x) =>
              x.amount.lte(r.amount) &&
              x.passed >= r.passed &&
              (x.amount.lt(r.amount) || x.passed > r.passed),
          )
          return (
            <div key={r.id} className={'costRow ' + (efficient ? 'efficient' : '')}>
              <span>
                <bdi>{r.model}</bdi>
                <small>
                  {provider(r.offer!.provider)} · {num(r.passed)}/{num(n)}{' '}
                  {efficient && t(' · مرزی', ' · frontier')}
                </small>
              </span>
              <span className="track">
                <span
                  style={{
                    width: maximum.isZero() ? '0%' : r.amount.div(maximum).mul(100).toNumber() + '%',
                  }}
                />
              </span>
              <bdi>{cash(r.amount)}</bdi>
            </div>
          )
        })}
        {!eligible.length && (
          <p>{t('هیچ گزینه‌ای این شرایط را ندارد.', 'No offers meet these constraints.')}</p>
        )}
      </div>
    </section>
  )
}
