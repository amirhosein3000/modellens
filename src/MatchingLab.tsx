import { RoutingLab, type RoutingProps } from './RoutingLab'
import { useState } from 'react'
import { Download, ScanSearch } from 'lucide-react'
import corpus from '../backend/matching_cases.json'
import extra from '../backend/challenge_cases.json'
import prompts from '../backend/prompt_candidates.json'
import { decide, overlap, score, suite, type Fixture, type Label } from './matching'
import { download } from './arenaData'
import { format } from './format'
const reviewed = corpus.filter((x) => x.split === 'test') as Fixture[]
const challenge = extra as Fixture[]
export function Matching({ fa, offers, m, initial }: RoutingProps) {
  const { t, num } = format(fa, { unit: 'USD' })
  const [independent, switchSet] = useState(false),
    [threshold, adjust] = useState(55)
  const rows = independent ? challenge : reviewed
  const [index, select] = useState(1)
  const [edit, change] = useState<{ left: string; right: string } | null>(null)
  const current = rows[index] ?? rows[0],
    pair = edit ?? current
  const [version, choose] = useState(1),
    [batch, selectBatch] = useState(0)
  const candidate = prompts.candidates[version]
  const label = (v: Label) =>
    ({
      match: t('یکسان', 'Match'),
      review: t('نیاز به بررسی', 'Review'),
      different: t('متفاوت', 'Different'),
    })[v]
  const base = score(rows, (x) => overlap(x, threshold)),
    rules = score(rows, (x) => decide(x).label)
  const verdict = decide(pair)
  const fields = {
    model: t('مدل', 'Model'),
    storage: t('حافظه', 'Storage'),
    ram: t('رم', 'RAM'),
    network: t('شبکه', 'Network'),
  }
  const pick = (i: number) => {
    select(i)
    change(null)
  }
  return (
    <main className="arena wrap matching">
      <div className="spread labHead">
        <h1>
          <ScanSearch />
          {t('آیا این دو کالا یکی‌اند؟', 'Are these the same phone?')}
        </h1>
        <a href="#evidence" className="experimentLink">
          {t('نتایج مدل محلی Qwen', 'Local Qwen results')}
        </a>
        <a href="#evolution" className="evoLink">
          {t('تکامل پرامپت با DSPy', 'DSPy Prompt Evolution')}
        </a>
        <a href="#arena" className="line">
          {t('آزمایشگاه مدل‌ها', 'Model Arena')}
        </a>
      </div>
      <p>
        {t(
          'برای ادغام دو آگهی باید مدل، حافظه و رم مشخص و یکسان باشند. رنگ و وضعیت کارکرد را نادیده می‌گیریم. این آزمایش محلی است.',
          'Merge listings only when model, storage and RAM are explicit and equal. Color and condition are ignored. Runs in your browser.',
        )}
      </p>
      <div className="matchGrid">
        <section className="labPanel">
          <div className="spread">
            <h2>{t('دو عنوان فروشگاه', 'Store listings')}</h2>
            <select
              aria-label={t('نمونه', 'Example')}
              value={index}
              onChange={(e) => pick(+e.target.value)}
            >
              {rows.map((r, i) => (
                <option value={i} key={r.id}>
                  {r.id} · {label(r.expected)}
                </option>
              ))}
            </select>
          </div>
          {(['left', 'right'] as const).map((side, i) => (
            <label key={side}>
              {t('فروشگاه', 'Store')} {num(i + 1)}
              <textarea
                dir="auto"
                rows={2}
                value={pair[side]}
                maxLength={240}
                onChange={(e) => change({ ...pair, [side]: e.target.value })}
              />
            </label>
          ))}
          <div className="signalGrid">
            {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
              <div key={k} className={verdict.reason === k ? 'conflict' : ''}>
                <small>{fields[k]}</small>
                {[verdict.a, verdict.b].map((r, i) => (
                  <bdi key={i}>{r[k] ?? '—'}</bdi>
                ))}
              </div>
            ))}
          </div>
          <div className="decisions" aria-live="polite">
            <div>
              {t('شباهت واژه‌ها', 'Word overlap')}
              <strong>{label(overlap(pair, threshold))}</strong>
            </div>
            <div>
              {t('بررسی مشخصات', 'Variant rules')}
              <strong>{label(verdict.label)}</strong>
            </div>
          </div>
          {!edit ? (
            <p>
              {t('پاسخ مرجع', 'Reference')} · {fa ? current.reasonFa : current.reasonEn}
            </p>
          ) : (
            <button className="line" onClick={() => change(null)}>
              {t('بازگشت به نمونهٔ اصلی', 'Restore original pair')}
            </button>
          )}
        </section>
        <section className="labPanel">
          <div className="spread">
            <h2>{t('نتیجه روی دادهٔ ساختگی', 'Synthetic benchmark')}</h2>
            <select
              aria-label={t('مجموعهٔ ارزیابی', 'Evaluation set')}
              value={Number(independent)}
              onChange={(e) => {
                switchSet(!!+e.target.value)
                pick(0)
                selectBatch(0)
              }}
            >
              <option value="0">
                {t('بازبینی‌شده', 'Reviewed')} · {num(reviewed.length)}
              </option>
              <option value="1">
                {t('چالش تازه', 'Fresh challenge')} · {num(challenge.length)}
              </option>
            </select>
          </div>
          <p>
            {independent
              ? t(
                  'جفت‌های تازه را جدا از قواعد نوشتیم. خطاها را با انتخاب هر نمونه ببینید.',
                  'These pairs were written separately from the rules. Select any example to inspect errors.',
                )
              : t(
                  'این نمونه‌ها هنگام توسعه بازبینی شده‌اند. برای بررسی تعمیم‌پذیری، چالش تازه را امتحان کنید.',
                  'Reviewed during development. Try the fresh challenge to check generalization.',
                )}
          </p>
          <label>
            {t('آستانهٔ یکسان بودن واژه‌ها', 'Word overlap for a match')} · {num(threshold)}%
            <input
              type="range"
              min="30"
              max="100"
              step="5"
              value={threshold}
              onChange={(e) => adjust(+e.target.value)}
            />
          </label>
          <div className="scoreTable">
            <div>
              <span></span>
              <span>{t('واژه‌ها', 'Overlap')}</span>
              <span>{t('مشخصات', 'Rules')}</span>
            </div>
            {[
              ['correct', t('پاسخ درست', 'Correct')],
              ['falseMerges', t('ادغام اشتباه', 'False merges')],
              ['reviews', t('ارجاع به کارشناس', 'For review')],
            ].map(([k, title]) => (
              <div key={k}>
                <span>{title}</span>
                {[base, rules].map((s, i) => (
                  <b key={i}>{num(s[k as 'correct' | 'falseMerges' | 'reviews'])}</b>
                ))}
              </div>
            ))}
          </div>
          <p>
            {t(
              'هر خانه یک نمونه است. ضربدر یعنی خطای قواعد.',
              'Each cell is a case. A cross marks a rules error.',
            )}
          </p>
          <div className="matrix">
            {rules.results.map((r, i) => (
              <button
                key={r.id}
                aria-pressed={i === index && !edit}
                className={r.label !== r.expected ? 'miss' : ''}
                onClick={() => pick(i)}
                aria-label={
                  (r.label === r.expected ? '✓ ' : '× ') +
                  num(i + 1) +
                  ' · ' +
                  r.id +
                  ' · ' +
                  label(r.label) +
                  ' / ' +
                  label(r.expected)
                }
              >
                {r.label === r.expected ? '✓' : '×'} {num(i + 1)}
              </button>
            ))}
          </div>
          <p>
            {t(
              'ویرایش عنوان تنها پیش‌نمایش را تغییر می‌دهد. ادغام اشتباه یعنی یکسان اعلام کردن یک جفت متفاوت یا نامطمئن.',
              'Editing affects only the preview. False merges include both different and uncertain pairs predicted as matches.',
            )}
          </p>
        </section>
      </div>
      <RoutingLab key={m.unit} rows={rows} fa={fa} offers={offers} m={m} initial={initial} />
      <section className="labPanel promptLab">
        <h2>
          {t('آزمایش پرامپت', 'Prompt experiment')} · <bdi>DSPy {prompts.dspyVersion}</bdi>
        </h2>
        <p>
          {t(
            'این دو پرامپت با مدل محلی Qwen روی مجموعه‌ای جداگانه سنجیده شده‌اند. برای آزمایش خودتان همان بسته را برای هر دو نسخه بگیرید.',
            'These prompts were evaluated with local Qwen on separate cases. Export the same batch for both prompts to run your own comparison.',
          )}
        </p>
        <div className="spread">
          <select
            aria-label={t('پرامپت', 'Prompt')}
            value={version}
            onChange={(e) => choose(+e.target.value)}
          >
            <option value="0">{t('بدون مثال', 'Zero-shot')}</option>
            <option value="1">{t('سه مثال', 'Three-shot')}</option>
          </select>
          <select
            aria-label={t('بسته', 'Batch')}
            value={batch}
            onChange={(e) => selectBatch(+e.target.value)}
          >
            {Array.from({ length: Math.ceil(rows.length / 6) }, (_, i) => (
              <option key={i} value={i}>
                {num(i * 6 + 1)} – {num(i * 6 + 6)}
              </option>
            ))}
          </select>
          <button
            className="primary"
            onClick={() =>
              download(
                suite(rows, candidate.prompt, batch),
                rows[0].split + '-' + candidate.id + '-' + (batch + 1),
              )
            }
          >
            <Download />
            {t('دریافت ۶ ورودی', 'Export 6 cases')}
          </button>
        </div>
        <pre dir="ltr">{candidate.prompt}</pre>
      </section>
    </main>
  )
}
