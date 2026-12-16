import { useState } from 'react'
import { ArrowLeft, ArrowRight, Download, FlaskConical } from 'lucide-react'
import evidence from '../backend/local_evidence.json'
import holdout from '../backend/holdout.json'
import { decide } from './matching'
import { format } from './format'
import { download } from './arenaData'
import './experiment.css'

const predictions = evidence.runs.map((r) => r.test)
const conditions = [...predictions, holdout.map((row) => ({ id: row.id, output: decide(row).label }))]
const examples = holdout.map((row) => ({
  ...row,
  answers: conditions.map((set) => set.find((r) => r.id === row.id)!.output),
}))
const stats = conditions.map((set, i) => ({
  correct: examples.filter((x) => x.answers[i] === x.expected).length,
  merges: examples.filter((x) => x.answers[i] === 'match' && x.expected !== 'match').length,
  reviews: set.filter((x) => x.output === 'review').length,
  tokens: predictions[i]?.reduce((sum, r) => sum + r.inputTokens + r.outputTokens, 0),
}))
export function Experiment({ fa }: { fa: boolean }) {
  const { t, num } = format(fa, { unit: 'USD' })
  const [index, pick] = useState(3)
  const current = examples[index]
  const names = [t('بدون مثال', 'Zero-shot'), t('سه مثال', 'Three-shot'), t('قواعد', 'Rules')]
  const label = (x: string) =>
    x === 'match'
      ? t('یکسان', 'Match')
      : x === 'review'
        ? t('بررسی', 'Review')
        : t('متفاوت', 'Different')
  const options = [
    t('پاسخ درست', 'Correct'),
    t('ادغام اشتباه', 'False merges'),
    t('نیاز به بررسی', 'For review'),
    t('کل توکن‌ها', 'Total tokens'),
  ]
  return (
    <main className="arena wrap experiment">
      <div className="spread labHead">
        <h1>
          <FlaskConical />
          {t('آیا مثال بیشتر کمک کرد؟', 'Did more examples help?')}
        </h1>
        <button
          className="line"
          onClick={() => download({ ...evidence, holdout, ruleOutputs: conditions[2] }, 'qwen-evidence')}
        >
          <Download />
          {t('دریافت شواهد', 'Download evidence')}
        </button>
      </div>
      <p>
        {t(
          'اجرای ثبت‌شدهٔ یک مدل محلی روی ۱۸ جفت عنوان ساختگی. هر دو پرامپت دقیقاً همان ورودی‌ها را دیده‌اند.',
          'Recorded local inference on 18 synthetic phone listing pairs. Both prompts saw the same held-out inputs.',
        )}
      </p>
      <div className="experimentGrid">
        <section className="labPanel">
          <h2 dir="ltr">
            {evidence.model} · {evidence.quantization}
          </h2>
          <div className="scoreTable">
            <div>
              <span></span>
              {names.map((name) => (
                <span key={name}>{name}</span>
              ))}
            </div>
            {options.map((name, k) => (
              <div key={name}>
                <span>{name}</span>
                {stats.map((s, i) => {
                  const v = [s.correct, s.merges, s.reviews, s.tokens][k]
                  return (
                    <bdi key={i}>
                      {v === undefined ? '—' : num(v)}
                      {k === 0 ? '/' + num(holdout.length) : ''}
                    </bdi>
                  )
                })}
              </div>
            ))}
          </div>
          <p>
            {t(
              'هر دو پرامپت در مرحلهٔ انتخاب، ۳ پاسخ درست از ۹ نمونه داشتند. پیش از آزمون نهایی، پرامپت بدون مثال را به‌دلیل مصرف کمتر توکن انتخاب کردیم.',
              'Both prompts scored 3/9 on the selection set. Lower token usage broke the tie in favor of zero-shot before testing on these 18 pairs.',
            )}
          </p>
          <div className="takeaway">
            {t(
              'مدل با سه مثال ۱۱ جفت را به اشتباه یکسان دانست. قواعد هیچ ادغام اشتباهی نداشتند، اما ۱۳ جفت را برای بررسی کنار گذاشتند.',
              'With three examples, the model made 11 false merges. Rules avoided false merges here by sending 13 pairs to review.',
            )}
          </div>
          <p>
            {t(
              'ادغام اشتباه یعنی یکسان اعلام کردن یک جفت متفاوت یا نامطمئن. بررسی فقط زمانی درست است که پاسخ مرجع هم بررسی باشد.',
              'A false merge labels a different or uncertain pair as a match. Review counts as correct only when the reference is review.',
            )}
          </p>
        </section>
        <section className="labPanel caseEvidence">
          <div className="spread">
            <h2>{t('بررسی یک جفت', 'Inspect a pair')}</h2>
            <bdi>{current.id}</bdi>
          </div>
          <div className="matrix">
            {examples.map((x, i) => (
              <button key={x.id} aria-pressed={i === index} onClick={() => pick(i)}>
                {num(i + 1)}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <div className="titlePair">
              <div dir="auto">{current.left}</div>
              <div dir="auto">{current.right}</div>
            </div>
            <p>
              <b>
                {t('مرجع', 'Reference')} · {label(current.expected)}
              </b>{' '}
              — {fa ? current.reasonFa : current.reasonEn}
            </p>
            {current.answers.map((answer, i) => (
              <div className="evidenceLine" key={i}>
                <span>{names[i]}</span>
                <b className={answer === current.expected ? 'rightAnswer' : 'wrongAnswer'}>
                  {answer === current.expected ? '✓' : '×'} {label(answer)}
                </b>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="spread experimentLinks">
        <a className="primary" href="#matching">
          {t('آزمون تطبیق کالا', 'Try product matching')}
          {fa ? <ArrowLeft /> : <ArrowRight />}
        </a>
        <a href="#evolution" className="evoLink">
          {t('تکامل پرامپت با DSPy', 'DSPy Prompt Evolution')}
        </a>
        <a href="#arena">
          {t('ورودی‌های خودتان را در آزمایشگاه بسنجید', 'Evaluate your own cases in Arena')}
        </a>
      </div>
      <details className="labPanel">
        <summary>{t('روش آزمایش و متن پرامپت‌ها', 'Method and exact prompts')}</summary>
        <p>
          {t(
            'این آزمایش با CPU و دمای صفر انجام شد. خروجی به سه برچسب محدود بود. سه نمونهٔ آموزشی از مجموعهٔ انتخاب و آزمون جدا بودند. توکن‌ها شامل ورودی و خروجی‌اند. این داده‌ها عملکرد تجاری یا دقت در بازار واقعی را نشان نمی‌دهند.',
            'CPU inference at temperature zero with decoding constrained to three labels. The three demonstrations were separate from selection and test cases. Tokens include input and output. This small experiment cannot establish commercial model quality or real marketplace accuracy.',
          )}
        </p>
        <p dir="ltr">
          {evidence.runtime} · DSPy {evidence.dspyVersion} · {evidence.date.slice(0, 10)} UTC
        </p>
        {evidence.runs.map((r, i) => (
          <div key={r.id}>
            <h3>{names[i]}</h3>
            <pre dir="ltr">{r.prompt}</pre>
          </div>
        ))}
      </details>
    </main>
  )
}
