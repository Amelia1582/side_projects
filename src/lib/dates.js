// 日期一律用「YYYY-MM-DD」文字處理，並以使用者當地時間為準。
// 不用 toISOString()，因為它會換算成 UTC，台灣早上八點以前會變成前一天。

export function toKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const today = () => toKey(new Date())

export function addDays(key, days) {
  const date = fromKey(key)
  date.setDate(date.getDate() + days)
  return toKey(date)
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

export function formatDay(key) {
  const date = fromKey(key)
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日（${WEEKDAYS[date.getDay()]}）`
}

export function formatPeriod(start, end) {
  if (!start || !end) return ''
  return start === end ? start.replaceAll('-', '/') : `${start.replaceAll('-', '/')} – ${end.replaceAll('-', '/')}`
}

// 常用期間。每個都回傳 [開始, 結束]
export const PERIODS = [
  { id: 'this-week', label: '本週', range: () => week(0) },
  { id: 'last-week', label: '上週', range: () => week(-1) },
  { id: 'this-month', label: '本月', range: () => month(0) },
  { id: 'last-month', label: '上月', range: () => month(-1) },
  { id: 'this-quarter', label: '本季', range: () => quarter() },
]

function week(offset) {
  const now = new Date()
  const daysFromMonday = (now.getDay() + 6) % 7
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysFromMonday + offset * 7)
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
  return [toKey(monday), toKey(sunday)]
}

function month(offset) {
  const now = new Date()
  return [
    toKey(new Date(now.getFullYear(), now.getMonth() + offset, 1)),
    toKey(new Date(now.getFullYear(), now.getMonth() + offset + 1, 0)),
  ]
}

function quarter() {
  const now = new Date()
  const first = Math.floor(now.getMonth() / 3) * 3
  return [toKey(new Date(now.getFullYear(), first, 1)), toKey(new Date(now.getFullYear(), first + 3, 0))]
}

// 月曆：回傳該月每一格，月初之前補 null（週一開始）
export function monthGrid(year, monthIndex) {
  const first = new Date(year, monthIndex, 1)
  const blanks = (first.getDay() + 6) % 7
  const days = new Date(year, monthIndex + 1, 0).getDate()
  return [
    ...Array(blanks).fill(null),
    ...Array.from({ length: days }, (_, i) => toKey(new Date(year, monthIndex, i + 1))),
  ]
}
