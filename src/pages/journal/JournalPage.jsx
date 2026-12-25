import { NavLink, Route, Routes } from 'react-router-dom'
import { useSite } from '../../SiteContext.jsx'
import { KpiTab } from './KpiTab.jsx'
import { LogTab } from './LogTab.jsx'
import { PublicJournal } from './PublicJournal.jsx'
import { ReportEditor } from './ReportEditor.jsx'
import { ReportsTab } from './ReportsTab.jsx'
import { SkillsTab } from './SkillsTab.jsx'

const TABS = [
  { path: '', label: '寫日誌' },
  { path: 'reports', label: '整理成果' },
  { path: 'kpi', label: 'KPI' },
  { path: 'skills', label: 'Skill' },
  { path: 'public', label: '訪客畫面' },
]

export function JournalPage({ project }) {
  const { isOwner, ready } = useSite()
  if (!ready) return null
  if (!isOwner) return <PublicJournal />
  const base = `/p/${project.slug}`
  return (
    <>
      <nav className="tabs" aria-label="工作日誌功能">
        {TABS.map((tab) => <NavLink key={tab.path} to={tab.path ? `${base}/${tab.path}` : base} end={tab.path === ''}>{tab.label}</NavLink>)}
      </nav>
      {!project.is_public && <p className="notice">這個作品目前不公開，所以下面標示為公開的成果和 KPI，訪客也看不到。</p>}
      <Routes>
        <Route index element={<LogTab />} />
        <Route path="reports" element={<ReportsTab base={base} />} />
        <Route path="reports/:id" element={<ReportEditor base={base} />} />
        <Route path="kpi" element={<KpiTab />} />
        <Route path="skills" element={<SkillsTab />} />
        <Route path="public" element={<PublicJournal />} />
      </Routes>
    </>
  )
}
