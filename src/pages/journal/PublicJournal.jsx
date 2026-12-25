import { Link } from 'react-router-dom'
import { useTable } from '../../SiteContext.jsx'
import { Loading } from '../../components/Fields.jsx'
import { KpiBar } from '../../components/KpiBar.jsx'
import { formatDay, formatPeriod } from '../../lib/dates.js'

const PUBLIC = { is_public: true }

// 訪客看到的畫面。擁有者也能在「訪客畫面」分頁預覽。
export function PublicJournal() {
  const { rows: kpis, error } = useTable('kpis', { match: PUBLIC, order: ['position', 'created_at'] })
  const { rows: reports } = useTable('reports', { match: PUBLIC, order: ['-period_end', '-created_at'] })
  const { rows: entries } = useTable('journal_entries', { match: PUBLIC, order: ['-entry_date'] })
  if (!kpis || !reports || !entries) return <Loading error={error} />
  if (kpis.length + reports.length + entries.length === 0) return <p className="notice">目前沒有公開的成果。</p>

  return (
    <div className="public-journal">
      {reports.length > 0 && (
        <section>
          <h2>工作成果</h2>
          <ul className="rows">
            {reports.map((r) => <li key={r.id}><Link to={`/report/${r.id}`}><strong>{r.title}</strong><span>{formatPeriod(r.period_start, r.period_end)}</span></Link></li>)}
          </ul>
        </section>
      )}
      {kpis.length > 0 && (
        <section>
          <h2>KPI 進度</h2>
          <ul className="kpis">{kpis.map((kpi) => <KpiBar key={kpi.id} kpi={kpi} />)}</ul>
        </section>
      )}
      {entries.length > 0 && (
        <section>
          <h2>工作日誌</h2>
          <ul className="public-logs">{entries.map((e) => <li key={e.id}><h3>{formatDay(e.entry_date)}</h3><p>{e.content}</p></li>)}</ul>
        </section>
      )}
    </div>
  )
}
