import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSite, useTable } from '../../SiteContext.jsx'
import { Loading, Toggle } from '../../components/Fields.jsx'
import { addDays, formatDay, fromKey, monthGrid, today } from '../../lib/dates.js'
import { useDraft } from '../../lib/useDraft.js'

export function LogTab() {
  const [day, setDay] = useState(today)
  const [month, setMonth] = useState(() => today().slice(0, 7)) // 'YYYY-MM'
  const [keyword, setKeyword] = useState('')
  const [year, monthNumber] = month.split('-').map(Number)
  const grid = monthGrid(year, monthNumber - 1)
  const { rows: entries, error } = useTable('journal_entries', { gte: { entry_date: `${month}-01` }, lte: { entry_date: grid.at(-1) } })
  const { rows: found } = useTable('journal_entries', { contains: keyword.trim() ? { content: keyword.trim() } : {}, order: ['-entry_date'], limit: 20 })
  const logged = new Set(entries?.map((e) => e.entry_date))

  function pick(key) {
    setDay(key)
    setMonth(key.slice(0, 7))
  }
  function shiftMonth(step) {
    const d = new Date(year, monthNumber - 1 + step, 1)
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div className="log">
      <DayEditor key={day} day={day} onPick={pick} />
      <aside>
        <div className="month-head">
          <button type="button" className="icon-btn" aria-label="上個月" onClick={() => shiftMonth(-1)}><ChevronLeft /></button>
          <strong>{year} 年 {monthNumber} 月</strong>
          <button type="button" className="icon-btn" aria-label="下個月" onClick={() => shiftMonth(1)}><ChevronRight /></button>
        </div>
        <div className="calendar">
          {['一', '二', '三', '四', '五', '六', '日'].map((w) => <span key={w} className="weekday">{w}</span>)}
          {grid.map((key, i) =>
            key ? (
              <button
                key={key} type="button" onClick={() => pick(key)} aria-pressed={key === day}
                className={[logged.has(key) && 'logged', key === today() && 'today'].filter(Boolean).join(' ')}
                aria-label={`${formatDay(key)}${logged.has(key) ? '，已有日誌' : ''}`}
              >{fromKey(key).getDate()}</button>
            ) : <span key={`blank-${i}`} />,
          )}
        </div>
        <p className="hint">{error ?? `本月已記錄 ${entries?.length ?? 0} 天，實心格子是有日誌的日子。`}</p>
        <input type="search" className="log-search" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="搜尋以前的日誌" aria-label="搜尋以前的日誌" />
        <ul className="log-list">
          {found?.map((entry) => (
            <li key={entry.id}>
              <button type="button" onClick={() => { pick(entry.entry_date); window.scrollTo(0, 0) }}>
                <strong>{formatDay(entry.entry_date)}</strong>
                <span>{entry.content}</span>
              </button>
            </li>
          ))}
        </ul>
        {found?.length === 0 && <p className="hint">{keyword ? '沒有符合的日誌。' : '還沒有日誌。'}</p>}
      </aside>
    </div>
  )
}

function DayEditor({ day, onPick }) {
  const { run, confirm } = useSite()
  const { rows, error } = useTable('journal_entries', { match: { entry_date: day } })
  const entry = rows?.[0]
  const { value, setValue, dirty, clear } = useDraft(`log:${day}`, entry?.content ?? '')
  const [busy, setBusy] = useState(false)

  async function save() {
    if (busy || !dirty || !value.trim()) return
    setBusy(true)
    const ok = await run(
      (store) => (entry ? store.update('journal_entries', entry.id, { content: value }) : store.insert('journal_entries', { entry_date: day, content: value })),
      { done: '日誌已儲存', tables: ['journal_entries'] },
    )
    setBusy(false)
    if (ok) clear()
  }
  async function remove() {
    const yes = await confirm({ title: `刪除 ${formatDay(day)} 的日誌？`, body: '刪除後無法復原。', action: '刪除日誌' })
    if (yes && (await run((store) => store.remove('journal_entries', entry.id), { done: '已刪除', tables: ['journal_entries'] }))) clear()
  }

  return (
    <section className="day-editor">
      <div className="day-head">
        <button type="button" className="icon-btn" aria-label="前一天" onClick={() => onPick(addDays(day, -1))}><ChevronLeft /></button>
        <h2>{formatDay(day)}</h2>
        <button type="button" className="icon-btn" aria-label="後一天" onClick={() => onPick(addDays(day, 1))}><ChevronRight /></button>
        {day !== today() && <button type="button" className="text-btn" onClick={() => onPick(today())}>回到今天</button>}
      </div>
      {!rows ? <Loading error={error} /> : (
        <>
          <textarea
            value={value} onChange={(e) => setValue(e.target.value)} rows={12} maxLength={20000} aria-label={`${formatDay(day)} 的日誌`}
            placeholder={'今天做了什麼？想到什麼就寫什麼，之後再交給 Skill 整理。\n\n例如：\n- 完成儀表板篩選功能，查詢從 8 秒降到 3 秒\n- 和 PM 確認下一版需求'}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save() }}
          />
          <div className="actions">
            <button type="button" className="btn primary" onClick={save} disabled={busy || !dirty || !value.trim()}>儲存日誌</button>
            <span className="hint">{dirty ? '有尚未儲存的內容（Ctrl + Enter 也可以儲存）' : entry ? '已儲存' : '這一天還沒有日誌'}</span>
          </div>
          {entry && (
            <div className="actions">
              <Toggle checked={entry.is_public} label="公開這篇原始日誌" hint="一般不需要，主管看整理後的成果就好"
                onChange={(is_public) => run((store) => store.update('journal_entries', entry.id, { is_public }), { done: is_public ? '這篇日誌已公開' : '已改為不公開', tables: ['journal_entries'] })} />
              <button type="button" className="btn danger-text" onClick={remove}>刪除日誌</button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
