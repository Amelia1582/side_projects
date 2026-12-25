import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Search } from 'lucide-react'
import { useSite, useTable } from '../SiteContext.jsx'
import { Dialog } from '../components/Dialog.jsx'
import { Field, Loading, Toggle } from '../components/Fields.jsx'
import { hostOf, looksInternal, normalizeUrl, parseLinkLines } from '../lib/links.js'
import { swapPosition } from '../lib/position.js'

export function LinksPage({ project }) {
  const { isOwner, run } = useSite()
  const { rows: groups, error } = useTable('link_groups', { match: { project_id: project.id }, order: ['position', 'created_at'] })
  const { rows: allLinks } = useTable('links', { order: ['position', 'created_at'] })
  const [keyword, setKeyword] = useState('')
  const [dialog, setDialog] = useState(null) // { type: 'group' | 'link' | 'batch', ... }
  const searchRef = useRef()
  const listRef = useRef()

  // 按「/」直接跳到搜尋框
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const sections = useMemo(() => {
    const words = keyword.toLowerCase().split(/\s+/).filter(Boolean)
    return (groups ?? []).map((group) => {
      const links = (allLinks ?? []).filter((l) => l.group_id === group.id)
      const found = links.filter((l) => words.every((w) => `${group.title} ${l.name} ${l.url} ${l.note}`.toLowerCase().includes(w)))
      return { group, links, found }
    })
  }, [groups, allLinks, keyword])

  if (!groups || !allLinks) return <Loading error={error} />
  const searching = keyword.trim() !== ''
  const visible = searching ? sections.filter((s) => s.found.length > 0) : sections

  function openFirst(event) {
    event.preventDefault()
    if (searching) listRef.current?.querySelector('a[data-link]')?.click()
  }
  const move = (table, list, i, step) => run((store) => swapPosition(store, table, list[i], list[i + step]), { tables: [table] })

  return (
    <>
      <form className="search" role="search" onSubmit={openFirst}>
        <Search aria-hidden="true" />
        <input ref={searchRef} type="search" value={keyword} onChange={(e) => setKeyword(e.target.value)} aria-label="搜尋連結" placeholder="搜尋名稱、網址或備註，按 Enter 開啟第一個" enterKeyHint="go" />
      </form>
      {isOwner && (
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => setDialog({ type: 'group' })}>新增分類標題</button>
          {groups.length > 0 && <button type="button" className="btn" onClick={() => setDialog({ type: 'batch' })}>批次貼上連結</button>}
        </div>
      )}
      {groups.length === 0 && <p className="notice">{isOwner ? '先新增一個分類標題，例如「開發工具」，再把連結放進去。' : '目前沒有公開的連結。'}</p>}
      {searching && visible.length === 0 && <p className="notice">沒有符合「{keyword}」的連結。</p>}

      <div className="link-groups" ref={listRef}>
        {visible.map(({ group, links, found }) => {
          const g = groups.indexOf(group)
          return (
            <section key={group.id}>
              <div className="group-head">
                <h2>{group.title}{!group.is_public && <span className="badge">不公開</span>}</h2>
                {isOwner && !searching && (
                  <span className="row-tools">
                    <button type="button" className="icon-btn" aria-label={`${group.title} 往前移`} disabled={g === 0} onClick={() => move('link_groups', groups, g, -1)}><ArrowUp /></button>
                    <button type="button" className="icon-btn" aria-label={`${group.title} 往後移`} disabled={g === groups.length - 1} onClick={() => move('link_groups', groups, g, 1)}><ArrowDown /></button>
                    <button type="button" className="icon-btn" aria-label={`編輯分類 ${group.title}`} onClick={() => setDialog({ type: 'group', group })}><Pencil /></button>
                  </span>
                )}
              </div>
              <ul>
                {found.map((link) => {
                  const i = links.indexOf(link)
                  return (
                    <li key={link.id}>
                      <a data-link href={link.url} target="_blank" rel="noopener noreferrer">
                        <strong>{link.name}{!link.is_public && <span className="badge">不公開</span>}</strong>
                        <span>{link.note || hostOf(link.url)}</span>
                      </a>
                      {isOwner && !searching && (
                        <span className="row-tools">
                          <button type="button" className="icon-btn" aria-label={`${link.name} 上移`} disabled={i === 0} onClick={() => move('links', links, i, -1)}><ArrowUp /></button>
                          <button type="button" className="icon-btn" aria-label={`${link.name} 下移`} disabled={i === links.length - 1} onClick={() => move('links', links, i, 1)}><ArrowDown /></button>
                          <button type="button" className="icon-btn" aria-label={`編輯 ${link.name}`} onClick={() => setDialog({ type: 'link', link })}><Pencil /></button>
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
              {links.length === 0 && <p className="notice">這個分類還沒有連結。</p>}
              {isOwner && !searching && <button type="button" className="text-btn" onClick={() => setDialog({ type: 'link', groupId: group.id })}>新增連結</button>}
            </section>
          )
        })}
      </div>

      {dialog?.type === 'group' && <GroupForm project={project} group={dialog.group} nextPosition={(groups.at(-1)?.position ?? 0) + 1} onClose={() => setDialog(null)} />}
      {dialog?.type === 'link' && <LinkForm link={dialog.link} groupId={dialog.groupId} groups={groups} allLinks={allLinks} onClose={() => setDialog(null)} />}
      {dialog?.type === 'batch' && <BatchForm groups={groups} allLinks={allLinks} onClose={() => setDialog(null)} />}
    </>
  )
}

const nextPositionIn = (allLinks, groupId) => Math.max(0, ...allLinks.filter((l) => l.group_id === groupId).map((l) => l.position)) + 1

function GroupForm({ project, group, nextPosition, onClose }) {
  const { run, confirm } = useSite()
  const [title, setTitle] = useState(group?.title ?? '')
  const [isPublic, setIsPublic] = useState(group?.is_public ?? true)

  async function submit(event) {
    event.preventDefault()
    const row = { title: title.trim(), is_public: isPublic }
    const ok = await run(
      (store) => (group ? store.update('link_groups', group.id, row) : store.insert('link_groups', { ...row, project_id: project.id, position: nextPosition })),
      { done: group ? '已儲存' : '已新增分類', tables: ['link_groups', 'links'] },
    )
    if (ok) onClose()
  }
  async function remove() {
    const yes = await confirm({ title: `刪除「${group.title}」？`, body: '這個分類裡的連結會一起刪除，無法復原。', action: '刪除分類' })
    if (yes && (await run((store) => store.remove('link_groups', group.id), { done: '已刪除', tables: ['link_groups', 'links'] }))) onClose()
  }

  return (
    <Dialog title={group ? '編輯分類' : '新增分類標題'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="標題">{(id) => <input id={id} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} required autoFocus />}</Field>
        <Toggle checked={isPublic} onChange={setIsPublic} label="公開" hint="關閉後，訪客看不到這個分類和裡面的連結" />
        <div className="actions">
          <button className="btn primary">{group ? '儲存' : '新增分類'}</button>
          <button type="button" className="btn" onClick={onClose}>取消</button>
          {group && <button type="button" className="btn danger-text" onClick={remove}>刪除分類</button>}
        </div>
      </form>
    </Dialog>
  )
}

function LinkForm({ link, groupId, groups, allLinks, onClose }) {
  const { run, notify } = useSite()
  const [form, setForm] = useState(link ?? { group_id: groupId, name: '', url: '', note: '', is_public: true })
  const [touchedPublic, setTouchedPublic] = useState(Boolean(link))
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const internal = looksInternal(normalizeUrl(form.url) ?? '')

  function setUrl(url) {
    // 內網網址預設不公開，避免把公司主機位置放到公開網頁上
    set(touchedPublic ? { url } : { url, is_public: !looksInternal(normalizeUrl(url) ?? '') })
  }
  async function submit(event) {
    event.preventDefault()
    const url = normalizeUrl(form.url)
    if (!url) return notify('請輸入正確的網址，例如 https://example.com', true)
    const row = { group_id: form.group_id, name: form.name.trim() || hostOf(url), url, note: form.note.trim(), is_public: form.is_public }
    if (!link || link.group_id !== form.group_id) row.position = nextPositionIn(allLinks, form.group_id)
    const ok = await run((store) => (link ? store.update('links', link.id, row) : store.insert('links', row)), { done: link ? '已儲存' : '已新增連結', tables: ['links'] })
    if (ok) onClose()
  }
  async function remove() {
    if (await run((store) => store.remove('links', link.id), { done: '已刪除', tables: ['links'] })) onClose()
  }

  return (
    <Dialog title={link ? '編輯連結' : '新增連結'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="網址">{(id) => <input id={id} value={form.url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://" required autoFocus />}</Field>
        <Field label="連結名稱" hint="留空會用網址當名稱">{(id) => <input id={id} value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} />}</Field>
        <Field label="備註">{(id) => <input id={id} value={form.note} onChange={(e) => set({ note: e.target.value })} maxLength={300} />}</Field>
        <Field label="分類">
          {(id) => (
            <select id={id} value={form.group_id} onChange={(e) => set({ group_id: e.target.value })}>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          )}
        </Field>
        <Toggle checked={form.is_public} onChange={(is_public) => { setTouchedPublic(true); set({ is_public }) }} label="公開" hint={internal ? '這看起來是公司內網網址，建議不要公開' : '關閉後只有你登入時看得到'} />
        <div className="actions">
          <button className="btn primary">{link ? '儲存' : '新增連結'}</button>
          <button type="button" className="btn" onClick={onClose}>取消</button>
          {link && <button type="button" className="btn danger-text" onClick={remove}>刪除連結</button>}
        </div>
      </form>
    </Dialog>
  )
}

function BatchForm({ groups, allLinks, onClose }) {
  const { run, notify } = useSite()
  const [groupId, setGroupId] = useState(groups[0].id)
  const [text, setText] = useState('')
  const { links, skipped } = useMemo(() => parseLinkLines(text), [text])

  async function submit(event) {
    event.preventDefault()
    if (links.length === 0) return notify('沒有找到網址，請每行貼一個。', true)
    const start = nextPositionIn(allLinks, groupId)
    const rows = links.map((l, i) => ({ ...l, group_id: groupId, position: start + i, is_public: !looksInternal(l.url) }))
    if (await run((store) => store.insert('links', rows), { done: `已新增 ${rows.length} 個連結`, tables: ['links'] })) onClose()
  }

  return (
    <Dialog title="批次貼上連結" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="每行一個，格式為「名稱 網址」" hint="公司內網網址會自動設為不公開">
          {(id) => <textarea id={id} rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'GitHub https://github.com\nReact 教學 https://react.dev/learn'} autoFocus />}
        </Field>
        <Field label="放到分類">
          {(id) => <select id={id} value={groupId} onChange={(e) => setGroupId(e.target.value)}>{groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select>}
        </Field>
        {skipped.length > 0 && <p className="notice error">有 {skipped.length} 行找不到網址，會略過：{skipped[0]}</p>}
        <div className="actions">
          <button className="btn primary">新增 {links.length} 個連結</button>
          <button type="button" className="btn" onClick={onClose}>取消</button>
        </div>
      </form>
    </Dialog>
  )
}
