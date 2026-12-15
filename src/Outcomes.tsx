import type { Offer } from './types'
import { digits, type Load, type Money } from './engine'
import { score, type Evidence } from './evidence.ts'
import { format } from './format'
export function Outcomes({
  fa,
  m,
  w,
  picks,
  data,
  set,
}: {
  fa: boolean
  m: Money
  w: Load
  picks: Offer[]
  data: Evidence
  set: (d: Evidence) => void
}) {
  const { t, cash, num } = format(fa, m)
  const points = score(picks, w, m, data)
  const pct = (p: number) =>
    (p * 100).toLocaleString(fa ? 'fa-IR' : 'en-US', {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    }) + '%'
  const good = points
    .filter((p) => p.perSuccess && p.hits * 100 >= Number(data.minimum) * Number(data.n))
    .sort((a, b) => a.perSuccess!.cmp(b.perSuccess!))
  const valid = Number(data.n) > 0 && Number(data.n) <= 1000000
  const complete = points.length === picks.length
  return (
    <details className="outcomes">
      <summary>
        {t('محاسبه هزینه هر پاسخ موفق با نتایج شما', 'Calculate cost per success with your results')}
      </summary>
      <p>
        {t(
          'تعداد قبولی هر مدل را در یک مجموعه آزمون مشترک وارد کنید. داده‌ها از شماست و فقط در همین صفحه می‌ماند.',
          'Enter passes on the same test set for each offer. These are your observations, kept in this tab only.',
        )}
      </p>
      <div className="pair">
        <label>
          {t('تعداد کل آزمون‌ها', 'Total cases')}
          <input
            inputMode="numeric"
            dir="ltr"
            value={data.n}
            onChange={(e) => {
              const n = digits(e.target.value)
              if (/^\d{0,7}$/.test(n)) set({ ...data, n, counts: {} })
            }}
          />
        </label>
        <label>
          {t('حداقل موفقیت', 'Minimum success')} · {num(+data.minimum)}%
          <input
            type="range"
            min="0"
            max="100"
            value={data.minimum}
            onChange={(e) => set({ ...data, minimum: e.target.value })}
          />
        </label>
      </div>
      {!valid && data.n && <em>{t('بین ۱ تا یک میلیون آزمون', 'Use 1 to 1,000,000 cases')}</em>}
      {picks.map((o) => {
        const p = points.find((p) => p.o.id === o.id)
        return (
          <div key={o.id} className="observation">
            <label>
              <bdi>
                {o.model} · {o.provider}
              </bdi>
              <input
                dir="ltr"
                inputMode="numeric"
                disabled={!valid}
                placeholder={t('تعداد موفق', 'Passes')}
                value={data.counts[o.id] ?? ''}
                onChange={(e) => {
                  const v = digits(e.target.value)
                  if (/^\d{0,7}$/.test(v)) set({ ...data, counts: { ...data.counts, [o.id]: v } })
                }}
              />
            </label>
            {+data.counts[o.id] > +data.n && <em>{t('بیشتر از کل آزمون‌ها', 'Exceeds total cases')}</em>}
            {p && (
              <div>
                <div className="spread">
                  <bdi>{pct(p.rate)}</bdi>
                  <bdi>{p.perSuccess ? cash(p.perSuccess) : t('بدون موفقیت', 'No passes')}</bdi>
                </div>
                <div className={'rate ' + (p.efficient && complete ? 'efficient' : '')}>
                  <div className="track">
                    <span style={{ width: p.rate * 100 + '%' }} />
                  </div>
                </div>
                <small>
                  {t('بازه اطمینان ۹۵٪', '95% interval')}{' '}
                  <bdi dir="ltr">
                    {pct(p.range[0])} – {pct(p.range[1])}
                  </bdi>
                  {p.efficient && complete
                    ? t(' · روی مرز هزینه و موفقیت', ' · cost–success frontier')
                    : ''}
                </small>
              </div>
            )}
          </div>
        )
      })}
      <p role="status">
        {complete ? (
          good.length ? (
            <>
              {t(
                'کمترین هزینه تخمینی هر موفقیت در حد تعیین‌شده',
                'Lowest estimated cost per success meeting threshold',
              )}{' '}
              ·{' '}
              <bdi>
                {good[0].o.model} ({good[0].o.provider})
              </bdi>{' '}
              · <bdi>{cash(good[0].perSuccess)}</bdi>
            </>
          ) : (
            t('هیچ مدل موفقی به حد تعیین‌شده نمی‌رسد.', 'No successful model meets the threshold.')
          )
        ) : (
          t(
            'برای رتبه‌بندی به قیمت و نتایج همه مدل‌ها نیاز است.',
            'Ranking needs prices and results for all selections.',
          )
        )}
      </p>
      <small>
        {t(
          'هزینه متوسط هر درخواست تقسیم بر نرخ موفقیت نمونه. بازه ویلسون با فرض استقلال آزمون‌هاست. این برآورد تضمین عملکرد واقعی نیست.',
          'Estimated request cost divided by observed success rate. Wilson intervals assume independent trials. Production success may differ.',
        )}
      </small>
    </details>
  )
}
