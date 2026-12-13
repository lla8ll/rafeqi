import { Suspense, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEnabledModules } from './core/modules.js'
import BottomNav from './components/BottomNav.jsx'
import QuickAdd from './components/QuickAdd.jsx'
import FirstSyncSheet from './components/FirstSyncSheet.jsx'
import ModuleErrorBoundary from './components/ModuleErrorBoundary.jsx'
import { Toast } from './components/ui.jsx'
import { AuthProvider } from './core/auth.jsx'
import { useEffect } from 'react'

function PageFallback() {
  return (
    <div className="px-4 pt-10 max-w-md mx-auto" role="status" aria-label="جارٍ التحميل">
      <div className="h-8 w-40 rounded-xl bg-sand-100 animate-pulse mb-4" />
      <div className="h-32 rounded-3xl bg-sand-100 animate-pulse mb-3" />
      <div className="h-32 rounded-3xl bg-sand-100 animate-pulse" />
    </div>
  )
}

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  const modules = useEnabledModules()
  const [quickOpen, setQuickOpen] = useState(false)
  const [storageError, setStorageError] = useState('')
  useEffect(() => {
    const onError = (e) => setStorageError(e.detail || 'تعذّر الحفظ على الجهاز')
    window.addEventListener('yawmi:storage-error', onError)
    return () => window.removeEventListener('yawmi:storage-error', onError)
  }, [])
  return (
    <AuthProvider>
    <BrowserRouter>
      <ScrollTop />
      <div className="min-h-full px-safe">
        <Suspense fallback={<PageFallback />}>
        <Routes>
          {modules.flatMap((m) =>
            m.routes.map((r) => <Route key={`${m.id}:${r.path}`} path={r.path} element={<ModuleErrorBoundary moduleId={m.id}><r.component module={m} /></ModuleErrorBoundary>} />),
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </div>
      <BottomNav modules={modules} onPlus={() => setQuickOpen(true)} />
      <QuickAdd open={quickOpen} onClose={() => setQuickOpen(false)} modules={modules} />
      <FirstSyncSheet />
      <Toast message={storageError} onDone={() => setStorageError('')} />
    </BrowserRouter>
    </AuthProvider>
  )
}
