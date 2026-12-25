import { useState } from 'react'
import { ArrowDown, ArrowUp, Pencil } from 'lucide-react'
import { useSite, useTable } from '../../SiteContext.jsx'
import { Dialog } from '../../components/Dialog.jsx'
import { Field, Loading, Toggle } from '../../components/Fields.jsx'
import { KpiBar } from '../../components/KpiBar.jsx'
import { swapPosition } from '../../lib/position.js'

export function KpiTab() {
  const { run } = useSite()
  const { rows: kpis, error } = useTable('kpis', { order: ['position', 'created_at'] })
  const [editing, setEditing] = useState(null) // 'new' | KPI | null
  if (!kpis) return <Loading error={error} />
  const move = (i, step) => run((store) => swapPosition(store, 'kpis', kpis[i], kpis[i + step]), { tables: ['kpis'] })

  return (
    <>
      <p className="hint">整理成果時，這裡的目標和目前數值會一起交給 Skill 使用。</p>
      <div className="actions"><button type="button" className="btn primary" onClick={() => setEditing('new')}>新增 KPI</button></div>
      {kpis.length === 0 && <p className="notice">還沒有 KPI。新增後，可以隨時更新目前數值。</p>}
      <ul className="kpis">
        {kpis.map((kpi, i) => (
          <KpiBar key={kpi.id} kpi={kpi}>
            <div className="kpi-tools">
              <QuickUpdate key={`${kpi.id}-${kpi.current}`} kpi={kpi} />
              <span className={kpi.is_public ? 'badge on' : 'badge'}>{kpi.is_public ? '已公開' : '不公開'}</span>
              <span className="row-tools">
                <button type="button" className="icon-btn" aria-label={`${kpi.name} 上移`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
                <button type="button" className="icon-btn" aria-label={`${kpi.name} 下移`} disabled={i === kpis.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button>
                <button type="button" className="icon-btn" aria-label={`編輯 ${kpi.name}`} onClick={() => setEditing(kpi)}><Pencil /></button>
              </span>
            </div>
          </KpiBar>
        ))}
      </ul>
      {editing && <KpiForm kpi={editing === 'new' ? null : editing} nextPosition={(kpis.at(-1)?.position ?? 0) + 1} onClose={() => setEditing(null)} />}
    </>
  )
}

function QuickUpdate({ kpi }) {
  const { run } = useSite()
  const [current, setCurrent] = useState(String(kpi.current))
  const changed = current !== '' && Number(current) !== Number(kpi.current)
  function submit(event) {
    event.preventDefault()
    if (changed) run((store) => store.update('kpis', kpi.id, { current: Number(current) }), { done: '已更新', tables: ['kpis'] })
  }
  return (
    <form onSubmit={submit} className="quick">
      <label>目前 <input type="number" min="0" step="any" value={current} onChange={(e) => setCurrent(e.target.value)} aria-label={`${kpi.name} 目前數值`} /></label>
      <button className="btn" disabled={!changed}>更新</button>
    </form>
  )
}

function KpiForm({ kpi, nextPosition, onClose }) {
  const { run, confirm } = useSite()
  const [form, setForm] = useState(kpi ?? { name: '', unit: '%', target: 100, current: 0, due_date: '', note: '', is_public: false })
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  async function submit(event) {
    event.preventDefault()
    const row = {
      name: form.name.trim(), unit: form.unit, target: Number(form.target), current: Number(form.current),
      due_date: form.due_date || null, note: form.note.trim(), is_public: form.is_public,
    }
    const ok = await run((store) => (kpi ? store.update('kpis', kpi.id, row) : store.insert('kpis', { ...row, position: nextPosition })), { done: kpi ? '已儲存' : '已新增 KPI', tables: ['kpis'] })
    if (ok) onClose()
  }
  async function remove() {
    const yes = await confirm({ title: `刪除「${kpi.name}」？`, body: '刪除後無法復原。', action: '刪除 KPI' })
    if (yes && (await run((store) => store.remove('kpis', kpi.id), { done: '已刪除', tables: ['kpis'] }))) onClose()
  }

  return (
    <Dialog title={kpi ? '編輯 KPI' : '新增 KPI'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="名稱">{(id) => <input id={id} value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} required autoFocus />}</Field>
        <div className="field-row">
          <Field label="目標">{(id) => <input id={id} type="number" min="0.01" step="any" value={form.target} onChange={(e) => set({ target: e.target.value })} required />}</Field>
          <Field label="目前">{(id) => <input id={id} type="number" min="0" step="any" value={form.current} onChange={(e) => set({ current: e.target.value })} required />}</Field>
          <Field label="單位">{(id) => <input id={id} value={form.unit} onChange={(e) => set({ unit: e.target.value })} maxLength={20} />}</Field>
        </div>
        <Field label="期限（選填）">{(id) => <input id={id} type="date" value={form.due_date ?? ''} onChange={(e) => set({ due_date: e.target.value })} />}</Field>
        <Field label="備註（選填）">{(id) => <input id={id} value={form.note} onChange={(e) => set({ note: e.target.value })} maxLength={300} />}</Field>
        <Toggle checked={form.is_public} onChange={(is_public) => set({ is_public })} label="公開" hint="公開後訪客看得到這個 KPI 和進度" />
        <div className="actions">
          <button className="btn primary">{kpi ? '儲存' : '新增 KPI'}</button>
          <button type="button" className="btn" onClick={onClose}>取消</button>
          {kpi && <button type="button" className="btn danger-text" onClick={remove}>刪除 KPI</button>}
        </div>
      </form>
    </Dialog>
  )
}
