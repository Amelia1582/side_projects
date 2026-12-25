import { useState } from 'react'
import { useSite } from '../SiteContext.jsx'
import { COLORS, ICONS, imageToIcon } from '../lib/icons.js'
import { normalizeUrl } from '../lib/links.js'
import { Dialog } from './Dialog.jsx'
import { Field, Toggle } from './Fields.jsx'
import { ProjectIcon } from './ProjectIcon.jsx'

const KINDS = [
  { id: 'external', name: '外部網站', hint: '已經上線的作品，點了直接開啟網址' },
  { id: 'page', name: '介紹頁', hint: '在這個網站寫一頁說明，支援 Markdown' },
  { id: 'links', name: '連結收藏', hint: '再開一本獨立的連結收藏' },
]

const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)

export function ProjectForm({ project, nextPosition, onClose }) {
  const { run, notify, confirm } = useSite()
  const [form, setForm] = useState(
    project ?? { name: '', description: '', icon: 'lucide:Rocket', color: COLORS[0], kind: 'external', url: '', content: '', is_public: true, slug: '' },
  )
  const [busy, setBusy] = useState(false)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const isText = !form.icon.includes(':')

  async function submit(event) {
    event.preventDefault()
    const url = form.kind === 'external' ? normalizeUrl(form.url ?? '') : null
    if (form.kind === 'external' && !url) return notify('請輸入正確的網址，例如 https://example.com', true)
    const slug = slugify(form.slug || form.name) || `project-${Date.now().toString(36)}`
    const row = {
      name: form.name.trim(), description: form.description.trim(), icon: form.icon || 'lucide:Box', color: form.color,
      kind: form.kind, url, content: form.content, is_public: form.is_public, slug,
    }
    setBusy(true)
    const ok = await run(
      (store) => (project ? store.update('projects', project.id, row) : store.insert('projects', { ...row, position: nextPosition })),
      { done: project ? '已儲存' : '已新增作品', tables: ['projects'] },
    )
    setBusy(false)
    if (ok) onClose()
  }

  async function remove() {
    const yes = await confirm({
      title: `刪除「${project.name}」？`,
      body: project.kind === 'links' ? '這一頁裡的所有連結會一起刪除，無法復原。' : '作品會從首頁移除，無法復原。',
      action: '刪除作品',
    })
    if (yes && (await run((store) => store.remove('projects', project.id), { done: '已刪除', tables: ['projects', 'link_groups', 'links'] }))) onClose()
  }

  async function upload(event) {
    const file = event.target.files[0]
    if (!file) return
    try {
      set({ icon: await imageToIcon(file) })
    } catch (error) {
      notify(error.message.includes('圖片') ? error.message : '讀不到這張圖片，請改用 PNG 或 JPG。', true)
    }
  }

  return (
    <Dialog title={project ? '編輯作品' : '新增作品'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="作品名稱">
          {(id) => <input id={id} value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} required autoFocus />}
        </Field>

        {!project && (
          <fieldset className="choices">
            <legend>類型</legend>
            {KINDS.map((kind) => (
              <label key={kind.id}>
                <input type="radio" name="kind" checked={form.kind === kind.id} onChange={() => set({ kind: kind.id })} />
                <span>{kind.name}<small>{kind.hint}</small></span>
              </label>
            ))}
          </fieldset>
        )}
        {form.kind === 'external' && (
          <Field label="網址">
            {(id) => <input id={id} value={form.url ?? ''} onChange={(e) => set({ url: e.target.value })} inputMode="url" placeholder="https://" required />}
          </Field>
        )}
        {form.kind === 'page' && (
          <Field label="頁面內容" hint="支援 Markdown：## 標題、- 清單、[文字](網址)">
            {(id) => <textarea id={id} rows={6} value={form.content} onChange={(e) => set({ content: e.target.value })} />}
          </Field>
        )}
        <Field label="說明">
          {(id) => <input id={id} value={form.description} onChange={(e) => set({ description: e.target.value })} maxLength={300} />}
        </Field>

        <fieldset className="icon-picker">
          <legend>圖示</legend>
          <div className="icon-preview"><ProjectIcon icon={form.icon} color={form.color} /></div>
          <div className="icon-grid">
            {Object.keys(ICONS).map((name) => (
              <button key={name} type="button" aria-label={name} aria-pressed={form.icon === `lucide:${name}`} onClick={() => set({ icon: `lucide:${name}` })}>
                <ProjectIcon icon={`lucide:${name}`} color="currentColor" />
              </button>
            ))}
          </div>
          <div className="icon-custom">
            <input aria-label="用文字或 emoji 當圖示" placeholder="文字或 emoji" value={isText ? form.icon : ''} maxLength={8} onChange={(e) => set({ icon: e.target.value.replaceAll(':', '') })} />
            <label className="btn">上傳圖片<input type="file" accept="image/*" onChange={upload} className="visually-hidden" /></label>
          </div>
          <div className="swatches">
            {COLORS.map((color) => (
              <button key={color} type="button" style={{ background: color }} aria-label={`顏色 ${color}`} aria-pressed={form.color === color} onClick={() => set({ color })} />
            ))}
            <input type="color" aria-label="自訂顏色" value={form.color} onChange={(e) => set({ color: e.target.value })} />
          </div>
        </fieldset>

        {project && form.kind !== 'external' && (
          <Field label="網址代稱" hint="只能用英文、數字和 -。改了之後，舊的分享網址會失效。">
            {(id) => <input id={id} value={form.slug} onChange={(e) => set({ slug: e.target.value })} maxLength={40} />}
          </Field>
        )}
        <Toggle checked={form.is_public} onChange={(is_public) => set({ is_public })} label="公開" hint="關閉後，訪客看不到這個作品和裡面的內容" />

        <div className="actions">
          <button className="btn primary" disabled={busy}>{project ? '儲存' : '新增作品'}</button>
          <button type="button" className="btn" onClick={onClose}>取消</button>
          {project && project.kind !== 'journal' && <button type="button" className="btn danger-text" onClick={remove}>刪除作品</button>}
        </div>
      </form>
    </Dialog>
  )
}
