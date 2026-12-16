import {Playground} from './Playground'
import { useState, useEffect, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  ArrowDownUp,
  Globe2,
  ChevronDown,
  Bookmark,
  Plus,
  Check,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Image,
  CodeXml,
  MessagesSquare,
  FileText,
  Sparkles,
  Calculator,
  Scale,
  X,
  ChartNoAxesColumn,
  Info,
  ChevronLeft,
  ChevronRight,
  Search,
  Compass,
  FlaskConical,
} from 'lucide-react'
import { offers as seed, legacy } from './catalog'
import { Goals } from './goals'
import { Matching } from './MatchingLab'
import { parseWorkload, type WorkloadIntent } from './workload'
import { sellers } from './sellers'
import iran from '../backend/iran_offers.json'
import routes from '../backend/openrouter.json'
import './lab.css'
import { Evolution } from './EvolutionLab'
import { Experiment } from './Experiment'
import { Arena } from './Arena'
import { prices, cost, frontier, interpret, initial, matches, digits, type Money } from './engine'
import type { Offer, Feature } from './types'
import { format } from './format'
import { Logo, Modal, Workload, CurrencyForm, Source } from './ui'
import { Outcomes } from './Outcomes'
import type { Evidence } from './evidence.ts'
import { Wave } from './Wave'
import '@fontsource-variable/manrope'
import '@fontsource-variable/vazirmatn'
import './styles.css'
type Panel = 'compare' | 'sim' | 'filters' | 'money' | 'details' | 'why' | null
const toggle = <T,>(a: T[], v: T) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v])
const blank = { text: '', provider: '', features: [] as Feature[], archive: false, min: 0 }
const read = (key: string) => {
  try {
    return localStorage.getItem('ml-' + key)
  } catch {
    return null
  }
}
const write = (key: string, value: string) => {
  try {
    localStorage.setItem('ml-' + key, value)
  } catch {
    /* session state is still usable */
  }
}
function App() {
  const [offers, setOffers] = useState<Offer[]>([...seed, ...(routes as Offer[]), ...(iran as Offer[])])
  const [experiment, setExperiment] = useState(
    ['#playground', '#evolution', '#evidence'].includes(location.hash) ? location.hash : '',
  )
  const [matching, matchPage] = useState(location.hash === '#matching')
  const [goal, goals] = useState<WorkloadIntent>({})
  const [connected, setConnected] = useState<boolean | null>(
    import.meta.env.MODE === 'pages' ? true : null,
  )
  const [past, setPast] = useState<Offer[]>([])
  const [visited, visit] = useState(location.hash === '#arena')
  const [arena, setArena] = useState(location.hash === '#arena')
  const [arenaPicks, send] = useState<Offer[]>([])
  const [session, newSession] = useState(0)
  const providers = [...new Set(offers.map((o) => o.provider))]
  useEffect(() => {
    const change = () => {
      setExperiment(['#playground', '#evolution', '#evidence'].includes(location.hash) ? location.hash : '')
      matchPage(location.hash === '#matching')
      if (location.hash === '#arena') visit(true)
      setArena(location.hash === '#arena')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    if (import.meta.env.MODE !== 'pages')
      fetch('/api/catalog', { signal: AbortSignal.timeout(6000) })
        .then((r) => r.json())
        .then((data) => {
          if (!Array.isArray(data) || !data.length) throw Error()
          setOffers(data)
          setConnected(true)
        })
        .catch(() => setConnected(false))
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const explore = () => {
    setExperiment('')
    matchPage(false)
    if (['#arena', '#matching', '#playground', '#evidence', '#evolution'].includes(location.hash))
      history.pushState(null, '', location.pathname + location.search)
    setArena(false)
  }
  const launch = (models?: Offer[]) => {
    if (models) {
      send(models)
      newSession((value) => value + 1)
    }
    show(null)
    setExperiment('')
    matchPage(false)
    visit(true)
    setArena(true)
    location.hash = 'arena'
    window.scrollTo(0, 0)
  }
  const [fa, language] = useState(read('lang') !== 'en')
  const [m, money] = useState<Money>({ unit: 'USD' })
  const { t, num, cash, provider, features, date, context } = format(fa, m)
  const [panel, show] = useState<Panel>(null),
    [detail, inspect] = useState(offers[0]),
    [list, view] = useState(false)
  const [w, setLoad] = useState(initial),
    [budget, setBudget] = useState(''),
    [selected, select] = useState<string[]>([]),
    [saved, save] = useState((read('saved') ?? '').split('|').filter(Boolean))
  const [onlySaved, bookmarks] = useState(false),
    [filter, set] = useState(blank),
    [q, query] = useState(''),
    [sort, order] = useState('catalog'),
    [intent, submitted] = useState(false)
  const [returnToSim, back] = useState(false)
  const [data, setData] = useState<Evidence>({ n: '', counts: {}, minimum: '0' })
  const [baseline, base] = useState(offers[0].id)
  useEffect(() => {
    setPast([])
    if (panel !== 'details' || !connected || import.meta.env.MODE === 'pages') return
    const controller = new AbortController()
    fetch('/api/prices?offer=' + encodeURIComponent(detail.id), { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setPast(data)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [detail.id, panel, connected])
  useEffect(() => {
    const root = document.documentElement
    root.dir = fa ? 'rtl' : 'ltr'
    root.lang = fa ? 'fa' : 'en'
    document.title = 'ModelLens | ' + t('کاوش مدل‌های هوش مصنوعی', 'Explore AI models')
    write('lang', root.lang)
  }, [fa])
  useEffect(() => write('saved', saved.join('|')), [saved])
  const picks = selected.map((id) => offers.find((o) => o.id === id)!)
  const reset = () => {
    set(blank)
    goals({})
    order('catalog')
    submitted(false)
    query('')
    bookmarks(false)
    setBudget('')
  }
  const go = () =>
    requestAnimationFrame(() => document.getElementById('catalog')?.scrollIntoView({ block: 'start' }))
  const search = (s: string) => {
    const parsed = parseWorkload(s)
    goals(parsed)
    setData({ n: '', minimum: String(Math.round((parsed.minSuccess ?? 0) * 10000) / 100), counts: {} })
    const parsedSearch = interpret(s, offers)
    const { features, preset } = parsedSearch
    const requests = parsed.requests
    const text =
      (parsed.task || requests || parsed.budget || parsed.minSuccess || parsed.maxLatencyMs) &&
      !offers.some((o) => matches(o, parsedSearch.text))
        ? ''
        : parsedSearch.text
    query(s)
    submitted(!!s.trim())
    set({
      ...blank,
      features,
      text,
      archive: !!text && offers.some((o) => legacy(o) && matches(o, text)),
    })
    bookmarks(false)
    setBudget(parsed.budget ?? '')
    if (parsed.currency) money({ ...m, unit: parsed.currency })
    order(s.trim() ? 'cost' : 'catalog')
    setLoad({
      ...w,
      ...(parsed.task === 'matching' ? { input: 180, output: 8 } : preset),
      ...(requests ? { requests } : {}),
    })
    go()
  }
  const active =
    filter.features.length + Number(!!filter.provider) + Number(filter.min > 0) + Number(filter.archive)
  const filtered = offers.filter(
    (o) =>
      (!onlySaved || saved.includes(o.id)) &&
      (onlySaved || filter.archive || !legacy(o)) &&
      (!filter.provider || o.provider === filter.provider) &&
      matches(o, filter.text) &&
      filter.features.every((f) => o.features.includes(f)) &&
      (o.context ?? 0) >= filter.min,
  )
  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'catalog') return 0
    if (sort === 'context') return (b.context ?? 0) - (a.context ?? 0)
    const price = (o: Offer) => (sort === 'cost' ? cost(o, w, m)?.total : prices(o, m)?.[0])
    const x = price(a),
      y = price(b)
    return x && y ? x.cmp(y) : x ? -1 : y ? 1 : 0
  })
  const points = frontier(filtered, w, m)
  const within = points.filter((p) => !budget || p.total.lte(budget))
  const comparison = points.find((p) => p.o.id === baseline) ?? points[0]
  const labels = {
    compare: t('مقایسه مدل‌ها', 'Compare models'),
    sim: t('ماشین حساب هزینه', 'Cost simulator'),
    money: t('واحد پول', 'Currency'),
    filters: t('فیلترها', 'Filters'),
    why: t('روش مرتب‌سازی', 'How ranking works'),
    details: t('مشخصات مدل', 'Model details'),
  }
  const compare = t('مقایسه', 'Compare'),
    input = t('ورودی', 'Input'),
    output = t('خروجی', 'Output'),
    ctx = t('پنجره زمینه', 'Context window'),
    month = t('هزینه ماهانه', 'Monthly cost'),
    million = t('قیمت هر یک میلیون توکن', 'Price per million tokens')
  const close = () => {
    show(returnToSim ? 'sim' : null)
    back(false)
  }
  const open = (o: Offer) => {
    inspect(o)
    show('details')
  }
  const icon = (name: string, svg: ReactNode, onClick: () => void, pressed?: boolean, cls = '') => (
    <button
      type="button"
      className={'square ' + cls}
      title={name}
      aria-label={name}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {svg}
    </button>
  )
  const compareButton = (o: Offer) => {
    const picked = selected.includes(o.id)
    return (
      <button
        className="add"
        disabled={!picked && selected.length === 3}
        aria-pressed={picked}
        aria-label={(picked ? t('انتخاب شد', 'Selected') : compare) + ' ' + o.model + ' ' + o.provider}
        onClick={() => select(toggle(selected, o.id))}
      >
        {picked ? <Check /> : <Plus />}
        {picked ? t('انتخاب شد', 'Selected') : compare}
      </button>
    )
  }
  const name = (o: Offer) => (
    <span className="name">
      <Logo o={o} />
      <span>
        <bdi dir="ltr">{o.model}</bdi>
        <small>
          {provider(o.provider)}
          {legacy(o) && (
            <em> · {o.family === 'google' ? t('محدود', 'Restricted') : t('قدیمی', 'Deprecated')}</em>
          )}
        </small>
      </span>
    </span>
  )
  const identity = (o: Offer) =>
    o.identity === 'uncertain'
      ? t('نسخه و امکانات واسطه تأیید نشده‌اند', 'Reseller version and features unconfirmed')
      : o.identity === 'alias'
        ? t('شناسهٔ قابل تغییر', 'Moving alias')
        : t('نسخهٔ مشخص', 'Pinned version')
  const stale = (o: Offer) => Date.now() - Date.parse(o.collected) > 7 * 86400000
  const notice = (m.unit !== 'USD' || m.rate) && (
    <button className="notice" onClick={() => show('money')}>
      {m.rate
        ? t('نرخ شما، تومان برای هر دلار', 'Your rate, toman per USD') +
          ' ' +
          num(+m.rate) +
          ' · ' +
          date(m.at!)
        : t(
            'برای تبدیل قیمت‌های دلاری، نرخ را وارد کنید',
            'Enter a rate to convert USD-only offers',
          )}{' '}
      <SlidersHorizontal />
    </button>
  )
  const summary = (
    <div className="summary">
      <span>
        {num(w.requests)} {t('درخواست در ماه', 'requests/month')}
      </span>
      <span>
        {num(w.input)} {t('توکن ورودی', 'input tokens')}
      </span>
      <span>
        {num(w.output)} {t('توکن خروجی', 'output tokens')}
      </span>
      <button onClick={() => show('sim')}>{t('ویرایش مصرف', 'Edit usage')}</button>
    </div>
  )
  const assumptions = (
    <p>
      {t(
        'برآورد برای متن با تعرفهٔ عادی است. توکن‌های استدلال را در خروجی حساب کنید. هزینهٔ ابزار، مالیات، کش و تلاش مجدد لحاظ نشده است.',
        'Standard text estimate. Include reasoning in output tokens. Excludes tools, tax, caching and retries.',
      )}
    </p>
  )
  const description = t(
    'تعداد درخواست × (توکن ورودی × نرخ ورودی + توکن خروجی × نرخ خروجی) ÷ ۱٬۰۰۰٬۰۰۰',
    'Requests × (input tokens × input price + output tokens × output price) ÷ 1,000,000',
  )
  const fields = (o: Offer) => {
    const p = prices(o, m),
      c = cost(o, w, m)
    return [
      [input, cash(p?.[0])],
      [output, cash(p?.[1])],
      [ctx, o.context ? num(o.context) : '—'],
      [month, cash(c?.total)],
    ]
  }
  const scenarios = [
    [
      MessagesSquare,
      t('چت‌بات پشتیبانی', 'Support chatbot'),
      t('چت‌بات پشتیبانی با ۱۰۰۰۰ درخواست', 'Support chatbot with 10,000 requests'),
    ],
    [CodeXml, t('برنامه‌نویسی', 'Coding'), t('دستیار برنامه‌نویسی', 'Coding assistant')],
    [FileText, t('خلاصه‌سازی', 'Summarization'), t('خلاصه‌سازی اسناد', 'Summarize documents')],
    [
      Scale,
      t('تطبیق کالا', 'Product matching'),
      t(
        'تطبیق روزانه ۵۰۰۰ محصول فارسی با دقت ۹۵ درصد و بودجه ماهانه ۳ میلیون تومان',
        'Match 5,000 products daily with 95% accuracy and a monthly budget of 3 million toman',
      ),
    ],
    [Image, t('تحلیل تصویر', 'Image analysis'), t('تحلیل تصویر', 'Image analysis')],
  ] as const
  const filterControls = (
    <div className="stack">
      <label>
        {t('ارائه‌دهنده', 'Provider')}
        <select value={filter.provider} onChange={(e) => set({ ...filter, provider: e.target.value })}>
          <option value="">{t('همه ارائه‌دهندگان', 'All providers')}</option>
          {providers.map((p) => (
            <option key={p} value={p}>
              {provider(p)}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>{t('قابلیت‌های مستند', 'Documented capabilities')}</legend>
        {(Object.keys(features) as Feature[]).map((f) => (
          <label key={f}>
            <input
              type="checkbox"
              checked={filter.features.includes(f)}
              onChange={() => set({ ...filter, features: toggle(filter.features, f) })}
            />
            {features[f]}
          </label>
        ))}
      </fieldset>
      <label>
        {t('حداقل ظرفیت زمینه', 'Minimum context')}
        <select value={filter.min} onChange={(e) => set({ ...filter, min: +e.target.value })}>
          {[0, 128000, 200000, 1000000].map((n) => (
            <option key={n} value={n}>
              {n ? num(n) : t('بدون محدودیت', 'No minimum')}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={filter.archive}
          onChange={() => set({ ...filter, archive: !filter.archive })}
        />
        {t('نمایش مدل‌های قدیمی یا با دسترسی محدود', 'Include deprecated or restricted models')}
      </label>
      <div className="spread">
        <button onClick={reset}>{t('پاک کردن همه', 'Clear all')}</button>
        <button
          className="primary"
          onClick={() => {
            close()
            if (!returnToSim) go()
          }}
        >
          {returnToSim ? t('بازگشت به محاسبه', 'Back to simulator') : t('نمایش نتایج', 'Show results')} (
          {num(sorted.length)})
        </button>
      </div>
    </div>
  )
  const missing = t(
    'قیمت نامشخص است. واحد پول و نرخ تبدیل را بررسی کنید.',
    'No price. Check currency and exchange rate.',
  )
  const info = (o: Offer) => (
    <>
      {notice}
      <div className="spread detailTitle">
        {name(o)}
        {compareButton(o)}
      </div>
      <code dir="ltr">{o.apiId}</code>
      <p>
        {identity(o)} {o.features.length > 0 && '·'} {o.features.map((f) => features[f]).join(' / ')}
      </p>
      <h3>{million}</h3>
      <dl>
        {fields(o).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>
              <bdi>{v}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {!prices(o, m) && (
        <button className="line" onClick={() => show('money')}>
          {missing}
        </button>
      )}
      {sellers(o, offers, w, m).length > 1 && (
        <div className="sellers">
          <h3>{t('فروشنده‌های این نام تجاری', 'Offers under this model name')}</h3>
          <p>
            {t(
              'قیمت ماهانه با مصرف شما. نام یکسان تضمین‌کنندهٔ نسخه یا امکانات یکسان نیست.',
              'Monthly estimate for your usage. Similar names can represent different versions or features.',
            )}
          </p>
          {sellers(o, offers, w, m).map(({ offer, total }) => (
            <button key={offer.id} aria-pressed={o.id === offer.id} onClick={() => inspect(offer)}>
              <span>
                {provider(offer.provider)}
                <small>
                  <bdi>{offer.apiId}</bdi>
                </small>
              </span>
              <span>
                <bdi>{cash(total)}</bdi>
                <small dir="ltr">
                  {offer.currency} {offer.input} / {offer.output} · 1M
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
      {summary}
      {assumptions}
      <div className="provenance">
        <strong>
          {t('قیمت ثبت‌شده', 'Price snapshot')} · {date(o.collected)}
        </strong>
        <p dir="ltr">
          {o.currency} {o.input} / {o.output}
          {o.quotedToman && ' · IRT ' + o.quotedToman.join(' / ')}
        </p>
        {stale(o) && (
          <em>{t('بیش از هفت روز از ثبت قیمت گذشته است.', 'Snapshot is older than seven days.')}</em>
        )}
        {o.quotedToman && (
          <p>
            {t(
              'قیمت تومانی مستقیم و قیمت دلاری گرد شده، بدون مالیات.',
              'Direct toman quote and rounded USD reference, before tax.',
            )}
          </p>
        )}
        {legacy(o) && (
          <em>
            {o.family === 'google'
              ? t('فقط برای کاربران واجد شرایط قبلی', 'Only for eligible existing users')
              : t('مدل قدیمی است. تاریخ توقف سرویس را بررسی کنید.', 'Deprecated. Check shutdown dates.')}
          </em>
        )}
        <div className="links">
          <Source url={o.source} label={t('منبع قیمت', 'Price source')} />
          {o.spec !== o.source && <Source url={o.spec} label={t('مستندات', 'Model docs')} />}
        </div>
        {past.length > 0 && (
          <details>
            <summary>
              {t('تاریخچهٔ قیمت', 'Price history')} ({num(past.length)})
            </summary>
            <p>{t('ورودی و خروجی هر میلیون توکن', 'Input and output per million tokens')}</p>
            {past.map((record) => (
              <p key={record.collected}>
                {date(record.collected)} ·{' '}
                <bdi dir="ltr">
                  {record.currency} {record.input} / {record.output}
                </bdi>
              </p>
            ))}
          </details>
        )}
      </div>
      <button
        className="line"
        onClick={() => {
          reset()
          set({ ...blank, provider: o.provider, archive: legacy(o) })
          close()
          go()
        }}
      >
        {t('همه پیشنهادهای', 'All offers from')} {provider(o.provider)}
      </button>
    </>
  )
  return (
    <>
      <header>
        <div className="wrap bar">
          <button
            className="brand"
            dir="ltr"
            onClick={() => {
              reset()
              explore()
              window.scrollTo(0, 0)
            }}
          >
            <img src={import.meta.env.BASE_URL + 'lens.svg'} alt="" />
            ModelLens
          </button>
          <nav>
            <button
              className={!arena && !matching && !experiment && !onlySaved ? 'current' : ''}
              onClick={() => {
                explore()
                reset()
                go()
              }}
            >
              <Compass />
              {t('کاوش مدل‌ها', 'Explore')}
            </button>
            <button onClick={() => show('compare')}>
              <Scale />
              {compare}
              {selected.length > 0 && ' (' + num(selected.length) + ')'}
            </button>
            <button
              className={arena || matching || experiment ? 'current' : ''}
              onClick={() => launch()}
            >
              <FlaskConical />
              {t('آزمایشگاه', 'Arena')}
            </button>
            <button onClick={() => show('sim')}>
              <Calculator />
              {labels.sim}
            </button>
          </nav>
          <div className="tools">
            {icon(
              t('ذخیره‌شده‌ها', 'Saved offers'),
              <Bookmark />,
              () => {
                reset()
                bookmarks(!onlySaved)
                explore()
                go()
              },
              onlySaved,
            )}
            <i />
            <button onClick={() => show('money')} title={labels.money}>
              <bdi>
                {m.unit === 'USD' ? 'USD' : m.unit === 'IRT' ? t('تومان', 'IRT') : t('ریال', 'IRR')}
              </bdi>
              <ChevronDown size={14} />
            </button>
            <button className="lang" onClick={() => language(!fa)}>
              <Globe2 />
              {fa ? 'EN' : 'فارسی'}
            </button>
          </div>
        </div>
      </header>
      {visited && (
        <div hidden={!arena}>
          <Goals.Provider
            value={{
              requests: w.requests,
              min: goal.minSuccess ? Math.round(goal.minSuccess * 10000) / 100 : undefined,
              latency: goal.maxLatencyMs,
              budget: m.unit === 'USD' ? budget : undefined,
            }}
          >
            <Arena key={session} fa={fa} offers={offers} connected={connected} initial={arenaPicks} />
          </Goals.Provider>
        </div>
      )}
      {matching && <Matching fa={fa} offers={offers.filter((o) => !legacy(o))} m={m} initial={w} />}
      {experiment === '#playground' && <Playground fa={fa} />}
      {experiment === '#evolution' ? (
        <Evolution fa={fa} />
      ) : (
        experiment === '#evidence' && <Experiment fa={fa} />
      )}
      <main hidden={arena || matching || !!experiment}>
        <section className="hero">
          <Wave />
          <div className="heroContent">
            <h1>{t('کدام مدل برای شما مناسب است؟', 'Which AI model fits your task?')}</h1>
            <p>
              {t(
                'مدل‌های هوش مصنوعی را بر اساس کاربرد، قابلیت‌ها و هزینه مقایسه کنید.',
                'Compare AI models by task, capabilities and cost.',
              )}
            </p>
            <form
              className="search"
              role="search"
              onSubmit={(e) => {
                e.preventDefault()
                search(q)
              }}
            >
              <Sparkles />
              <input
                aria-label={t('جست‌وجوی مدل یا کاربرد', 'Search by model or task')}
                maxLength={240}
                placeholder={t(
                  'نام مدل یا شرح کاری که در نظر دارید…',
                  'Model name or task description…',
                )}
                value={q}
                onChange={(e) => query(e.target.value)}
              />
              {q && icon(t('پاک کردن', 'Clear'), <X />, reset)}
              <button className="submit" aria-label={t('جست‌وجو', 'Search')}>
                {fa ? <ArrowLeft /> : <ArrowRight />}
              </button>
            </form>
            <div className="examples">
              {scenarios.map(([Icon, label, value]) => (
                <button key={label} onClick={() => search(value)}>
                  <Icon />
                  {label}
                </button>
              ))}
            </div>
            <a className="experimentLink" href="#evidence">
              <FlaskConical />
              {t('نتیجهٔ آزمایش واقعی با ۱۸ جفت کالا', 'See the Qwen experiment on 18 product pairs')}
              {fa ? <ArrowLeft /> : <ArrowRight />}
            </a>
            <a className="evoLink" href="#playground">{t('آزمایش با دادهٔ شما','Dataset playground')}{fa ? <ArrowLeft /> : <ArrowRight />}</a>
            <a className="evoLink" href="#evolution">
              {t('تکامل پرامپت با DSPy', 'DSPy Prompt Evolution')}
              {fa ? <ArrowLeft /> : <ArrowRight />}
            </a>
          </div>
        </section>
        <section className="wrap catalog" id="catalog">
          <div className="toolbar">
            <div className="title">
              <h2>
                {onlySaved
                  ? t('ذخیره‌شده‌ها', 'Saved offers')
                  : intent
                    ? t('نتایج جست‌وجو', 'Search results')
                    : t('فهرست مدل‌ها', 'Model catalog')}
              </h2>
              <span aria-live="polite">{num(sorted.length)}</span>
            </div>
            <div className="actions">
              <button className="line" onClick={() => show('filters')}>
                <SlidersHorizontal />
                {labels.filters}
                {active ? ' (' + num(active) + ')' : ''}
              </button>
              <label className="sort">
                <ArrowDownUp />
                <select
                  value={sort}
                  aria-label={t('مرتب‌سازی', 'Sort by')}
                  onChange={(e) => order(e.target.value)}
                >
                  <option value="catalog">{t('پیش‌فرض', 'Default order')}</option>
                  <option value="cost">{t('کمترین هزینه', 'Monthly cost')}</option>
                  <option value="price">{t('ارزان‌ترین ورودی', 'Input price')}</option>
                  <option value="context">{t('بیشترین زمینه', 'Largest context')}</option>
                </select>
                <ChevronDown size={14} />
              </label>
              <div className="switch">
                {icon(t('نمای شبکه‌ای', 'Grid view'), <LayoutGrid />, () => view(false), !list)}
                {icon(t('نمای فهرست', 'List view'), <List />, () => view(true), list)}
              </div>
            </div>
          </div>
          {notice}
          {(intent || active > 0 || sort === 'cost' || onlySaved) && (
            <div className="applied">
              <div className="links">
                {intent && <span>{t('برداشت از درخواست', 'Interpreted task')}</span>}
                {filter.text && (
                  <button onClick={() => set({ ...filter, text: '' })}>
                    <Search />
                    {filter.text}
                    <X />
                  </button>
                )}
                {filter.provider && (
                  <button onClick={() => set({ ...filter, provider: '' })}>
                    {provider(filter.provider)}
                    <X />
                  </button>
                )}
                {filter.features.map((f) => (
                  <button
                    key={f}
                    onClick={() => set({ ...filter, features: toggle(filter.features, f) })}
                  >
                    {features[f]}
                    <X />
                  </button>
                ))}
                {!!filter.min && <span>≥ {num(filter.min)}</span>}
                <button onClick={() => show('why')}>
                  <Info />
                  {labels.why}
                </button>
                <button onClick={reset}>{t('پاک کردن همه', 'Clear all')}</button>
              </div>
              {intent && (goal.task || goal.minSuccess || goal.maxLatencyMs || budget) && (
                <div className="intentSummary">
                  {goal.task && (
                    <strong>
                      {
                        {
                          matching: t('تطبیق کالا', 'Product matching'),
                          support: t('پشتیبانی', 'Support'),
                          vision: t('تصویر', 'Vision'),
                          summary: t('خلاصه‌سازی', 'Summary'),
                          extraction: t('استخراج اطلاعات', 'Extraction'),
                          coding: t('برنامه‌نویسی', 'Coding'),
                        }[goal.task]
                      }
                    </strong>
                  )}
                  {goal.period === 'day' && goal.volume && w.requests === goal.requests && (
                    <span>
                      {num(goal.volume)} × {num(30)} {t('روز', 'days')}
                    </span>
                  )}
                  {budget && (
                    <button onClick={() => show('sim')}>
                      {t('بودجه', 'Budget')} ·{' '}
                      <bdi dir="ltr">
                        {num(+budget)} {m.unit}
                      </bdi>{' '}
                      ·{' '}
                      <bdi dir="ltr">
                        {num(within.length)}/{num(points.length)}
                      </bdi>{' '}
                      {t('در بودجه', 'within budget')}
                    </button>
                  )}
                  {goal.minSuccess && (
                    <span>
                      {t('هدف موفقیت', 'Target success')}{' '}
                      <bdi dir="ltr">≥ {num(goal.minSuccess * 100)}%</bdi>
                    </span>
                  )}
                  {goal.maxLatencyMs && <span>≤ {num(goal.maxLatencyMs)} ms</span>}
                  {(goal.minSuccess || goal.maxLatencyMs) && (
                    <small>
                      {t(
                        'کیفیت و زمان پاسخ نیاز به آزمون دارند.',
                        'Success and latency targets require evaluation.',
                      )}
                    </small>
                  )}
                  {goal.task === 'matching' ? (
                    <a className="primary" href="#matching">
                      {t('آزمون تطبیق کالا', 'Try product matching')}
                    </a>
                  ) : (
                    <button onClick={() => launch()}>{t('آزمون مدل‌ها', 'Evaluate models')}</button>
                  )}
                </div>
              )}
              {(intent || sort === 'cost') && summary}
            </div>
          )}
          <div className={'grid' + (list ? ' rows' : '')}>
            {sorted.map((o) => {
              const p = prices(o, m),
                marked = saved.includes(o.id)
              return (
                <article key={o.id} className={selected.includes(o.id) ? 'picked' : ''}>
                  <div className="spread">
                    <button className="model" onClick={() => open(o)}>
                      {name(o)}
                    </button>
                    {icon(
                      t('ذخیره ', 'Save ') + o.model + ' ' + o.provider,
                      <Bookmark fill={marked ? 'currentColor' : 'none'} />,
                      () => save(toggle(saved, o.id)),
                      marked,
                    )}
                  </div>
                  <div className="metrics">
                    <div>
                      <span>
                        {input} <bdi>/ 1M</bdi>
                      </span>
                      <bdi>{cash(p?.[0])}</bdi>
                    </div>
                    <div>
                      <span>
                        {output} <bdi>/ 1M</bdi>
                      </span>
                      <bdi>{cash(p?.[1])}</bdi>
                    </div>
                    <div>
                      <span>{ctx}</span>
                      <bdi>{context(o)}</bdi>
                    </div>
                  </div>
                  {!p && o.currency === 'IRR' && (
                    <button className="quote" onClick={() => show('money')}>
                      <bdi>
                        IRR {o.input} / {o.output}
                      </bdi>{' '}
                      · {t('تبدیل', 'Convert')}
                    </button>
                  )}
                  {(intent || sort === 'cost') && (
                    <div className="spread estimate">
                      {month}
                      <bdi>{cash(cost(o, w, m)?.total)}</bdi>
                    </div>
                  )}
                  <div className="spread foot">
                    {compareButton(o)}
                    <button onClick={() => open(o)}>
                      {t('جزئیات', 'Details')}
                      {fa ? <ChevronLeft /> : <ChevronRight />}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
          {!sorted.length && (
            <div className="empty">
              <h3 style={{ justifyContent: 'center' }}>
                {onlySaved
                  ? t('موردی در ذخیره‌شده‌ها پیدا نشد', 'No matching saved offers')
                  : t('مدلی با این شرایط پیدا نشد', 'No matching offer')}
              </h3>
              <p>
                {t(
                  'نام مدل، نام ارائه‌دهنده یا یکی از کاربردهای پیشنهادی را امتحان کنید.',
                  'Try a model name, a provider or a suggested task.',
                )}
              </p>
              <button className="primary" onClick={reset}>
                {t('نمایش همه مدل‌ها', 'Show all models')}
              </button>
            </div>
          )}
          <p className="note">
            {million} · {t('آخرین ثبت', 'Last collected')}{' '}
            {date(
              offers.reduce(
                (latest, o) => (Date.parse(o.collected) > Date.parse(latest) ? o.collected : latest),
                offers[0].collected,
              ),
            )}{' '}
            · {t('دسترسی سرویس‌ها آزمایش نشده است.', 'Service availability untested.')}
            {offers.some(stale) && t(' قیمت‌ها قدیمی‌اند.', ' Prices may be stale.')}
          </p>
        </section>
      </main>
      {picks.length > 0 && !panel && !arena && !matching && !experiment && (
        <aside>
          {picks.map((o) => (
            <button
              key={o.id}
              onClick={() => select(toggle(selected, o.id))}
              aria-label={t('حذف ', 'Remove ') + o.model + ' ' + o.provider}
            >
              <Logo o={o} />
              <span>{o.model}</span>
              <X />
            </button>
          ))}
          <button className="primary" onClick={() => show('compare')}>
            {compare} ({num(picks.length)}/‌{num(3)})
          </button>
        </aside>
      )}
      {panel && (
        <Modal
          key={panel}
          t={t}
          title={labels[panel]}
          close={close}
          wide={panel === 'compare' || panel === 'sim'}
        >
          {panel === 'money' && (
            <CurrencyForm
              t={t}
              m={m}
              save={(v) => {
                money(v)
                if (v.unit !== m.unit) setBudget('')
                close()
              }}
            />
          )}
          {panel === 'filters' && filterControls}
          {panel === 'details' && info(detail)}
          {panel === 'why' && (
            <div className="stack">
              <p>
                {t(
                  'نام و قابلیت‌ها با واژه‌های کلیدی تشخیص داده می‌شوند. پیشنهادهای فاقد قابلیت مستند کنار گذاشته می‌شوند. ترتیب پیش‌فرض گزینش تحریریه است. مرتب‌سازی هزینه از کم به زیاد است و قیمت‌های نامعلوم در انتها هستند.',
                  'Local keywords identify names and requirements. Missing feature evidence excludes an offer when that feature is required. Default order is editorial. Cost order is ascending, with unavailable prices last.',
                )}
              </p>
              <strong>{description}</strong>
              {assumptions}
              <p>
                {t(
                  'کیفیت، سرعت و موفقیت اندازه‌گیری نشده‌اند.',
                  'Quality, latency and success are unmeasured.',
                )}
              </p>
            </div>
          )}
          {panel === 'compare' && (
            <>
              <p>
                {t(
                  'تا سه پیشنهاد را با مصرف یکسان مقایسه کنید.',
                  'Compare up to three offers with identical usage.',
                )}{' '}
                {million}
              </p>
              {picks.length < 3 && (
                <label>
                  {t('افزودن به مقایسه', 'Add to comparison')}
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) select([...selected, e.target.value])
                    }}
                  >
                    <option value="">{t('انتخاب مدل…', 'Select an offer…')}</option>
                    {offers
                      .filter((o) => !selected.includes(o.id) && (!legacy(o) || filter.archive))
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.model} — {provider(o.provider)}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {picks.length > 0 && (
                <>
                  <Workload t={t} w={w} update={setLoad} />
                  {notice}
                  <div className="compare">
                    {picks.map((o) => (
                      <section key={o.id}>
                        <div className="spread">
                          {name(o)}
                          {icon(t('حذف ', 'Remove ') + o.model, <X />, () =>
                            select(toggle(selected, o.id)),
                          )}
                        </div>
                        <dl>
                          {fields(o).map(([k, v]) => (
                            <div key={k}>
                              <dt>{k}</dt>
                              <dd>
                                <bdi>{v}</bdi>
                              </dd>
                            </div>
                          ))}
                        </dl>
                        <p>{o.features.map((f) => features[f]).join(' / ') || identity(o)}</p>
                        <button onClick={() => open(o)}>{t('مشخصات و منبع', 'Details & source')}</button>
                      </section>
                    ))}
                  </div>
                  {picks.length >= 2 && (
                    <>
                      <button className="primary" onClick={() => launch(picks)}>
                        <FlaskConical />
                        {t('ارزیابی پاسخ‌ها در آزمایشگاه', 'Evaluate responses in Arena')}
                      </button>
                      <Outcomes {...{ fa, m, w, picks, data, set: setData }} />
                    </>
                  )}
                  {assumptions}
                </>
              )}
            </>
          )}
          {panel === 'sim' && (
            <>
              <Workload t={t} w={w} update={setLoad} />
              <div className="pair">
                <label>
                  {t('مدل مبنا', 'Baseline')}
                  <select value={comparison?.o.id ?? ''} onChange={(e) => base(e.target.value)}>
                    {points.map(({ o }) => (
                      <option value={o.id} key={o.id}>
                        {o.model} — {provider(o.provider)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('سقف هزینه ماهانه', 'Monthly budget')} ({m.unit})
                  <input
                    dir="ltr"
                    inputMode="decimal"
                    placeholder={t('بدون سقف', 'No limit')}
                    value={budget}
                    onChange={(e) => {
                      const s = digits(e.target.value)
                      if (/^\d{0,12}(\.\d{0,6})?$/.test(s) && s !== '.') setBudget(s)
                    }}
                  />
                </label>
              </div>
              {notice}
              {comparison && (
                <div className="calc">
                  <strong>
                    {month} · {comparison.o.model}
                  </strong>
                  <bdi dir="ltr">
                    {cash(comparison.input)} + {cash(comparison.output)} ≈ {cash(comparison.total)}
                  </bdi>
                </div>
              )}
              <div className="spread">
                <h3>
                  <ChartNoAxesColumn />
                  {t('هزینه و ظرفیت زمینه', 'Cost and context')}
                </h3>
                <button
                  onClick={() => {
                    back(true)
                    show('filters')
                  }}
                >
                  <SlidersHorizontal />
                  {labels.filters}
                </button>
              </div>
              <p>
                {t(
                  'طول نوار هزینهٔ تخمینی است. برای مدل‌های سبز، افزایش ظرفیت یا کاهش قیمت بدون از دست دادن مزیت دیگر ممکن نیست. کیفیت آزمایش نشده است.',
                  'Longer bars mean higher estimated spend. Teal offers trade cost for context. No rival improves one without sacrificing the other. Quality is untested.',
                )}
              </p>
              <div className="chart">
                {within.map(({ o, total, efficient }) => (
                  <button
                    key={o.id}
                    className={efficient ? 'efficient' : ''}
                    onClick={() => base(o.id)}
                    aria-pressed={o.id === comparison?.o.id}
                  >
                    <span>
                      <bdi>{o.model}</bdi>
                      <small>
                        {provider(o.provider)} · <bdi>{context(o)}</bdi>{' '}
                        {efficient && t('· مرزی', '· frontier')}
                      </small>
                    </span>
                    <span className="track">
                      <span
                        style={{ width: total.div(within.at(-1)!.total).mul(100).toNumber() + '%' }}
                      />
                    </span>
                    <bdi>{cash(total)}</bdi>
                  </button>
                ))}
              </div>
              {!within.length && (
                <p role="status">
                  {!filtered.length
                    ? t('فیلترها را تغییر دهید.', 'Change your filters.')
                    : !points.length
                      ? missing
                      : t('هیچ پیشنهادی در این بودجه نیست.', 'No offers within budget.')}
                </p>
              )}
              {points.length < filtered.length && (
                <p>{t('پیشنهادهای بدون قیمت حذف شدند.', 'Unpriced offers excluded.')}</p>
              )}
              <details>
                <summary>{t('روش محاسبه', 'Calculation')}</summary>
                <p>{description}</p>
                {assumptions}
              </details>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

