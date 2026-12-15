import { useRef, useState } from 'react'
import {
  Check,
  Download,
  FileUp,
  FlaskConical,
  History,
  Play,
  Plus,
  Trash2,
  WholeWord,
  ScanText,
  ShieldCheck,
  RotateCcw,
  ChevronDown,
  TriangleAlert,
} from 'lucide-react'
import type { Offer } from './types'
import { format } from './format'
import { Logo, Modal } from './ui'
import {
  demo,
  external,
  download,
  parseFile,
  post,
  labels,
  type Config,
  type Case,
  type Report,
  type Reply,
} from './arenaData'
import { EvaluationReport } from './EvaluationReport'
import './arena.css'

type Receipt = { ticket: string; created: string; mode: string }
const pages = import.meta.env.MODE === 'pages'
const historyKey = pages ? 'modellens-pages-reports-v1' : 'ml-reports-v1'
function receipts(): Receipt[] {
  try {
    return JSON.parse(localStorage.getItem(historyKey) || '[]')
  } catch {
    return []
  }
}
const blank = () => ({ input: '', expected: 'shipping' })

export function Arena({
  fa,
  offers,
  connected,
  initial,
}: {
  fa: boolean
  offers: Offer[]
  connected: boolean | null
  initial: Offer[]
}) {
  const { t, num, date, provider } = format(fa, { unit: 'USD' })
  const [local, setLocal] = useState(() => demo(fa))
  const [remote, setRemote] = useState(() =>
    external(initial.length ? initial.map((o) => o.id) : ['gpt-6-luna', 'gpt-6.1-terra']),
  )
  const [offline, choose] = useState(!initial.length)
  const [report, result] = useState<Report | null>(null)
  const [persist, save] = useState(false),
    [busy, wait] = useState(false),
    [error, message] = useState(''),
    [history, list] = useState(false),
    [saved, setSaved] = useState(receipts)
  const [files, resetFile] = useState(0)
  const file = useRef<HTMLInputElement>(null)
  const config = offline ? local : remote
  const current = config.models.map((id) => offers.find((o) => o.id === id))
  const statuses = [
    t('ارسال', 'Shipping'),
    t('بازگشت وجه', 'Refund'),
    t('فنی', 'Technical'),
    t('پرداخت', 'Billing'),
  ]
  const update = (patch: Partial<Config>) => {
    message('')
    ;(offline ? setLocal : setRemote)({ ...config, ...patch })
  }
  const patch = (index: number, change: Partial<Case>) =>
    update({ cases: config.cases.map((c, i) => (i === index ? { ...c, ...change } : c)) })
  const remember = (next: Receipt[]) => {
    setSaved(next)
    try {
      localStorage.setItem(historyKey, JSON.stringify(next))
    } catch {
      message(t('مرورگر شناسهٔ گزارش را ذخیره نکرد.', 'Browser could not keep the report reference.'))
    }
  }
  const setConfig = (c: Config) => {
    save(false)
    choose(c.mode === 'local')
    ;(c.mode === 'local' ? setLocal : setRemote)(c)
    result(null)
    message('')
  }
  const load = async (f: File) => {
    try {
      if (f.size > 262144) throw Error()
      setConfig(parseFile(await f.text(), config, offers))
    } catch {
      message(
        t(
          'فایل JSON معتبر با ۱ تا ۲۴ نمونه و حداکثر ۲۵۶ کیلوبایت انتخاب کنید.',
          'Choose valid JSON with 1–24 cases, up to 256 KB.',
        ),
      )
    }
    resetFile((n) => n + 1)
  }
  const showReport = (r: Report) => {
    result(r)
    list(false)
    window.scrollTo(0, 0)
  }
  const run = async () => {
    wait(true)
    message('')
    try {
      const { report, ticket } = await post<{ report: Report; ticket: string | null }>('run', {
        config,
        save: persist,
      })
      if (ticket) remember([{ ticket, created: report.created, mode: config.mode }, ...saved])
      showReport(report)
    } catch (e) {
      const code = (e as Error).message
      message(
        code === '422'
          ? t(
              'ورودی‌ها باید یکتا و متفاوت از داده‌های آموزش باشند. پاسخ مورد انتظار و قالب داده‌ها را بررسی کنید.',
              'Use distinct inputs outside the training set. Check the expected values, response fields and validator.',
            )
          : code === '413'
            ? t('حجم آزمون از ۲۵۶ کیلوبایت بیشتر است.', 'Suite exceeds 256 KB.')
            : code === '429'
              ? t('یک دقیقه صبر کنید و دوباره تلاش کنید.', 'Wait a minute and retry.')
              : pages
                ? t(
                    'ورودی‌ها و فضای ذخیره‌سازی مرورگر را بررسی کنید.',
                    'Check your inputs and available browser storage.',
                  )
                : t('ارتباط با آزمایشگاه برقرار نشد.', 'Could not reach the Arena service.'),
      )
    } finally {
      wait(false)
    }
  }
  async function stored(ticket: string, remove: boolean) {
    wait(true)
    message('')
    try {
      if (remove) {
        await post('delete', { ticket })
        remember(saved.filter((r) => r.ticket !== ticket))
      } else showReport(await post<Report>('open', { ticket }))
    } catch {
      message(t('گزارش در دسترس نیست.', 'Report unavailable.'))
    } finally {
      wait(false)
    }
  }
  const valid = config.cases.every(
    (c) =>
      c.input.trim() &&
      c.expected.trim() &&
      (offline ||
        config.models.every((id) => c.responses?.[id]?.output?.trim() || c.responses?.[id]?.error)),
  )
  const localLabel = t('آزمون محلی', 'Local test'),
    remoteLabel = t('پاسخ‌های مدل‌ها', 'Provider responses')
  const modes = [localLabel, remoteLabel]
  const names = ['Word NB', 'Char 3-gram']
  const feedback = error && (
    <p role="alert" className="arenaError">
      <TriangleAlert />
      {error}
    </p>
  )
  return (
    <main className="arena wrap">
      <div className="arenaHead spread">
        <div>
          <h1>
            <FlaskConical />
            {t('آزمایشگاه مدل‌ها', 'Model Arena')}
          </h1>
          <p>
            {t(
              'مدل‌ها را با ورودی یکسان و معیار مشخص بسنجید.',
              'Compare model responses against the same cases and criteria.',
            )}
          </p>
        </div>
        <button
          className="line"
          onClick={() => {
            message('')
            list(true)
          }}
        >
          <History />
          {t('گزارش‌ها', 'Reports')} ({num(saved.length)})
        </button>
      </div>
      {connected === false && (
        <p className="arenaError">
          {t(
            'سرویس آزمایشگاه وصل نیست. نسخهٔ کامل را با دستور زیر اجرا کنید.',
            'Arena service offline. Start the full app with',
          )}{' '}
          <code dir="ltr">npm run serve</code>
        </p>
      )}
      {report ? (
        <>
          <EvaluationReport
            fa={fa}
            report={report}
            edit={() => {
              setConfig(report.config)
              window.scrollTo(0, 0)
            }}
          />
          {feedback}
        </>
      ) : (
        <>
          <div className="arenaTabs">
            {modes.map((label, i) => (
              <button
                key={i}
                aria-pressed={offline === (i === 0)}
                onClick={() => {
                  choose(!i)
                  message('')
                  save(false)
                }}
              >
                {label}
              </button>
            ))}
            <a className="matchLink" href="#matching">
              {t('تطبیق کالا', 'Product matching')}
            </a>
          </div>
          <div className="bench">
            <section className="setup">
              <h2>{t('مدل‌های آزمون', 'Test models')}</h2>
              {offline ? (
                <>
                  {names.map((name, i) => (
                    <div className="localModel" key={name}>
                      <span className={'modelMark m' + i}>{i ? <ScanText /> : <WholeWord />}</span>
                      <div>
                        <bdi>{name}</bdi>
                        <small>
                          {i
                            ? t('شباهت سه‌حرفی', 'Character trigram similarity')
                            : t('بیز ساده بر پایه واژه‌ها', 'Word-level Naive Bayes')}
                        </small>
                      </div>
                      <Check />
                    </div>
                  ))}
                  <p>
                    {t(
                      'دو دسته‌بند کوچک، آموزش‌دیده با ۱۹ پیام فارسی و انگلیسی. اجرای محلی بدون تماس با API.',
                      'Two small classifiers trained on 19 Persian and English messages. Runs locally without an API call.',
                    )}
                  </p>
                </>
              ) : (
                <>
                  {current.map((o, i) => (
                    <div className="offerSelect" key={i}>
                      {o && <Logo o={o} />}
                      <label>
                        {t('مدل', 'Model')} {num(i + 1)}
                        <select
                          value={config.models[i]}
                          onChange={(e) => {
                            const id = e.target.value,
                              old = config.models[i]
                            update({
                              models: config.models.map((n, k) => (i === k ? id : n)),
                              cases: config.cases.map((c) => ({
                                ...c,
                                responses: Object.fromEntries(
                                  Object.entries(c.responses ?? {}).filter(([n]) => n !== old),
                                ),
                              })),
                            })
                          }}
                        >
                          {offers
                            .filter((x) => x.id === o?.id || !config.models.includes(x.id))
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.model} · {provider(x.provider)}
                              </option>
                            ))}
                        </select>
                      </label>
                    </div>
                  ))}
                  <button
                    className="link"
                    onClick={() => {
                      const ids =
                        current.length === 2
                          ? [...config.models, offers.find((o) => !config.models.includes(o.id))!.id]
                          : config.models.slice(0, 2)
                      update({
                        models: ids,
                        cases: config.cases.map((c) => ({
                          ...c,
                          responses: Object.fromEntries(
                            Object.entries(c.responses ?? {}).filter(([n]) => ids.includes(n)),
                          ),
                        })),
                      })
                    }}
                  >
                    {current.length === 2 ? (
                      <>
                        <Plus />
                        {t('مدل سوم', 'Add third model')}
                      </>
                    ) : (
                      <>
                        <Trash2 />
                        {t('حذف مدل سوم', 'Remove third model')}
                      </>
                    )}
                  </button>
                  <p>
                    {t(
                      'پاسخ‌های قبلی را وارد کنید. این صفحه درخواستی برای ارائه‌دهندگان نمی‌فرستد.',
                      'Paste or import existing responses. This page sends nothing to providers.',
                    )}
                  </p>
                </>
              )}
              <div className="criterion">
                <h3>{t('معیار ارزیابی', 'Scoring rule')}</h3>
                {offline ? (
                  <p>
                    {t(
                      'تطابق دقیق برچسب مورد انتظار با پاسخ مدل',
                      'Exact match between the expected and predicted support label.',
                    )}
                  </p>
                ) : (
                  <select
                    aria-label={t('معیار', 'Validator')}
                    value={config.validator}
                    onChange={(e) => update({ validator: e.target.value as Config['validator'] })}
                  >
                    <option value="exact">{t('تطابق دقیق متن', 'Exact text')}</option>
                    <option value="json">{t('فیلدهای الزامی JSON', 'Required JSON fields')}</option>
                    <option value="number">{t('برابری عددی', 'Numeric equality')}</option>
                  </select>
                )}
              </div>
              <label className="consent">
                <input type="checkbox" checked={persist} onChange={(e) => save(e.target.checked)} />
                {pages
                  ? t('ذخیرهٔ گزارش فقط در این مرورگر', 'Save report in this browser only')
                  : t('ذخیرهٔ گزارش کامل در پایگاه دادهٔ محلی', 'Save full report in the local database')}
              </label>
              {persist && (
                <small>
                  {t(
                    'ورودی‌ها و پاسخ‌ها تا حذف گزارش ذخیره می‌شوند.',
                    'Inputs and answers are stored until deletion.',
                  )}
                </small>
              )}
              {!valid && (
                <small className="missingFields">
                  {t(
                    'همهٔ ورودی‌ها، پاسخ‌های مورد انتظار و خروجی‌ها را کامل کنید.',
                    'Fill in all inputs, expected answers and outputs to score.',
                  )}
                </small>
              )}
              <button className="primary run" disabled={!valid || !connected || busy} onClick={run}>
                <Play />
                {busy
                  ? t('در حال اجرا…', 'Running…')
                  : offline
                    ? t('اجرای آزمون', 'Run test')
                    : t('ارزیابی پاسخ‌ها', 'Score responses')}
              </button>
              <small className="privacy">
                <ShieldCheck />
                {pages
                  ? t('اجرا فقط در مرورگر شما، بدون ارسال داده', 'Runs in your browser. No uploads.')
                  : offline
                    ? t('بدون هزینهٔ API', 'No API charge')
                    : t('فقط ارزیابی محلی', 'Local scoring only')}
              </small>
              {feedback}
            </section>
            <section className="suite">
              <div className="spread">
                <h2>
                  {offline
                    ? t('پیام‌های پشتیبانی', 'Support messages')
                    : t('مجموعهٔ آزمون', 'Test cases')}{' '}
                  <small>
                    {num(config.cases.length)}/{num(24)}
                  </small>
                </h2>
                <div className="fileActions">
                  <button className="line" onClick={() => file.current?.click()}>
                    <FileUp />
                    {t('ورود JSON', 'Import JSON')}
                  </button>
                  <input
                    key={files}
                    hidden
                    type="file"
                    accept=".json,application/json"
                    ref={file}
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void load(f)
                    }}
                  />
                  <button
                    className="square"
                    title={t('دریافت فایل آزمون', 'Download suite')}
                    aria-label={t('دریافت فایل آزمون', 'Download suite')}
                    onClick={() => download(config, 'suite')}
                  >
                    <Download />
                  </button>
                  {offline && (
                    <button
                      className="square"
                      title={t('بازنشانی نمونه‌ها', 'Reset examples')}
                      aria-label={t('بازنشانی نمونه‌ها', 'Reset examples')}
                      onClick={() => setConfig(demo(fa))}
                    >
                      <RotateCcw />
                    </button>
                  )}
                </div>
              </div>
              {!offline && (
                <label className="prompt">
                  {t('دستور مشترک مدل‌ها', 'Shared prompt')}
                  <textarea
                    value={config.prompt}
                    dir="auto"
                    maxLength={2000}
                    onChange={(e) => update({ prompt: e.target.value })}
                    placeholder={t(
                      'برای گزارش یا اجرای مجاز با ابزار خط فرمان',
                      'For the report or an authorized CLI run',
                    )}
                  />
                </label>
              )}
              {offline ? (
                <p>
                  {t(
                    'نمونه‌ها را ویرایش کنید یا پیام‌های خودتان را اضافه کنید. برچسب‌ها فقط برای ارزیابی‌اند.',
                    'Edit the examples or add your own messages. Expected labels are used only for scoring.',
                  )}
                </p>
              ) : (
                <p>
                  {config.validator === 'json'
                    ? t(
                        'یک شیء JSON مورد انتظار وارد کنید. کلیدها و مقدارهای آن باید در پاسخ باشند.',
                        'Enter an expected JSON object. Its keys and values must appear in the response.',
                      )
                    : t(
                        'ورودی، پاسخ مورد انتظار و خروجی هر مدل را ثبت کنید.',
                        'Enter the input, expected answer and each model’s actual output.',
                      )}
                </p>
              )}
              <div className="caseHead">
                <span>#</span>
                <span>{t('ورودی', 'Input')}</span>
                <span>{t('پاسخ مورد انتظار', 'Expected answer')}</span>
              </div>
              {config.cases.map((c, i) => (
                <div className="testCase" key={i}>
                  <div className="caseRow">
                    <span>{num(i + 1)}</span>
                    <input
                      aria-label={t('ورودی ', 'Input ') + num(i + 1)}
                      dir="auto"
                      maxLength={2000}
                      value={c.input}
                      onChange={(e) => patch(i, { input: e.target.value })}
                    />
                    {offline ? (
                      <select
                        value={c.expected}
                        aria-label={t('برچسب ', 'Label ') + num(i + 1)}
                        onChange={(e) => patch(i, { expected: e.target.value })}
                      >
                        {labels.map((v, k) => (
                          <option value={v} key={v}>
                            {statuses[k]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        aria-label={t('پاسخ مورد انتظار ', 'Expected ') + num(i + 1)}
                        value={c.expected}
                        dir="auto"
                        maxLength={2000}
                        onChange={(e) => patch(i, { expected: e.target.value })}
                      />
                    )}
                    <button
                      className="square"
                      disabled={config.cases.length === 1}
                      aria-label={t('حذف نمونه ', 'Remove case ') + num(i + 1)}
                      onClick={() => update({ cases: config.cases.filter((_, k) => k !== i) })}
                    >
                      <Trash2 />
                    </button>
                  </div>
                  {!offline && (
                    <div className="responses">
                      {config.models.map((id, k) => {
                        const o = current[k],
                          r = c.responses?.[id]
                        const edit = (change: Partial<Reply>) =>
                          patch(i, {
                            responses: { ...c.responses, [id]: { output: '', ...r, ...change } },
                          })
                        return (
                          <div key={id}>
                            <label>
                              <bdi>
                                {o?.model} · {o?.provider}
                              </bdi>
                              <textarea
                                dir="auto"
                                maxLength={8192}
                                value={r?.output ?? ''}
                                placeholder={t('پاسخ مدل', 'Model output')}
                                onChange={(e) => edit({ output: e.target.value, error: undefined })}
                              />
                            </label>
                            {r?.error && <small>{r.error}</small>}
                            <details>
                              <summary>
                                {t('توکن و زمان (اختیاری)', 'Usage and latency (optional)')}
                                <ChevronDown />
                              </summary>
                              {(['inputTokens', 'outputTokens', 'latencyMs'] as const).map(
                                (field, j) => (
                                  <label key={field}>
                                    {
                                      [
                                        t('توکن ورودی', 'Input tokens'),
                                        t('توکن خروجی', 'Output tokens'),
                                        t('زمان (ms)', 'Latency (ms)'),
                                      ][j]
                                    }
                                    <input
                                      type="number"
                                      step={j === 2 ? 'any' : 1}
                                      min="0"
                                      value={r?.[field] ?? ''}
                                      onChange={(e) =>
                                        edit({
                                          [field]:
                                            e.target.value === '' ? undefined : e.target.valueAsNumber,
                                        })
                                      }
                                    />
                                  </label>
                                ),
                              )}
                            </details>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              ))}
              <button
                className="link addCase"
                disabled={config.cases.length >= 24}
                onClick={() =>
                  update({ cases: [...config.cases, offline ? blank() : { input: '', expected: '' }] })
                }
              >
                <Plus />
                {t('افزودن نمونه', 'Add case')}
              </button>
              {!offline && !pages && (
                <details className="schema">
                  <summary>{t('اجرای مجاز با OpenAI', 'Run with OpenAI from the server')}</summary>
                  <p>
                    {t(
                      'برای اجرای جداگانه، GPT-6 Luna و GPT-6.1 Terra را مستقیم از OpenAI انتخاب کنید. دستور، حداکثر شش ورودی و پاسخ مورد انتظار را بدون خروجی مدل وارد کنید. فایل آزمون را دانلود کنید. پیش‌نمایش زیر چیزی ارسال نمی‌کند. راهنمای تأیید هزینه در README است.',
                      'Select direct GPT-6 Luna and GPT-6.1 Terra. Enter the shared prompt and up to six inputs with expected answers. Leave model outputs blank and download the suite. This dry run sends nothing. See the README for authorization steps.',
                    )}
                  </p>
                  <pre dir="ltr">python -m backend.live modellens-suite.json --max-usd 0.05</pre>
                </details>
              )}
              <details className="schema">
                <summary>{t('قالب فایل آزمون', 'Suite file format')}</summary>
                <p>
                  {t(
                    'فایل آزمون را دانلود کنید تا قالب کامل را ببینید. آرایهٔ JSON از نمونه‌ها نیز پذیرفته می‌شود.',
                    'Download the suite for the full format. A JSON array of cases is also accepted.',
                  )}
                </p>
                <pre dir="ltr">
                  {JSON.stringify(
                    offline
                      ? [{ input: 'Where is my delivery?', expected: 'shipping' }]
                      : [
                          {
                            input: '…',
                            expected: '…',
                            responses: Object.fromEntries(
                              config.models.map((id) => [id, { output: '…' }]),
                            ),
                          },
                        ],
                    null,
                    2,
                  )}
                </pre>
                {offline && <code dir="ltr">{labels.join(' / ')}</code>}
              </details>
            </section>
          </div>
        </>
      )}
      {history && (
        <Modal t={t} close={() => list(false)} title={t('گزارش‌های ذخیره‌شده', 'Saved reports')}>
          <p>
            {t(
              'فقط گزارش‌های ذخیره‌شده با این مرورگر نمایش داده می‌شوند.',
              'Only reports saved through this browser appear here.',
            )}
          </p>
          {!saved.length && <p>{t('هنوز گزارشی ذخیره نکرده‌اید.', 'No saved reports yet.')}</p>}
          {saved.map((r) => (
            <div key={r.ticket} className="spread receipt">
              <button disabled={busy} onClick={() => stored(r.ticket, false)}>
                {date(r.created)} · {r.mode === 'local' ? localLabel : remoteLabel}
              </button>
              <button
                className="square"
                aria-label={t('حذف گزارش', 'Delete report')}
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(t('گزارش از پایگاه داده حذف شود؟', 'Delete this report from the database?'))
                  )
                    void stored(r.ticket, true)
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          {feedback}
        </Modal>
      )}
    </main>
  )
}
