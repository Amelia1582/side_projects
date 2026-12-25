import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { useSite, useTable } from '../SiteContext.jsx'
import { Loading } from '../components/Fields.jsx'
import { Markdown } from '../components/Markdown.jsx'
import { formatPeriod, toKey } from '../lib/dates.js'

// 給主管看的成果頁：只有內容，可以直接列印或存成 PDF
export function ReportView() {
  const { id } = useParams()
  const { store, isOwner } = useSite()
  const { rows, error } = useTable('reports', { match: { id } })
  const { rows: projects } = useTable('projects', { match: { kind: 'journal' } })
  const report = rows?.[0]
  const journal = projects?.[0]

  useEffect(() => {
    if (report) document.title = report.title
  }, [report])

  if (!rows) return <div className="page"><Loading error={error} /></div>
  if (!report) {
    return (
      <div className="page">
        <h1>找不到這份成果</h1>
        <p>它可能已經移除，或設為不公開。</p>
        <Link className="btn" to="/">回首頁</Link>
      </div>
    )
  }
  return (
    <article className="page report">
      <header>
        <h1>{report.title}</h1>
        <p className="report-meta">
          {report.period_start && <span>期間 {formatPeriod(report.period_start, report.period_end)}</span>}
          <span>更新於 {toKey(new Date(report.updated_at)).replaceAll('-', '/')}</span>
          {!report.is_public && <span className="badge">不公開</span>}
        </p>
      </header>
      <Markdown source={report.content} />
      <div className="actions no-print">
        {store.mode === 'live' && <button type="button" className="btn" onClick={() => window.print()}><Printer aria-hidden="true" />列印或存成 PDF</button>}
        {isOwner && journal && <Link className="btn" to={`/p/${journal.slug}/reports/${report.id}`}>編輯</Link>}
        {journal && <Link className="btn" to={`/p/${journal.slug}`}>其他成果與 KPI</Link>}
      </div>
    </article>
  )
}
