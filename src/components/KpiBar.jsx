const number = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 })

export function KpiBar({ kpi, children }) {
  const rate = Math.round((Number(kpi.current) / Number(kpi.target)) * 100)
  return (
    <li className="kpi">
      <div className="kpi-head">
        <strong>{kpi.name}</strong>
        <span className="kpi-rate">{rate}%</span>
      </div>
      <div className="bar" role="img" aria-label={`達成率 ${rate}%`}><span style={{ width: `${Math.min(rate, 100)}%` }} /></div>
      <p className="hint">
        目前 {number.format(kpi.current)}{kpi.unit}，目標 {number.format(kpi.target)}{kpi.unit}
        {kpi.due_date && `，期限 ${kpi.due_date.replaceAll('-', '/')}`}
        {kpi.note && <><br />{kpi.note}</>}
      </p>
      {children}
    </li>
  )
}
