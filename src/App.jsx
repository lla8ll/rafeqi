import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEnabledModules } from './core/modules.js'
import BottomNav from './components/BottomNav.jsx'
import QuickAdd from './components/QuickAdd.jsx'
import FirstSyncSheet from './components/FirstSyncSheet.jsx'
import ModuleErrorBoundary from './components/ModuleErrorBoundary.jsx'
import { AuthProvider } from './core/auth.jsx'
import { useEffect } from 'react'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  const modules = useEnabledModules()
  const [quickOpen, setQuickOpen] = useState(false)
  return (
    <AuthProvider>
    <BrowserRouter>
      <ScrollTop />
      <div className="min-h-full px-safe">
        <Routes>
          {modules.flatMap((m) =>
            m.routes.map((r) => <Route key={`${m.id}:${r.path}`} path={r.path} element={<ModuleErrorBoundary moduleId={m.id}><r.component module={m} /></ModuleErrorBoundary>} />),
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <BottomNav modules={modules} onPlus={() => setQuickOpen(true)} />
      <QuickAdd open={quickOpen} onClose={() => setQuickOpen(false)} modules={modules} />
      <FirstSyncSheet />
    </BrowserRouter>
    </AuthProvider>
  )
}
