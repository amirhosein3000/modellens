import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X, ExternalLink } from 'lucide-react'
import openai from '@lobehub/icons-static-svg/icons/openai.svg'
import google from '@lobehub/icons-static-svg/icons/gemini-color.svg'
import anthropic from '@lobehub/icons-static-svg/icons/claude-color.svg'
import deepseek from '@lobehub/icons-static-svg/icons/deepseek-color.svg'
import type { Offer, Currency } from './types'
import { digits, type Load, type Money } from './engine'
import type { T } from './format'
export function Logo({ o }: { o: Offer }) {
  return (
    <img
      alt=""
      className={'logo ' + o.family}
      src={{ openai, google, anthropic, deepseek, meta: '' }[o.family]}
    />
  )
}
export function Modal({
  title,
  children,
  close,
  t,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  t: T
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current!
    const previous = document.activeElement
    d.showModal()
    return () => {
      d.close()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modalName"
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inside">
        <div className="spread">
          <h2 id="modalName">{title}</h2>
          <button className="square" onClick={close} aria-label={t('بستن', 'Close')}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Source({ url, label }: { url: string; label: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {label}
      <ExternalLink size={15} />
    </a>
  )
}
export function CurrencyForm({ t, m, save }: { t: T; m: Money; save: (v: Money) => void }) {
  const [unit, set] = useState(m.unit),
    [rate, change] = useState(m.rate ?? '')
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        save({ unit, ...(rate ? { rate, at: m.rate === rate ? m.at : new Date().toISOString() } : {}) })
      }}
    >
      <label>
        {t('واحد نمایش', 'Display currency')}
        <select value={unit} onChange={(e) => set(e.target.value as Currency)}>
          <option value="USD">USD</option>
          <option value="IRT">{t('تومان', 'Toman')} (IRT)</option>
          <option value="IRR">{t('ریال', 'Rial')} (IRR)</option>
        </select>
      </label>
      {
        <>
          <label>
            {t('تومان برای هر دلار (اختیاری)', 'Toman per USD (optional)')}
            <input
              inputMode="decimal"
              dir="ltr"
              value={rate}
              onChange={(e) => change(digits(e.target.value))}
              placeholder={t('نرخ دلخواه', 'Your rate')}
              pattern="[1-9][0-9]{0,8}([.][0-9]{1,4})?"
            />
          </label>
          <p>
            {t(
              'برای تبدیل بین دلار و قیمت‌های داخلی نرخ وارد کنید. قیمت‌های مستقیم هوشوانا و ایران‌نت بدون نرخ هم در دسترس‌اند. هر تومان ۱۰ ریال است.',
              'Enter a rate to convert between dollars and local prices. Hooshvana and IranNet publish local quotes. One toman equals 10 rials.',
            )}
          </p>
        </>
      }
      <button className="primary">{t('اعمال', 'Apply')}</button>
    </form>
  )
}
export function Workload({ t, w, update }: { t: T; w: Load; update: (s: Load) => void }) {
  const [draft, set] = useState({
    requests: String(w.requests),
    input: String(w.input),
    output: String(w.output),
  })
  const labels = {
    requests: t('درخواست ماهانه', 'Requests / month'),
    input: t('توکن ورودی هر درخواست', 'Input tokens / request'),
    output: t('توکن خروجی هر درخواست', 'Output tokens / request'),
  }
  const limits = { requests: 1e8, input: 100000, output: 4000 }
  const valid = (key: keyof Load) =>
    /^\d+$/.test(draft[key]) && +draft[key] > 0 && +draft[key] <= limits[key]
  const keys = Object.keys(labels) as (keyof Load)[]
  return (
    <div className="inputs">
      {keys.map((k) => (
        <label key={k}>
          {labels[k]}
          <input
            dir="ltr"
            inputMode="numeric"
            value={draft[k]}
            aria-invalid={!valid(k)}
            onChange={(e) => {
              const d = { ...draft, [k]: digits(e.target.value) }
              set(d)
              if (keys.every((j) => /^\d+$/.test(d[j]) && +d[j] >= 1 && +d[j] <= limits[j]))
                update({ requests: +d.requests, input: +d.input, output: +d.output })
            }}
          />
          {!valid(k) && (
            <em role="alert">
              {t('از ۱ تا ', '1 to ')}
              {limits[k]} · {t('محاسبه با مقادیر قبلی', 'Using last valid values')}
            </em>
          )}
        </label>
      ))}
    </div>
  )
}
