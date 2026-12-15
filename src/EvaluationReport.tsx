import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Check,
  CircleX,
  WholeWord,
  ScanText,
  ShieldCheck,
} from 'lucide-react'
import { format } from './format'
import { Logo } from './ui'
import { download, type Report, type Result } from './arenaData'
import { Studio } from './Studio'
import { PromptDiff } from './PromptComparison'
import { CostFrontier } from './CostFrontier'
import { Decimal } from 'decimal.js'

export function EvaluationReport({
  fa,
  report,
  edit,
}: {
  fa: boolean
  report: Report
  edit: () => void
}) {
  const { t, num, cash, date, provider } = format(fa, { unit: 'USD' })
  const { config, results } = report
  const local = config.mode === 'local'
  const [failures, filter] = useState(false)
  const n = config.cases.length
  const pct = (x: number) =>
    x.toLocaleString(fa ? 'fa-IR' : 'en-US', { style: 'percent', maximumFractionDigits: 1 })
  const latency = (x?: number | null) =>
    x == null ? '—' : x.toLocaleString(fa ? 'fa-IR' : 'en-US', { maximumFractionDigits: 3 }) + ' ms'
  const money = (x: string | null) => (x === null ? '—' : cash(new Decimal(x)))
  const tokens = (r: Result) =>
    r.rows.every((c) => c.inputTokens !== undefined && c.outputTokens !== undefined)
      ? num(r.rows.reduce((s, c) => s + c.inputTokens! + c.outputTokens!, 0))
      : '—'
  const reasons: Record<string, string> = {
    mismatch: t('تفاوت پاسخ', 'Answer mismatch'),
    invalid_json: t('ساختار JSON نامعتبر', 'Invalid JSON'),
    missing_field: t('فیلد الزامی موجود نیست', 'Missing required field'),
    wrong_type: t('نوع داده نادرست', 'Wrong data type'),
    too_deep: t('ساختار بسیار عمیق', 'Excessive nesting'),
    invalid_number: t('عدد نامعتبر', 'Invalid number'),
    timeout: t('پایان مهلت پاسخ', 'Timeout'),
    provider: t('خطای ارائه‌دهنده', 'Provider error'),
    incomplete: t('پاسخ ناقص', 'Incomplete response'),
    skipped: t('اجرا نشد', 'Skipped'),
  }
  const indexes = config.cases
    .map((_, i) => i)
    .filter((i) => !failures || results.some((r) => r.rows[i].reason))
  const metrics = [
    t('میانهٔ زمان پاسخ', 'Median latency'),
    t('کل توکن‌ها', 'Total tokens'),
    t('هزینهٔ تخمینی API', 'Estimated API cost'),
    t('هزینهٔ هر موفقیت', 'Cost per success'),
  ]
  return (
    <section className="report">
      <div className="spread reportActions">
        <button className="line" onClick={edit}>
          {fa ? <ArrowRight /> : <ArrowLeft />}
          {t('ویرایش آزمون', 'Edit test')}
        </button>
        <button
          className="primary"
          onClick={() => download(report, 'report-' + report.fingerprint.slice(0, 8))}
        >
          <Download />
          {t('دریافت گزارش', 'Export report')}
        </button>
      </div>
      <div className="spread reportMeta">
        <h2>
          {local
            ? t('نتایج اجرای محلی', 'Local run results')
            : t('ارزیابی پاسخ‌های واردشده', 'Imported response scores')}
        </h2>
        <small>
          {date(report.created)} · <bdi>{report.fingerprint.slice(0, 12)}</bdi>
        </small>
      </div>
      <div className="scoreboard">
        {results.map((r, i) => (
          <section key={r.id}>
            <div className="localModel">
              {r.offer ? (
                <Logo o={r.offer} />
              ) : (
                <span className={'modelMark m' + i}>{i ? <ScanText /> : <WholeWord />}</span>
              )}
              <div>
                <bdi>{r.model}</bdi>
                <small>
                  {r.offer ? provider(r.offer.provider) : t('دسته‌بند محلی', 'Local classifier')}
                </small>
              </div>
            </div>
            <div className="spread rateSummary">
              <strong>{pct(r.passed / n)}</strong>
              <span>
                {num(r.passed)} {t('از', 'of')} {num(n)} {t('موفق', 'passed')}
              </span>
            </div>
            <div className="meter" aria-hidden="true">
              {r.rows.map((row, k) => (
                <span key={k} className={row.reason ? 'miss' : ''} />
              ))}
            </div>
            <small>
              {t('بازه اطمینان ۹۵٪ ویلسون', '95% Wilson interval')}{' '}
              <bdi dir="ltr">
                {pct(r.interval[0])} – {pct(r.interval[1])}
              </bdi>
            </small>
            <dl>
              {local ? (
                <>
                  <div>
                    <dt>{metrics[0]}</dt>
                    <dd>
                      <bdi>{latency(r.medianMs)}</bdi>
                    </dd>
                  </div>
                  <div>
                    <dt>{t('پاسخ نادرست', 'Incorrect answers')}</dt>
                    <dd>{num(n - r.passed)}</dd>
                  </div>
                </>
              ) : (
                [
                  latency(r.medianMs) + (r.timed !== n ? ' (' + num(r.timed) + '/' + num(n) + ')' : ''),
                  tokens(r),
                  money(r.cost),
                  money(r.perSuccess),
                ].map((value, k) => (
                  <div key={k}>
                    <dt>{metrics[k]}</dt>
                    <dd>
                      <bdi>{value}</bdi>
                    </dd>
                  </div>
                ))
              )}
            </dl>
          </section>
        ))}
      </div>
      <p className="caveat">
        <ShieldCheck />
        {local
          ? t(
              'زمان فقط برای پیش‌بینی روی این دستگاه اندازه‌گیری شد. این مدل‌ها توکن API ندارند. هزینهٔ پردازش محلی محاسبه نشده است.',
              'Timings measure local prediction only. No API tokens were consumed. Machine costs are excluded.',
            )
          : t(
              'زمان و تعداد توکن را شما وارد کرده‌اید. هزینه با تعرفهٔ عادی دلاری تخمین زده شده است. خط تیره یعنی داده کافی نیست.',
              'Usage and timing are supplied by you. Costs use standard USD snapshot rates. A dash means insufficient data.',
            )}
      </p>
      {!local && (
        <>
          {results.some((r) => r.offer?.currency !== 'USD') && (
            <p>
              {t(
                'برای تعرفهٔ صرفاً ریالی، هزینهٔ دلاری محاسبه نمی‌شود.',
                'IRR-only listings are excluded from USD calculations.',
              )}
            </p>
          )}
          <Studio key={report.fingerprint} report={report} fa={fa} />
          <CostFrontier fa={fa} results={results} n={n} />
          <PromptDiff key={'prompt' + report.fingerprint} report={report} fa={fa} />
        </>
      )}
      <div className="spread reportMeta">
        <h2>{t('بررسی پاسخ‌ها', 'Inspect responses')}</h2>
        <label>
          <input type="checkbox" checked={failures} onChange={(e) => filter(e.target.checked)} />
          {t('فقط خطاها', 'Failures only')}
        </label>
      </div>
      {!indexes.length && <p>{t('همهٔ پاسخ‌ها درست بودند.', 'All cases passed.')}</p>}
      <div className="traceTable">
        {indexes.map((i) => (
          <div
            className="traceRow"
            key={i}
            style={{ '--models': results.length } as React.CSSProperties}
          >
            <div>
              <small>
                {t('نمونه', 'Case')} {num(i + 1)}
              </small>
              <div dir="auto">{config.cases[i].input}</div>
              <small>
                {t('انتظار', 'Expected')} · <bdi>{config.cases[i].expected}</bdi>
              </small>
            </div>
            {results.map((r) => {
              const row = r.rows[i]
              return (
                <div key={r.id}>
                  <small>
                    <bdi>
                      {r.model} {r.offer ? '· ' + provider(r.offer.provider) : ''}
                    </bdi>
                  </small>
                  <div className={row.reason ? 'verdict fail' : 'verdict'}>
                    {row.reason ? <CircleX /> : <Check />}
                    <bdi>{row.output || '—'}</bdi>
                  </div>
                  <small>
                    {row.reason ? reasons[row.reason] : t('موفق', 'Passed')} ·{' '}
                    <bdi>{latency(row.latencyMs)}</bdi>
                  </small>
                  {!local && (
                    <small>
                      <bdi dir="ltr">
                        {row.inputTokens ?? '—'} + {row.outputTokens ?? '—'} · {money(row.cost)}
                      </bdi>
                    </small>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <details className="schema">
        <summary>{t('روش امتیازدهی و شناسهٔ اجرا', 'Scoring and reproducibility')}</summary>
        <p>
          {t(
            'موفقیت برابر است با تعداد قبولی تقسیم بر کل نمونه‌ها. این نتیجه فقط مربوط به همین آزمون است.',
            'Success divides passes by all cases. Results apply only to this test set.',
          )}{' '}
          {t('گزارش دانلودی شامل تمام داده‌های واردشده است.', 'Export includes all submitted data.')}
        </p>
        <code dir="ltr">
          {config.validator} · {report.versions.validator} · {report.versions.local}
          <br />
          {report.fingerprint}
        </code>
      </details>
    </section>
  )
}
