import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSite, useTable } from '../../SiteContext.jsx'
import { Field, Loading } from '../../components/Fields.jsx'
import { copyText } from '../../lib/clipboard.js'
import { formatPeriod, PERIODS } from '../../lib/dates.js'
import { buildCreatePrompt, composeBasic, SYSTEM_PROMPT } from '../../lib/organize.js'

export function ReportsTab({ base }) {
  const { run, notify } = useSite()
  const navigate = useNavigate()
  const [period, setPeriod] = useState('this-week')
  const [[start, end], setRange] = useState(() => PERIODS[0].range())
  const [skillId, setSkillId] = useState(null) // null = 用第一個，'' = 不套用
  const [instruction, setInstruction] = useState('')
  const [busy, setBusy] = useState('')

  const { rows: entries, error } = useTable('journal_entries', { gte: { entry_date: start }, lte: { entry_date: end }, order: ['entry_date'] })
  const { rows: kpis = [] } = useTable('kpis', { order: ['position'] })
  const { rows: skills = [] } = useTable('skills', { order: ['position', 'created_at'] })
  const { rows: reports } = useTable('reports', { order: ['-created_at'] })
  const skill = skillId === null ? skills[0] : skills.find((s) => s.id === skillId)
  const empty = !entries?.length

  function choosePeriod(id) {
    setPeriod(id)
    const preset = PERIODS.find((p) => p.id === id)
    if (preset) setRange(preset.range())
  }
  const prompt = () => buildCreatePrompt({ skill, instruction, entries, kpis, start, end })

  async function create(kind) {
    setBusy(kind)
    const rows = await run(async (store) => {
      let content = ''
      if (kind === 'ai') {
        const result = await store.organize({ system: SYSTEM_PROMPT, prompt: prompt() })
        content = result.text
        if (result.truncated) notify('內容太長，結尾可能被截斷。建議縮短期間再整理一次。', true)
      }
      if (kind === 'basic') content = composeBasic({ entries, kpis })
      const name = kind === 'ai' && skill ? skill.name : '工作成果'
      return store.insert('reports', { title: `${name} ${formatPeriod(start, end)}`, content, skill_id: kind === 'ai' ? (skill?.id ?? null) : null, period_start: start, period_end: end })
    }, { tables: ['reports'] })
    setBusy('')
    if (rows) navigate(`${base}/reports/${rows[0].id}`)
  }

  async function copyPrompt() {
    try {
      await copyText(`${SYSTEM_PROMPT}\n\n${prompt()}`)
      notify('已複製。貼到你慣用的 AI，再把結果貼回「空白成果」。')
    } catch {
      notify('瀏覽器不允許複製，請改用其他瀏覽器。', true)
    }
  }

  return (
    <div className="reports">
      <section className="composer">
        <h2>整理新的成果</h2>
        <fieldset className="chips">
          <legend>期間</legend>
          {[...PERIODS, { id: 'custom', label: '自訂' }].map((p) => (
            <label key={p.id}><input type="radio" name="period" checked={period === p.id} onChange={() => choosePeriod(p.id)} /><span>{p.label}</span></label>
          ))}
        </fieldset>
        {period === 'custom' && (
          <div className="date-range">
            <Field label="從">{(id) => <input id={id} type="date" value={start} max={end} onChange={(e) => e.target.value && setRange([e.target.value, end])} />}</Field>
            <Field label="到">{(id) => <input id={id} type="date" value={end} min={start} onChange={(e) => e.target.value && setRange([start, e.target.value])} />}</Field>
          </div>
        )}
        <p className={empty && entries ? 'notice' : 'hint'}>
          {error ?? (!entries ? '讀取中…' : empty ? `${formatPeriod(start, end)} 沒有日誌，請換一個期間。` : `${formatPeriod(start, end)}，共 ${entries.length} 篇日誌。`)}
        </p>

        <fieldset className="choices">
          <legend>套用 Skill</legend>
          {skills.map((s) => (
            <label key={s.id}><input type="radio" name="skill" checked={skill?.id === s.id} onChange={() => setSkillId(s.id)} /><span>{s.name}<small>{s.description}</small></span></label>
          ))}
          <label><input type="radio" name="skill" checked={!skill} onChange={() => setSkillId('')} /><span>不套用<small>只照下面的指令整理</small></span></label>
        </fieldset>
        <Field label="這次的額外指令（選填）">
          {(id) => <textarea id={id} rows={3} value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="例如：重點放在成本節省，控制在 300 字內" />}
        </Field>

        <div className="actions">
          <button type="button" className="btn primary" disabled={empty || busy !== ''} onClick={() => create('ai')}>{busy === 'ai' ? 'AI 整理中…' : '用 AI 整理'}</button>
          <button type="button" className="btn" disabled={empty || busy !== ''} onClick={() => create('basic')}>基本整理</button>
          <button type="button" className="btn" disabled={empty} onClick={copyPrompt}>複製提示詞</button>
          <button type="button" className="btn" disabled={busy !== ''} onClick={() => create('blank')}>空白成果</button>
        </div>
        <p className="hint">「用 AI 整理」會把這段期間的日誌和 KPI 傳給 AI 服務，請不要包含公司機密。「基本整理」只排版，不會傳出去。</p>
      </section>

      <section>
        <h2>已整理的成果</h2>
        {!reports ? <Loading /> : reports.length === 0 ? <p className="notice">還沒有成果。選好期間和 Skill 就可以開始。</p> : (
          <ul className="rows">
            {reports.map((r) => (
              <li key={r.id}>
                <Link to={`${base}/reports/${r.id}`}>
                  <strong>{r.title}</strong>
                  <span>{formatPeriod(r.period_start, r.period_end)}</span>
                  <span className={r.is_public ? 'badge on' : 'badge'}>{r.is_public ? '已公開' : '不公開'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
