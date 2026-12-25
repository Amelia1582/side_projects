import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSite, useTable } from '../SiteContext.jsx'
import { Loading } from '../components/Fields.jsx'
import { Markdown } from '../components/Markdown.jsx'
import { ProjectForm } from '../components/ProjectForm.jsx'
import { LinksPage } from './LinksPage.jsx'
import { JournalPage } from './journal/JournalPage.jsx'

// 每一種作品類型對應一個畫面。想做全新的功能頁：
//   1. 寫一個新元件，例如 TimerPage.jsx
//   2. 在這裡加一行 timer: TimerPage
//   3. 在資料庫 projects.kind 的 check 條件加上 'timer'
const PAGES = { links: LinksPage, journal: JournalPage, page: ContentPage }

export function ProjectPage() {
  const { slug } = useParams()
  const { isOwner } = useSite()
  const { rows, error } = useTable('projects', { match: { slug } })
  const [editing, setEditing] = useState(false)
  const project = rows?.[0]

  useEffect(() => {
    if (project) document.title = project.name
  }, [project])

  if (!rows) return <div className="page"><Loading error={error} /></div>
  const Page = project && PAGES[project.kind]
  if (!Page) {
    return (
      <div className="page">
        <h1>找不到這個頁面</h1>
        <p>它可能已經移除，或設為不公開。</p>
        <Link className="btn" to="/">回首頁</Link>
      </div>
    )
  }
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{project.name}</h1>
          {project.description && <p className="intro">{project.description}</p>}
        </div>
        {isOwner && <button type="button" className="btn" onClick={() => setEditing(true)}>{project.kind === 'page' ? '編輯內容' : '編輯標題與圖示'}</button>}
      </div>
      <Page project={project} />
      {editing && <ProjectForm project={project} onClose={() => setEditing(false)} />}
    </div>
  )
}

function ContentPage({ project }) {
  return project.content ? <Markdown source={project.content} /> : <p className="notice">這一頁還沒有內容。</p>
}
