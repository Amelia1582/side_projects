import { Box } from 'lucide-react'
import { ICONS } from '../lib/icons.js'

// icon 有三種：'lucide:名稱'（內建）、'data:image/...'（上傳的圖）、其他文字（emoji 或一兩個字）
export function ProjectIcon({ icon, color }) {
  if (icon?.startsWith('data:image/')) return <img className="picon" src={icon} alt="" />
  if (icon?.startsWith('lucide:')) {
    const Icon = ICONS[icon.slice(7)] ?? Box
    return <Icon className="picon" color={color} strokeWidth={1.75} aria-hidden="true" />
  }
  return (
    <span className="picon picon-text" style={{ color }} aria-hidden="true">
      {icon}
    </span>
  )
}
