import { useContext, useState } from 'react'
import { Download, Workflow } from 'lucide-react'
import { Goals } from './goals'
import { download, type Report } from './arenaData'
import { format } from './format'
import { rank } from './replay'
import { digits } from './engine'

export function Studio({ report, fa }: { report: Report; fa: boolean }) {
  const { t, num, cash, provider } = format(fa, { unit: 'USD' })
  const { results, fingerprint } = report,
    n = report.config.cases.length
  const goal = useContext(Goals)
  const [id, baseline] = useState(results[0].id),
    [allow, cascades] = useState(true)
  const [settings, update] = useState({
    requests: String(goal.requests),
    min: goal.min !== undefined ? String(goal.min) : '100',
    latency: goal.latency ? String(goal.latency) : '',
    reliability: '100',
    overhead: '0',
    budget: goal.budget ?? '',
  })
  const limits = {
    requests: Number(settings.requests),
    min: Number(settings.min),
    reliability: Number(settings.reliability),
    latency: settings.latency ? Number(settings.latency) : null,
    overhead: settings.overhead || '0',
    budget: settings.budget || null,
  }
  const valid = !!limits.requests && !!settings.min && !!settings.reliability
  const { policies, best } = rank(results, limits, allow)
  const before = policies.find((x) => x.first === id && !x.second)!
  const saving = before.monthly && best?.monthly ? before.monthly.minus(best.monthly) : null
  const name = (key: string) => {
    const r = results.find((x) => x.id === key)!
    return r.model + ' · ' + provider(r.offer!.provider)
  }
  const controls = {
    requests: t('درخواست ماهانه', 'Requests / month'),
    min: t('حداقل قبولی (%)', 'Minimum pass (%)'),
    reliability: t('پاسخ بدون خطای سرویس (%)', 'No service error (%)'),
    latency: t('سقف میانهٔ تأخیر (ms)', 'Median limit (ms)'),
    budget: t('سقف ماهانه (USD)', 'Monthly cap (USD)'),
    overhead: t('هزینهٔ مسیریابی هر هزار درخواست (USD)', 'Routing USD / 1K requests'),
  }
  const pct = (count: number) => num((100 * count) / n) + '%'
  return (
    <section className="labPanel studio">
      <div className="spread">
        <h2>
          <Workflow />
          {t('استودیوی بهینه‌سازی', 'Optimization Studio')}
        </h2>
        <button
          className="line"
          disabled={!valid || !best}
          onClick={() =>
            download(
              {
                fingerprint,
                limits,
                allow,
                baseline: before,
                selected: best,
                currency: 'USD',
                trigger: ['provider error', 'blank', 'invalid_json', 'invalid_number'],
                method: 'replay-v1',
              },
              'policy',
            )
          }
        >
          <Download />
          {t('دریافت سیاست', 'Export policy')}
        </button>
      </div>
      <p>
        {t(
          'کم‌هزینه‌ترین مسیر را با بازپخش پاسخ‌های ثبت‌شده و محدودیت‌های شما پیدا می‌کنیم. این شبیه‌سازی هیچ مدلی را فراخوانی نمی‌کند.',
          'Replay recorded outputs to find the lowest monthly cost within your constraints. No provider calls are made.',
        )}
      </p>
      <div className="controls">
        <label>
          {t('مدل مبنا', 'Baseline model')}
          <select value={id} onChange={(e) => baseline(e.target.value)}>
            {results.map((r) => (
              <option key={r.id} value={r.id}>
                {name(r.id)}
              </option>
            ))}
          </select>
        </label>
        {(Object.keys(controls) as (keyof typeof controls)[]).map((k) => (
          <label key={k}>
            {controls[k]}
            <input
              name={k}
              value={settings[k]}
              dir="ltr"
              inputMode="decimal"
              placeholder={k === 'budget' || k === 'latency' ? t('بدون سقف', 'No limit') : '0'}
              onChange={(e) => {
                const v = digits(e.target.value)
                const ok =
                  k === 'requests'
                    ? /^\d{0,9}$/.test(v) && +v <= 1e8
                    : /^(?:\d{1,12}(?:\.\d{0,8})?)?$/.test(v)
                if (ok && (!['min', 'reliability'].includes(k) || +v <= 100))
                  update({ ...settings, [k]: v })
              }}
            />
          </label>
        ))}
        <label className="retryToggle">
          <input type="checkbox" checked={allow} onChange={(e) => cascades(e.target.checked)} />
          {t('اجازهٔ مدل پشتیبان', 'Allow fallbacks')}
        </label>
      </div>
      <div aria-live="polite">
        {!valid ? (
          <p>
            {t(
              'تعداد درخواست و حداقل درصدها را وارد کنید.',
              'Enter a positive request volume and both minimums.',
            )}
          </p>
        ) : !best ? (
          <p>
            {t(
              'هیچ مسیر با دادهٔ کافی واجد شرایط نیست. مصرف توکن و محدودیت‌ها را بررسی کنید.',
              'No fully priced path qualifies. Check usage and constraints.',
            )}
          </p>
        ) : (
          <>
            <div className="route">
              <bdi>{name(best.first)}</bdi>
              {best.second && (
                <>
                  <span>
                    {t('خطا یا خروجی نامعتبر', 'Error or invalid format')} · {num(best.retries)}/{num(n)}
                  </span>
                  <bdi>{name(best.second)}</bdi>
                </>
              )}
            </div>
            <div className="scoreTable">
              <div>
                <span>{t('سنجه', 'Metric')}</span>
                <span>{t('مبنا', 'Baseline')}</span>
                <span>{t('پیشنهاد', 'Selected')}</span>
              </div>
              {[
                [t('هزینه ماهانه', 'Monthly cost'), cash(before.monthly), cash(best.monthly)],
                [t('قبولی', 'Passed'), pct(before.passes), pct(best.passes)],
                [t('بدون خطای سرویس', 'No service error'), pct(before.reliable), pct(best.reliable)],
                [
                  t('میانه (ms)', 'Median (ms)'),
                  before.median === null ? '—' : num(before.median),
                  best.median === null ? '—' : num(best.median),
                ],
                [t('هر موفقیت', 'Per success'), cash(before.perSuccess), cash(best.perSuccess)],
              ].map(([key, a, b]) => (
                <div key={key}>
                  <span>{key}</span>
                  <bdi>{a}</bdi>
                  <bdi>{b}</bdi>
                </div>
              ))}
            </div>
            <div className="delta">
              {!saving
                ? t('هزینهٔ مبنا نامشخص است.', 'Baseline cost unavailable.')
                : saving.isZero()
                  ? t(
                      'با این شرایط صرفه‌جویی برآورد نمی‌شود.',
                      'No projected savings at these settings.',
                    )
                  : saving.isPositive()
                    ? t('صرفه‌جویی تخمینی در ماه', 'Projected monthly savings')
                    : t('افزایش تخمینی در ماه', 'Projected monthly increase')}{' '}
              {saving && !saving.isZero() && <bdi>{cash(saving.abs())}</bdi>}
            </div>
            <details>
              <summary>{t('جزئیات محاسبه و مسیرها', 'Inspect calculation and routes')}</summary>
              <p>
                {t(
                  'هزینهٔ کل نمونه‌ها ÷ تعداد نمونه‌ها × تعداد درخواست ماهانه',
                  'Total replay cost ÷ cases × monthly volume',
                )}
              </p>
              <bdi dir="ltr">
                {cash(best.total)} ÷ {num(n)} × {num(limits.requests)} ≈ {cash(best.monthly)}
              </bdi>
              {policies.map((p) => (
                <p key={p.first + '-' + p.second}>
                  <bdi>
                    {name(p.first)}
                    {p.second ? ' → ' + name(p.second) : ''}
                  </bdi>{' '}
                  · {pct(p.passes)} · <bdi>{cash(p.monthly)}</bdi> ·{' '}
                  {p.eligible ? t('مجاز', 'Eligible') : t('حذف شد', 'Excluded')}
                </p>
              ))}
              {best.rows.map((r) => (
                <div className="evidenceLine" key={r.index}>
                  <span>
                    #{num(r.index + 1)} · {r.rerouted ? t('پشتیبان', 'Fallback') : t('اصلی', 'Primary')}
                  </span>
                  <span>{r.passed ? '✓' : '×'}</span>
                  <bdi>{cash(r.cost)}</bdi>
                </div>
              ))}
            </details>
          </>
        )}
      </div>
      <p>
        {t(
          'فقط خطای سرویس، پاسخ خالی یا قالب غیرقابل‌خواندن باعث ارجاع می‌شود. هزینه و زمان دو تلاش جمع می‌شود. برآورد با فرض تکرار همین ترکیب ورودی است. هزینهٔ کش، مالیات و تأخیر مسیریابی لحاظ نشده است.',
          'Only service errors, blank outputs or parse failures trigger fallback. Both attempts count toward cost and serial latency. Estimates assume the same case mix. Cache effects, taxes and routing delay are excluded.',
        )}
      </p>
    </section>
  )
}
