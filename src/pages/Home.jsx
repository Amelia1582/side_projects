import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Pencil } from 'lucide-react'
import { useSite, useTable } from '../SiteContext.jsx'
import { Dialog } from '../components/Dialog.jsx'
import { Field, Loading } from '../components/Fields.jsx'
import { ProjectForm } from '../components/ProjectForm.jsx'
import { ProjectIcon } from '../components/ProjectIcon.jsx'
import { ProjectLink } from '../components/ProjectLink.jsx'
import { Wafer } from '../components/Wafer.jsx'
import { swapPosition } from '../lib/position.js'
import { today } from '../lib/dates.js'

export function Home() {
  const { isOwner, run } = useSite()
  const { rows: settings } = useTable('site_settings')
  const { rows: projects, error } = useTable('projects', { order: ['position'] })
  const [editing, setEditing] = useState(null) // 'new' | 作品 | null
  const [settingsOpen, setSettingsOpen] = useState(false)
  const site = settings?.[0]

  useEffect(() => {
    if (site) document.title = site.title
  }, [site])

  const move = (i, step) => run((store) => swapPosition(store, 'projects', projects[i], projects[i + step]), { tables: ['projects'] })

  return (
    <div className="home">
      <div className="home-text">
        <h1>{site?.title ?? ' '}</h1>
        {site?.intro && <p className="intro">{site.intro}</p>}
      </div>
      <div className="home-wafer">
        <Wafer projects={projects ?? []} onAdd={isOwner ? () => setEditing('new') : null} />
      </div>
      <div className="home-list">
        {!projects && <Loading error={error} />}
        {projects?.length === 0 && <p className="notice">{isOwner ? '還沒有作品。點晶圓上的加號，新增第一個。' : '目前沒有公開的作品。'}</p>}
        <ul>
          {projects?.map((project, i) => (
            <li key={project.id}>
              <ProjectLink project={project} className="project-row">
                <span className="project-icon"><ProjectIcon icon={project.icon} color={project.color} /></span>
                <span className="project-text">
                  <strong>
                    {project.name}
                    {project.kind === 'external' && <ExternalLink className="inline-icon" aria-label="開新分頁" />}
                    {!project.is_public && <span className="badge">不公開</span>}
                  </strong>
                  <span>{project.description}</span>
                </span>
              </ProjectLink>
              {isOwner && (
                <span className="row-tools">
                  <button type="button" className="icon-btn" aria-label={`${project.name} 上移`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
                  <button type="button" className="icon-btn" aria-label={`${project.name} 下移`} disabled={i === projects.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button>
                  <button type="button" className="icon-btn" aria-label={`編輯 ${project.name}`} onClick={() => setEditing(project)}><Pencil /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {isOwner && (
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => setEditing('new')}>新增作品</button>
            <button type="button" className="btn" onClick={() => setSettingsOpen(true)}>網站設定與備份</button>
          </div>
        )}
      </div>
      {editing && (
        <ProjectForm project={editing === 'new' ? null : editing} nextPosition={(projects?.at(-1)?.position ?? 0) + 1} onClose={() => setEditing(null)} />
      )}
      {settingsOpen && site && <SettingsDialog site={site} onClose={() => setSettingsOpen(false)} />}
    </div>
  )
}

const BACKUP_TABLES = ['site_settings', 'projects', 'link_groups', 'links', 'journal_entries', 'kpis', 'skills', 'reports']

function SettingsDialog({ site, onClose }) {
  const { store, run, notify } = useSite()
  const [title, setTitle] = useState(site.title)
  const [intro, setIntro] = useState(site.intro)

  async function submit(event) {
    event.preventDefault()
    if (await run((s) => s.update('site_settings', 1, { title: title.trim(), intro: intro.trim() }), { done: '已儲存', tables: ['site_settings'] })) onClose()
  }

  async function backup() {
    try {
      const tables = await Promise.all(BACKUP_TABLES.map((table) => store.list(table)))
      const data = Object.fromEntries(BACKUP_TABLES.map((table, i) => [table, tables[i]]))
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      Object.assign(document.createElement('a'), { href: url, download: `side-projects-backup-${today()}.json` }).click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch (error) {
      notify(error.message, true)
    }
  }

  return (
    <Dialog title="網站設定與備份" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="網站標題">{(id) => <input id={id} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} required />}</Field>
        <Field label="簡介">{(id) => <textarea id={id} rows={3} value={intro} onChange={(e) => setIntro(e.target.value)} maxLength={300} />}</Field>
        <div className="actions">
          <button className="btn primary">儲存</button>
          <button type="button" className="btn" onClick={onClose}>取消</button>
        </div>
      </form>
      {store.mode === 'live' && (
        <div className="backup">
          <p>免費方案沒有自動備份，建議每個月下載一次。檔案包含不公開的日誌，請自己保管。</p>
          <button type="button" className="btn" onClick={backup}>下載全部資料（JSON）</button>
        </div>
      )}
    </Dialog>
  )
}
