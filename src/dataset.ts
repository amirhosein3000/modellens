export type DatasetRow = { input: string; expected: string; predictions: string[] }
export type Dataset = { models: string[]; rows: DatasetRow[] }

export const templateCSV = 'input,expected,Model A,Model B\n"Example input","Expected answer","",""'
export const sampleCSV = `input,expected,Model A,Model B
"متن: سفارشم هنوز نرسیده","shipping","shipping","shipping"
"متن: هزینه ارسال چقدر است؟","shipping","shipping","shipping"
"متن: بسته آسیب دیده","shipping","","shipping"
"متن: می‌خواهم پولم را پس بگیرم","refund","refund","refund"
"متن: مبلغ دوبار از حسابم کم شد","refund","refund","refund"
"متن: سفارش را لغو کردم، پول کی برمی‌گردد؟","refund","","refund"
"متن: چطور آدرس تحویل را عوض کنم؟","account","account","account"
"متن: رمز عبورم را فراموش کرده‌ام","account","account","account"
"متن: ایمیلم را تغییر می‌دهم","account","account","account"
"متن: کارت هدیه من کار نمی‌کند","payment","payment","payment"
"متن: پرداخت ناموفق بود","payment","shipping","payment"
"متن: فاکتور خرید را می‌خواهم","payment","payment","payment"`

export function parseDataset(text: string): Dataset {
  if (typeof text !== 'string') throw new Error('INVALID_CSV')
  const source = text.replace(/^\uFEFF/, '')
  const records: string[][] = []
  let row: string[] = [],
    field = '',
    quoted = false,
    closedQuote = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (quoted) {
      if (c === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i++
        } else {
          quoted = false
          closedQuote = true
        }
      } else field += c
      continue
    }
    if (closedQuote && c !== ',' && c !== '\r' && c !== '\n') throw new Error('MALFORMED_CSV')
    if (c === '"') {
      if (field.length) throw new Error('MALFORMED_CSV')
      quoted = true
      closedQuote = false
    } else if (c === ',') {
      row.push(field)
      field = ''
      closedQuote = false
    } else if (c === '\r' || c === '\n') {
      row.push(field)
      records.push(row)
      row = []
      field = ''
      closedQuote = false
      if (c === '\r' && source[i + 1] === '\n') i++
    } else {
      field += c
      closedQuote = false
    }
  }
  if (quoted) throw new Error('MALFORMED_CSV')
  if (field || row.length || (source.length && !/[\r\n]$/.test(source))) {
    row.push(field)
    records.push(row)
  }
  if (!records.length) throw new Error('INVALID_HEADER')
  const headers = records[0]
  if (
    headers.length < 2 ||
    headers.length > 10 ||
    headers[0] !== 'input' ||
    headers[1] !== 'expected' ||
    headers.some((h) => !h.trim()) ||
    new Set(headers).size !== headers.length
  )
    throw new Error('INVALID_HEADER')
  const data = records.slice(1)
  if (!data.length || data.length > 1000 || data.some((r) => r.length !== headers.length))
    throw new Error('INVALID_ROWS')
  const seen = new Set<string>()
  const rows = data.map((r) => {
    const input = r[0].trim(),
      expected = r[1].trim()
    if (!input || !expected || seen.has(input)) throw new Error('INVALID_ROWS')
    seen.add(input)
    return { input, expected, predictions: r.slice(2).map((v) => v.trim()) }
  })
  return { models: headers.slice(2), rows }
}
