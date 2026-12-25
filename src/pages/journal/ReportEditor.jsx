import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSite, useTable } from '../../SiteContext.jsx'
import { Field, Loading, Toggle } from '../../components/Fields.jsx'
import { Markdown } from '../../components/Markdown.jsx'
import { copyText } from '../../lib/clipboard.js'
import { buildRevisePrompt, SYSTEM_PROMPT } from '../../lib/organize.js'
import { useDraft } from '../../lib/useDraft.js'

export function ReportEditor({ base }) {
  const { id } = useParams()
  const { rows, error } = useTable('reports', { match: { id } })
  if (!rows) return <Loading error={error} />
  if (!rows[0]) return <p className="notice">這份成果已經刪除。<Link to={`${base}/reports`}>回到成果列表</Link></p>
  return <Editor key={id} report={rows[0]} base={base} />
}

function Editor({ report, base }) {
  const { store, run, notify, confirm } = useSite()
  const navigate = useNavigate()
  const title = useDraft(`report-title:${report.id}`, report.title)
  const content = useDraft(`report:${report.id}`, report.content)
  const [instruction, setInstruction] = useState('')
  const [learned, setLearned] = useState('') // 剛用過、可以存進 Skill 的修改要求
  const [busy, setBusy] = useState(false)
  const { rows: skills = [] } = useTable('skills', { order: ['position', 'created_at'] })
  const [learnTo, setLearnTo] = useState(report.skill_id ?? '')
  const target = skills.find((s) => s.id === learnTo) ?? skills[0]
  const dirty = title.dirty || content.dirty

  useEffect(() => {
    document.title = `編輯：${report.title}`
  }, [report.title])

  const saveRow = (patch, done) => run((s) => s.update('reports', report.id, patch), { done, tables: ['reports'] })
  function clearDrafts() {
    title.clear()
    content.clear()
  }

  async function save() {
    if (!title.value.trim()) return notify('請輸入標題。', true)
    if (await saveRow({ title: title.value.trim(), content: content.value }, '已儲存')) clearDrafts()
  }
  async function revise() {
    setBusy(true)
    const before = content.value
    const ok = await run(async (s) => {
      const result = await s.organize({ system: SYSTEM_PROMPT, prompt: buildRevisePrompt({ content: before, instruction }) })
      if (result.truncated) throw new Error('AI 的結果太長被截斷，所以沒有套用。請把要求改小一點，或直接手動修改。')
      return s.update('reports', report.id, { content: result.text, prev_content: before })
    }, { done: '已依要求修改，不滿意可以復原', tables: ['reports'] })
    setBusy(false)
    if (!ok) return
    content.clear()
    setLearned(instruction.trim())
    setInstruction('')
  }
  async function undo() {
    if (await saveRow({ content: report.prev_content, prev_content: content.value }, '已換回上一版')) content.clear()
  }
  async function learn() {
    const heading = '補充要求：'
    const current = target.instructions.includes(heading) ? target.instructions : `${target.instructions}\n\n${heading}`
    if (await run((s) => s.update('skills', target.id, { instructions: `${current}\n- ${learned.replaceAll('\n', ' ')}` }), { done: `已存進「${target.name}」，下次會自動套用`, tables: ['skills'] })) setLearned('')
  }
  async function publish(is_public) {
    if (is_public && dirty) return notify('請先儲存修改，再公開。', true)
    await saveRow({ is_public }, is_public ? '已公開，知道網址的人都能看到' : '已改為不公開')
  }
  async function copy(text, done) {
    try {
      await copyText(text)
      notify(done)
    } catch {
      notify('瀏覽器不允許複製，請手動選取。', true)
    }
  }
  async function remove() {
    const yes = await confirm({ title: `刪除「${report.title}」？`, body: '刪除後無法復原，已經分享的網址也會失效。', action: '刪除成果' })
    if (yes && (await run((s) => s.remove('reports', report.id), { done: '已刪除', tables: ['reports'] }))) {
      clearDrafts()
      navigate(`${base}/reports`)
    }
  }

  return (
    <div className="report-editor">
      <Link className="text-btn" to={`${base}/reports`}>回到成果列表</Link>
      <Field label="標題">{(id) => <input id={id} className="title-input" value={title.value} onChange={(e) => title.setValue(e.target.value)} maxLength={120} />}</Field>

      <div className="editor-panes">
        <Field label="內容（Markdown）">{(id) => <textarea id={id} value={content.value} onChange={(e) => content.setValue(e.target.value)} disabled={busy} />}</Field>
        <div className="field">
          <span className="label">預覽</span>
          <div className="preview"><Markdown source={content.value} /></div>
        </div>
      </div>
      <div className="actions">
        <button type="button" className="btn primary" onClick={save} disabled={!dirty || busy}>儲存</button>
        {dirty && <button type="button" className="btn" onClick={clearDrafts}>放棄修改</button>}
        {report.prev_content !== null && <button type="button" className="btn" onClick={undo} disabled={busy}>換回上一版</button>}
        <span className="hint">{dirty ? '有尚未儲存的修改' : '已儲存'}</span>
      </div>

      <section className="revise">
        <Field label="格式不對？告訴 AI 怎麼改">
          {(id) => <textarea id={id} rows={2} value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="例如：把進行中的項目改成表格，並加上預計完成日" />}
        </Field>
        <div className="actions"><button type="button" className="btn" onClick={revise} disabled={busy || !instruction.trim() || !content.value.trim()}>{busy ? '修改中…' : '請 AI 修改'}</button></div>
        {learned && target && (
          <div className="learn">
            <p>要讓以後都照這個要求整理嗎？「{learned}」</p>
            <div className="actions">
              <select aria-label="存進哪個 Skill" value={target.id} onChange={(e) => setLearnTo(e.target.value)}>{skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              <button type="button" className="btn" onClick={learn}>存進 Skill</button>
              <button type="button" className="text-btn" onClick={() => setLearned('')}>不用</button>
            </div>
          </div>
        )}
      </section>

      <section className="publish">
        <Toggle checked={report.is_public} onChange={publish} label="公開這份成果" hint="公開後會出現在訪客畫面，任何人都能看到" />
        <div className="actions">
          <Link className="btn" to={`/report/${report.id}`}>開啟成果頁</Link>
          {store.mode === 'live' && report.is_public && <button type="button" className="btn" onClick={() => copy(`${window.location.href.split('#')[0]}#/report/${report.id}`, '已複製分享網址')}>複製分享網址</button>}
          <button type="button" className="btn" onClick={() => copy(content.value, '已複製內容')}>複製內容</button>
          <button type="button" className="btn danger-text" onClick={remove}>刪除成果</button>
        </div>
      </section>
    </div>
  )
}
