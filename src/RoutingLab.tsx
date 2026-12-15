import { useState } from 'react'
import { Download, Workflow } from 'lucide-react'
import { digits, prices, type Load, type Money } from './engine'
import { download } from './arenaData'
import { Workload } from './ui'
import { format } from './format'
import { project } from './routing'
import type { Fixture } from './matching'
import type { Offer } from './types'
export type RoutingProps = { fa: boolean; offers: Offer[]; m: Money; initial: Load }
export function RoutingLab({ fa, offers, m, initial, rows }: RoutingProps & { rows: Fixture[] }) {
  const { t, cash, num, provider } = format(fa, m)
  const [load, usage] = useState(initial)
  const [id, select] = useState(''),
    [mode, choose] = useState<'both' | 'different' | 'none'>('both'),
    [cache, setCache] = useState(0),
    [fee, change] = useState('0')
  const options = offers.filter((o) => prices(o, m))
  const offer = options.find((o) => o.id === id) ?? options[0]
  if (!offer) return null
  const result = project(offer, load, m, rows, mode, cache, fee)
  const arrow = fa ? '←' : '→'
  return (
    <section className="labPanel routeLab">
      <div className="spread">
        <h2>
          <Workflow />
          {t('چند درخواست به مدل می‌رسد؟', 'How many calls reach the model?')}
        </h2>
        <button
          className="line"
          disabled={!result}
          onClick={() =>
            download(
              {
                kind: 'synthetic-routing-projection-v1',
                dataset: rows[0].split,
                offer,
                load,
                m,
                mode,
                cache,
                feePerThousand: fee || '0',
                result,
              },
              'routing',
            )
          }
        >
          <Download />
          {t('دریافت محاسبه', 'Export forecast')}
        </button>
      </div>
      <p>
        {t(
          'شبیه‌سازی با نسبت‌های مجموعهٔ انتخابی و قیمت ثبت‌شده. دقت مدل و کیفیت نهایی سنجیده نشده‌اند.',
          'Forecast from the selected synthetic case mix and snapshot rates. Model accuracy and end-to-end quality are unmeasured.',
        )}
      </p>
      <Workload t={t} w={load} update={usage} />
      <div className="controls">
        <label>
          {t('مدل و فروشنده', 'Model and provider')}
          <select value={offer.id} onChange={(e) => select(e.target.value)}>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.model} · {provider(o.provider)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('تصمیم خودکار', 'Automatic decisions')}
          <select value={mode} onChange={(e) => choose(e.target.value as typeof mode)}>
            <option value="both">{t('یکسان و متفاوت', 'Match and different')}</option>
            <option value="different">{t('فقط متفاوت', 'Different only')}</option>
            <option value="none">{t('هیچ‌کدام', 'None')}</option>
          </select>
        </label>
        <label>
          {t('هزینهٔ جانبی هر هزار ورودی', 'Overhead / 1K inputs')} ({m.unit})
          <input
            dir="ltr"
            inputMode="decimal"
            value={fee}
            onChange={(e) => {
              const v = digits(e.target.value)
              if (/^(?:\d{1,12}(?:\.\d{0,8})?)?$/.test(v)) change(v)
            }}
          />
        </label>
        <label>
          {t('فرض پاسخ تکراری از کش', 'Assumed cache hits')} · {num(cache)}%
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={cache}
            onChange={(e) => setCache(+e.target.value)}
          />
        </label>
      </div>
      {result ? (
        <div aria-live="polite">
          <div className="route">
            <bdi>
              {num(load.requests)} {t('ورودی', 'inputs')}
            </bdi>
            <span>{arrow}</span>
            <bdi>
              {t('تصمیم محلی', 'Local decisions')} · {num(result.accepted)}/{num(rows.length)}
            </bdi>
            <span>{arrow}</span>
            <bdi>
              {t('کش', 'Cache')} · {num(cache)}%
            </bdi>
            <span>{arrow}</span>
            <bdi>
              {num(result.calls)} {t('فراخوانی مدل', 'model calls')}
            </bdi>
          </div>
          <div className="decisions">
            {[
              [t('ارسال همه به مدل', 'All to model'), result.baseline],
              [t('هزینهٔ مسیر جدید', 'New monthly cost'), result.routed],
              [
                result.difference.isNegative()
                  ? t('افزایش ماهانه', 'Monthly increase')
                  : t('صرفه‌جویی احتمالی', 'Potential savings'),
                result.difference.abs(),
              ],
            ].map(([key, v], i) => (
              <div key={i}>
                {String(key)}
                <strong>
                  <bdi>{cash(v as typeof result.baseline)}</bdi>
                </strong>
              </div>
            ))}
          </div>
          <p>
            {t('خطا در تصمیم‌های خودکار', 'Incorrect automatic decisions')} · {num(result.errors)}/
            {num(result.accepted)} ·{' '}
            {t(
              'فرض می‌کنیم کش فقط برای ورودی کاملاً یکسان، با همان مدل و نسخهٔ پرامپت، پس از قواعد اعمال شود. هزینهٔ کش و قواعد را در هزینهٔ جانبی وارد کنید.',
              'Cache hits apply only to remaining identical inputs with the same model and prompt version. Include cache and rules costs in overhead.',
            )}
          </p>
        </div>
      ) : (
        <p>{t('مصرف از ظرفیت مدل بیشتر است.', 'Usage exceeds context capacity.')}</p>
      )}
    </section>
  )
}
