import { Link } from 'react-router-dom'

// 站內作品切換頁面，外部作品開新分頁
export function ProjectLink({ project, ...props }) {
  if (project.kind === 'external') return <a href={project.url} target="_blank" rel="noopener noreferrer" {...props} />
  return <Link to={`/p/${project.slug}`} {...props} />
}
