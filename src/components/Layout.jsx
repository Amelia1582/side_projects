import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useSite, useTable } from '../SiteContext.jsx'
import { clearAllDrafts } from '../lib/useDraft.js'
import { ConfirmDialog } from './Dialog.jsx'
import { ProjectIcon } from './ProjectIcon.jsx'
import { ProjectLink } from './ProjectLink.jsx'

export function Layout() {
  const { store, isOwner, ready, toast, question, answer, notify } = useSite()
  const { rows: settings } = useTable('site_settings')
  const { rows: projects = [] } = useTable('projects', { order: ['position'] })
  const { pathname } = useLocation()
  const title = settings?.[0]?.title ?? 'Side Projects'
  const isHome = pathname === '/'
  const isDemo = store.mode === 'demo'

  // 大括號不能省：新版瀏覽器的 scrollTo 會回傳 Promise，React 會誤以為那是清理函式
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  async function signOut() {
    await store.signOut()
    clearAllDrafts()
    notify('已登出')
  }

  return (
    <div className={isHome ? 'site is-home' : 'site'}>
      {isDemo && (
        <div className="demo-bar">
          <span>示範模式：範例內容為虛構，修改只存在你的瀏覽器。</span>
          <button type="button" onClick={() => (isOwner ? store.signOut() : store.signIn())}>
            {isOwner ? '改用訪客身分看' : '改用擁有者身分看'}
          </button>
        </div>
      )}
      <header className="topbar">
        <Link to="/" className="site-name">{title}</Link>
        {!isHome && (
          <nav aria-label="切換作品" className="switcher">
            {projects.map((project) =>
              project.kind === 'external' ? (
                <ProjectLink key={project.id} project={project} aria-label={project.name} title={project.name}><ProjectIcon icon={project.icon} color={project.color} /></ProjectLink>
              ) : (
                <NavLink key={project.id} to={`/p/${project.slug}`} aria-label={project.name} title={project.name}><ProjectIcon icon={project.icon} color={project.color} /></NavLink>
              ),
            )}
          </nav>
        )}
        {ready && !isDemo && (isOwner ? <button type="button" className="text-btn" onClick={signOut}>登出</button> : <Link className="text-btn" to="/login">擁有者登入</Link>)}
      </header>
      <main><Outlet /></main>
      {question && <ConfirmDialog question={question} answer={answer} />}
      <div className="toast-area" role="status">{toast && <div className={toast.isError ? 'toast error' : 'toast'}>{toast.text}</div>}</div>
    </div>
  )
}
