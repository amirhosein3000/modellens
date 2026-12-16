import { useState, useRef } from 'react'
import { FileSpreadsheet, Download } from 'lucide-react'
import { format } from './format'
import { digits } from './engine'
import { download } from './arenaData'
import { sampleCSV, templateCSV } from './dataset'
import { measured } from './measured'
import { prepare, compare, pythonRoute } from './play'
import './play.css'
function save(name: string, txt: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export function Playground({ fa }: { fa: boolean }) {
  const { t, num, cash } = format(fa, { unit: 'USD' })
  const [data, set] = useState(() => prepare(sampleCSV)),
    [rates, prices] = useState(['1', '6']),
    [volume, requests] = useState('12000'),
    [target, aim] = useState(90),
    [loose, relax] = useState(false),
    [origin, source] = useState('sample'),
    [err, error] = useState(false),
    [selected, select] = useState(-1),
    [index, pick] = useState(0)
  const file = useRef<HTMLInputElement>(null)
  function load(txt: string, id: string) {
    const next = prepare(txt)
    set(next)
    source(id)
    prices(id === 'sample' ? ['1', '6'] : next.models.map(() => ''))
    error(false)
    select(-1)
    pick(0)
  }
  const { rows, models } = data,
    n = rows.length
  const { routes, best } = compare(data, rates, volume, target, loose)
  const route = routes[selected] ?? best ?? routes[0],
    row = rows[index]
  const names = (x: typeof route) => [models[x.a], ...(x.b < 0 ? [] : [models[x.b]])]
  const title = (x: typeof route) => names(x).join(' → ')
  const percent = (x: number) => num(Math.round(x * 1000) / 10) + '%'
  const limits = {
    origin,
    models,
    usdPerThousand: rates.map((x) => x || null),
    requests: volume || null,
    minAccuracy: target,
    loose,
    sampleSize: n,
  }
  const max = Math.max(1, ...routes.map((x) => x.monthly?.toNumber() ?? 0))
  return (
    <main className="arena wrap evolution play">
      <div className="spread labHead">
        <h1>
          <FileSpreadsheet />
          {t('آزمایش با دادهٔ شما', 'Dataset playground')}
        </h1>
        <a className="line" href="#evolution">
          DSPy
        </a>
      </div>
      <p>
        {t(
          'فایل در همین صفحه پردازش می‌شود. هیچ داده‌ای ارسال یا ذخیره نمی‌شود.',
          'Files stay in this tab. No uploads to a server or persistent storage.',
        )}
      </p>
      <section className="labPanel">
        <div className="playActions">
          <button className="primary" onClick={() => file.current?.click()}>
            {t('انتخاب فایل CSV', 'Open CSV')}
          </button>
          <input
            hidden
            ref={file}
            type="file"
            style={{ display: 'none' }}
            aria-label="CSV"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                if (f.size > 1000000) throw Error()
                load(new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer()), 'file')
              } catch {
                error(true)
              }
            }}
          />
          <button
            className="line"
            aria-pressed={origin === 'sample'}
            onClick={() => load(sampleCSV, 'sample')}
          >
            {t('مثال مسیریابی', 'Routing example')}
          </button>
          <button className="line" aria-pressed={origin === 'qwen'} onClick={() => load(measured, 'qwen')}>
            {t('آزمون واقعی دو مدل Qwen', 'Two measured Qwen runs')}
          </button>
          <button className="line" onClick={() => save('template.csv', templateCSV)}>
            <Download />
            {t('قالب CSV', 'CSV template')}
          </button>
        </div>
        {err && (
          <p role="alert">
            {t(
              'فایل خوانده نشد. نتایج قبلی باقی مانده‌اند. قالب، ورودی‌های تکراری و اندازه را بررسی کنید.',
              'Could not read CSV. Previous results remain. Check headers, duplicate inputs and size.',
            )}
          </p>
        )}
        <p>
          {t(
            'حداکثر ۱۰۰۰ ردیف یکتا و ۸ مدل، تا یک مگابایت. دو ستون اول ورودی و پاسخ مرجع، سپس یک ستون برای پاسخ هر مدل.',
            'Up to 1,000 unique rows, 8 models and 1 MB. Start with input and expected, then one response column per model.',
          )}{' '}
          <bdi dir="ltr">input,expected,Model A,Model B</bdi>
        </p>
        <strong>
          {num(n)} {t('نمونه', 'cases')} ·{' '}
          {origin === 'sample'
            ? t('پاسخ‌ها و قیمت‌های فرضی', 'Simulated predictions and prices')
            : origin === 'qwen'
              ? t(
                  'اجرای محلی روی تیکت‌های ساختگی · قیمت نامشخص',
                  'Local CPU run on synthetic tickets · no price supplied',
                )
              : data.local
                ? t(
                    'فقط دو ستون دریافت شد. هر ردیف با نزدیک‌ترین ردیف دیگر از نظر اشتراک واژه‌ها مقایسه شد.',
                    'Two columns detected. Each label is predicted from the other row with highest word overlap.',
                  )
                : t('پاسخ‌های فایل شما', 'Your supplied responses')}
        </strong>
        {origin === 'qwen' && (
          <button className="line" onClick={() => save('qwen.csv', measured)}>
            Qwen CSV ↓
          </button>
        )}
      </section>
      <div className="evoGrid">
        <section className="labPanel">
          <h2>{t('معیار انتخاب', 'Decision criteria')}</h2>
          <label>
            {t('حداقل دقت', 'Minimum accuracy')} · {num(target)}%
            <input type="range" min="0" max="100" value={target} onChange={(e) => aim(+e.target.value)} />
          </label>
          <label>
            {t('درخواست ماهانه', 'Monthly requests')}
            <input
              dir="ltr"
              inputMode="numeric"
              value={volume}
              onChange={(e) => {
                const x = digits(e.target.value)
                if (/^(?:[1-9]\d{0,8})?$/.test(x)) requests(x)
              }}
            />
          </label>
          <p>{t('فرض هزینهٔ هر هزار فراخوانی به دلار', 'Assumed USD per 1,000 calls')}</p>
          {models.map((m, i) => (
            <label key={i}>
              <bdi>{m}</bdi>
              <input
                dir="ltr"
                inputMode="decimal"
                placeholder="—"
                value={rates[i]}
                onChange={(e) => {
                  const x = digits(e.target.value)
                  if (/^(?:\d{1,9}(?:\.\d{0,8})?)?$/.test(x)) prices(rates.map((r, j) => (i === j ? x : r)))
                }}
              />
            </label>
          ))}
          <label>
            <input type="checkbox" checked={loose} onChange={(e) => relax(e.target.checked)} />{' '}
            {t('یکسان‌سازی حروف عربی و فارسی، بزرگی حروف و فاصله‌ها', 'Normalize ی / ک, case and whitespace')}
          </label>
        </section>
        <section className="labPanel">
          <h2>{t('مقایسهٔ مسیرها', 'Compare routes')}</h2>
          <div role="status" className="takeaway">
            {best ? (
              <>
                {t('کم‌هزینه‌ترین مسیر واجد شرایط با قیمت مشخص', 'Lowest eligible priced route')} ·{' '}
                <bdi dir="ltr">{title(best)}</bdi> · <bdi>{cash(best.monthly)}</bdi>
              </>
            ) : routes.some((x) => x.pass) ? (
              t('برای رتبه‌بندی، قیمت و حجم را وارد کنید.', 'Enter prices and volume to rank routes.')
            ) : (
              t('هیچ مسیری به دقت هدف نرسید.', 'No route meets the target.')
            )}
          </div>
          <p>
            {t(
              'فقط پاسخ خالی به مدل دوم می‌رسد. پاسخ غلط دوباره ارسال نمی‌شود. نمودار هزینهٔ ماهانه را نشان می‌دهد.',
              'Only blanks trigger fallback. Wrong answers are never retried. Bars show monthly cost.',
            )}
          </p>
          <div className="trials">
            {routes.map((x, i) => (
              <button
                key={i}
                aria-pressed={x === route}
                onClick={() => {
                  select(i)
                  pick(x.misses[0] ?? 0)
                }}
              >
                <bdi dir="ltr">{title(x)}</bdi>
                <bdi>{cash(x.monthly)}</bdi>
                <span>
                  {percent(x.hits / n)} · {num(x.hits)}/{num(n)}
                </span>
                <span>{x.pass ? t('مجاز', 'Pass') : t('زیر هدف', 'Below target')}</span>
                {x.monthly && (
                  <span className="costTrack">
                    <span style={{ width: (x.monthly.toNumber() / max) * 100 + '%' }} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      </div>
      <section className="labPanel">
        <h2>
          <bdi dir="ltr">{title(route)}</bdi>
        </h2>
        <p>
          {t('بازهٔ ویلسون ۹۵٪', '95% Wilson interval')} · <bdi>{route.range.map(percent).join(' – ')}</bdi> ·{' '}
          {num(route.retries)} {t('ارجاع به مدل دوم', 'fallbacks')} · {num(route.misses.length)}{' '}
          {t('خطا', 'errors')}
        </p>
        <div className="playActions">
          <label>
            {t('بررسی ردیف', 'Inspect row')}{' '}
            <select value={index} onChange={(e) => pick(+e.target.value)}>
              {rows.map((_, i) => (
                <option key={i} value={i}>
                  {num(i + 1)} · {route.misses.includes(i) ? t('خطا', 'Error') : t('درست', 'Correct')}
                </option>
              ))}
            </select>
          </label>
          <button
            className="line"
            disabled={!route.misses.length}
            onClick={() => pick(route.misses.find((i) => i > index) ?? route.misses[0])}
          >
            {t('خطای بعدی', 'Next error')}
          </button>
        </div>
        <p dir="auto">{row.input}</p>
        <div className="playActions">
          <strong>
            {t('مرجع', 'Expected')} · <bdi>{row.expected}</bdi>
          </strong>
          {models.map((name, i) => (
            <span key={i}>
              <bdi>{name}</bdi> · <bdi>{row.predictions[i] || '—'}</bdi>
            </span>
          ))}
        </div>
        <p>
          {t(
            'نتیجه بر اساس همین نمونه‌هاست. پیش از استفاده روی داده‌های مستقل بررسی کنید. کد پایتون مسیر انتخابی را با تابع پیش‌بینی شما اجرا می‌کند.',
            'Results reflect this sample. Verify on independent data. The Python router uses your own prediction function.',
          )}
        </p>
        <div className="playActions">
          <button
            className="primary"
            onClick={() =>
              download({ ...limits, routes, recommended: best ? names(best) : null }, 'comparison')
            }
          >
            {t('گزارش بدون متن ورودی', 'Report without input text')}
          </button>
          <button
            className="line"
            disabled={data.local}
            onClick={() => save('route.py', pythonRoute(names(route)))}
          >
            {t('کد پایتون مسیر انتخابی', 'Selected route in Python')}
          </button>
        </div>
      </section>
    </main>
  )
}
