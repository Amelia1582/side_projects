import { Plus } from 'lucide-react'
import { ProjectLink } from './ProjectLink.jsx'
import { ProjectIcon } from './ProjectIcon.jsx'

// 首頁的晶圓圖：每個作品是一顆晶粒，從圓心往外排，空的晶粒留給下一個作品。

// 算出 n × n 格子裡完整落在圓內的格子，依離圓心的距離排序
function diesFor(n) {
  const half = (n - 1) / 2
  const radius = n / 2 + 0.45
  const dies = []
  for (let y = -half; y <= half; y++) {
    for (let x = -half; x <= half; x++) {
      if (Math.hypot(Math.abs(x) + 0.5, Math.abs(y) + 0.5) <= radius) dies.push({ x, y })
    }
  }
  return dies.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y) || a.y - b.y || a.x - b.x)
}

export function Wafer({ projects, onAdd }) {
  const n = [5, 7, 9].find((size) => diesFor(size).length > projects.length) ?? 9
  const dies = diesFor(n)
  const pitch = 100 / (n + 0.9) // 每一格佔晶圓直徑的百分比
  const lines = Array.from({ length: n + 3 }, (_, i) => 50 + (i - (n + 2) / 2) * pitch)
  const place = ({ x, y }) => ({ left: `${50 + (x - 0.5) * pitch}%`, top: `${50 + (y - 0.5) * pitch}%`, width: `${pitch}%`, height: `${pitch}%` })
  const shown = projects.slice(0, dies.length)
  const next = dies[shown.length]

  return (
    <div className="wafer">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <clipPath id="wafer-edge">
            <circle cx="50" cy="50" r="48.6" />
          </clipPath>
        </defs>
        {/* 底部的小缺口是真實晶圓用來定位方向的 notch */}
        <path className="wafer-disc" d="M 48.6 99.98 A 50 50 0 1 1 51.4 99.98 L 50 97.6 Z" />
        <g clipPath="url(#wafer-edge)" className="wafer-lines">
          {lines.map((p) => (
            <path key={p} d={`M ${p} 0 V 100 M 0 ${p} H 100`} />
          ))}
        </g>
      </svg>
      {shown.map((project, i) => (
        <ProjectLink key={project.id} project={project} className="die" style={place(dies[i])} aria-label={project.name} title={project.name}>
          <span className={project.is_public ? 'die-face' : 'die-face is-private'}>
            <ProjectIcon icon={project.icon} color={project.color} />
          </span>
        </ProjectLink>
      ))}
      {onAdd && next && (
        <button type="button" className="die die-add" style={place(next)} onClick={onAdd} aria-label="新增作品" title="新增作品">
          <span className="die-face">
            <Plus aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  )
}
