import { useState } from 'react'
import { Decimal } from 'decimal.js'
import { compare, compatible } from './promptDiff'
import { parseFile, post, type Report } from './arenaData'
import { format } from './format'

export function PromptDiff({ report, fa }: { report: Report; fa: boolean }) {
  const { t, num, cash } = format(fa, { unit: 'USD' })
  const [next, setNext] = useState<Report | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (report.config.mode !== 'import') return null
  const load = async (file: File) => {
    setError('')
    setNext(null)
    setBusy(true)
    try {
      if (file.size > 262144) throw Error('invalid')
      const config = parseFile(
        await file.text(),
        report.config,
        report.results.flatMap((r) => (r.offer ? [r.offer] : [])),
      )
      if (
        config.mode !== 'import' ||
        JSON.stringify(config.models) !== JSON.stringify(report.config.models) ||
        config.validator !== report.config.validator ||
        JSON.stringify(config.cases.map((c) => [c.input, c.expected])) !==
          JSON.stringify(report.config.cases.map((c) => [c.input, c.expected]))
      )
        throw Error('mismatch')
      const response = await post<{ report: Report; ticket: null }>('run', { config, save: false })
      if (!compatible(report, response.report)) throw Error('mismatch')
      setNext(response.report)
    } catch (e) {
      setError(
        (e as Error).message === 'mismatch'
          ? t(
              'پرامپت را تغییر دهید و مدل‌ها، نسخه‌ها، قیمت‌ها، ترتیب نمونه‌ها و اعتبارسنج را ثابت نگه دارید.',
              'Change the prompt and keep models, versions, pricing, ordered cases and validator identical.',
            )
          : t('فایل یا ارزیابی معتبر نیست.', 'Invalid report or evaluation failed.'),
      )
    }
    setBusy(false)
  }
  return (
    <details className="promptDiff">
      <summary>{t('مقایسهٔ تغییر دستور', 'Compare prompt change')}</summary>
      <p>
        {import.meta.env.MODE === 'pages'
          ? t(
              'گزارش دوم را انتخاب کنید. ارزیابی فقط در همین مرورگر انجام می‌شود.',
              'Choose a second JSON report. Scoring stays in this browser.',
            )
          : t(
              'گزارش دوم JSON را بارگذاری کنید؛ پاسخ‌ها فقط روی سرویس همین سایت ارزیابی می‌شوند.',
              'Upload a second JSON report. Responses are evaluated only by this site service.',
            )}
      </p>
      <label>
        {t('گزارش پس از تغییر', 'Report after prompt change')}{' '}
        <input
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(e) => {
            const f = e.currentTarget.files?.[0]
            if (f) void load(f)
            e.currentTarget.value = ''
          }}
        />
      </label>
      {busy && <p role="status">{t('در حال ارزیابی…', 'Evaluating…')}</p>}
      {error && <p role="alert">{error}</p>}
      {next && (
        <>
          <div className="promptDiff-prompts">
            <div>
              <b>{t('پیش از تغییر', 'Before')}</b>
              <pre>{report.config.prompt || '—'}</pre>
            </div>
            <div>
              <b>{t('پس از تغییر', 'After')}</b>
              <pre>{next.config.prompt || '—'}</pre>
            </div>
          </div>
          <p>
            {t(
              'این مقایسه فقط همین مجموعه را توصیف می‌کند و برتری دستور تازه را تعیین نمی‌کند. داده‌های ناقص با خط تیره نشان داده می‌شوند.',
              'This comparison describes this suite only. It does not establish that the new prompt is better. Missing data appears as a dash.',
            )}
          </p>
          {compare(report, next).map((x) => (
            <section key={x.id}>
              <h4>
                <bdi>{x.model}</bdi>
              </h4>
              <p>
                {t('پیش', 'Before')}: {num(x.before.passed)}/{num(x.before.total)} ·{' '}
                {t('توکن', 'tokens')}: {x.before.tokens !== null ? num(x.before.tokens) : '—'} ·{' '}
                {t('دلار برای هر موفقیت', 'USD per success')} ·{' '}
                {x.before.perSuccess ? cash(new Decimal(x.before.perSuccess)) : '—'}
              </p>
              <p>
                {t('پس', 'After')}: {num(x.after.passed)}/{num(x.after.total)} · {t('توکن', 'tokens')}:{' '}
                {x.after.tokens !== null ? num(x.after.tokens) : '—'} ·{' '}
                {t('دلار برای هر موفقیت', 'USD per success')} ·{' '}
                {x.after.perSuccess ? cash(new Decimal(x.after.perSuccess)) : '—'}
              </p>
              <p>
                {t('نمونه‌های افت‌کرده', 'Regressed cases')}:{' '}
                {x.regressions.length ? x.regressions.map((i) => num(i + 1)).join('، ') : '—'}
              </p>
            </section>
          ))}
        </>
      )}
    </details>
  )
}
