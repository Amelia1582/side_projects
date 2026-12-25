import { useState } from 'react'
import { useSite, useTable } from '../../SiteContext.jsx'
import { Dialog } from '../../components/Dialog.jsx'
import { Field, Loading } from '../../components/Fields.jsx'

export function SkillsTab() {
  const { rows: skills, error } = useTable('skills', { order: ['position', 'created_at'] })
  const [editing, setEditing] = useState(null) // 'new' | Skill | null
  if (!skills) return <Loading error={error} />
  return (
    <>
      <p className="hint">Skill 是存起來重複使用的整理規則：寫給誰看、要哪些段落、用表格還是條列。只有你看得到。</p>
      <div className="actions"><button type="button" className="btn primary" onClick={() => setEditing('new')}>新增 Skill</button></div>
      <ul className="skills">
        {skills.map((skill) => (
          <li key={skill.id}>
            <div className="group-head">
              <h2>{skill.name}</h2>
              <button type="button" className="btn" onClick={() => setEditing(skill)} aria-label={`編輯 ${skill.name}`}>編輯</button>
            </div>
            {skill.description && <p>{skill.description}</p>}
            <pre>{skill.instructions}</pre>
          </li>
        ))}
      </ul>
      {editing && <SkillForm skill={editing === 'new' ? null : editing} nextPosition={(skills.at(-1)?.position ?? 0) + 1} onClose={() => setEditing(null)} />}
    </>
  )
}

function SkillForm({ skill, nextPosition, onClose }) {
  const { run, confirm } = useSite()
  const [form, setForm] = useState(skill ?? { name: '', description: '', instructions: '' })
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  async function submit(event) {
    event.preventDefault()
    const row = { name: form.name.trim(), description: form.description.trim(), instructions: form.instructions.trim() }
    const ok = await run((store) => (skill ? store.update('skills', skill.id, row) : store.insert('skills', { ...row, position: nextPosition })), { done: skill ? '已儲存' : '已新增 Skill', tables: ['skills'] })
    if (ok) onClose()
  }
  async function remove() {
    const yes = await confirm({ title: `刪除「${skill.name}」？`, body: '已經整理好的成果不受影響。', action: '刪除 Skill' })
    if (yes && (await run((store) => store.remove('skills', skill.id), { done: '已刪除', tables: ['skills', 'reports'] }))) onClose()
  }

  return (
    <Dialog title={skill ? '編輯 Skill' : '新增 Skill'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="名稱">{(id) => <input id={id} value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} placeholder="例如：季度考核摘要" required autoFocus />}</Field>
        <Field label="用途說明">{(id) => <input id={id} value={form.description} onChange={(e) => set({ description: e.target.value })} maxLength={200} />}</Field>
        <Field label="整理規則" hint="寫清楚讀者是誰、要哪些段落、格式和字數。可以貼一段你滿意的範例。">
          {(id) => <textarea id={id} rows={10} value={form.instructions} onChange={(e) => set({ instructions: e.target.value })} maxLength={8000} required />}
        </Field>
        <div className="actions">
          <button className="btn primary">{skill ? '儲存' : '新增 Skill'}</button>
          <button type="button" className="btn" onClick={onClose}>取消</button>
          {skill && <button type="button" className="btn danger-text" onClick={remove}>刪除 Skill</button>}
        </div>
      </form>
    </Dialog>
  )
}
