import { HashRouter, Link, Route, Routes } from 'react-router-dom'
import { SiteProvider } from './SiteContext.jsx'
import { Layout } from './components/Layout.jsx'
import { Home } from './pages/Home.jsx'
import { Login } from './pages/Login.jsx'
import { ProjectPage } from './pages/ProjectPage.jsx'
import { ReportView } from './pages/ReportView.jsx'

// HashRouter：網址長得像 .../#/p/links。GitHub Pages 這類靜態主機不用額外設定就能重新整理。
export function App() {
  return (
    <SiteProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="login" element={<Login />} />
            <Route path="p/:slug/*" element={<ProjectPage />} />
            <Route path="report/:id" element={<ReportView />} />
            <Route path="*" element={<div className="page"><h1>找不到這個頁面</h1><Link className="btn" to="/">回首頁</Link></div>} />
          </Route>
        </Routes>
      </HashRouter>
    </SiteProvider>
  )
}
