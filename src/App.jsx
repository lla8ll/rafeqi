import { isRetired, suiteTitle } from './modules/home/suite.js'
import SuitePreview from './modules/home/SuitePreview.jsx'
import Standalone from './modules/home/Standalone.jsx'
import { SuiteRunner } from './modules/unified/Cloud.jsx'
import { Suspense, lazy, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEnabledModules } from './core/modules.js'
import BottomNav from './components/BottomNav.jsx'
import QuickAdd from './components/QuickAdd.jsx'
import FirstSyncSheet from './components/FirstSyncSheet.jsx'
import AnnouncementBar from './components/AnnouncementBar.jsx'
const AdminPage = lazy(() => import('./modules/admin/AdminPage.jsx'))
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

export default function App({ appId }) {
  const modules = useEnabledModules().map(m=>suiteTitle(m)===m.title?m:{...m,title:suiteTitle(m)})
  const visible = modules.filter(m=>!isRetired(m))
  const [quickOpen, setQuickOpen] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [updateReady, setUpdateReady] = useState(null)
  const [online, setOnline] = useState(() => navigator.onLine !== false)
  useEffect(() => {
    const onUpdate = (e) => setUpdateReady(() => e.detail)
    const onOn = () => setOnline(true)
    const onOff = () => setOnline(false)
    window.addEventListener('rafeqi:update-available', onUpdate)
    window.addEventListener('online', onOn)
    window.addEventListener('offline', onOff)
    return () => { window.removeEventListener('rafeqi:update-available', onUpdate); window.removeEventListener('online', onOn); window.removeEventListener('offline', onOff) }
  }, [])
  useEffect(() => {
    const onError = (e) => setStorageError(e.detail || 'تعذّر الحفظ على الجهاز')
    window.addEventListener('rafeqi:storage-error', onError)
    return () => window.removeEventListener('rafeqi:storage-error', onError)
  }, [])
  return (
    <AuthProvider>
    <BrowserRouter basename={appId ? '/apps/'+appId : '/'}>
    {appId ? <Standalone modules={modules} id={appId}/> : <>
      <ScrollTop />
      <div className="min-h-full px-safe">
        <AnnouncementBar />
        <Suspense fallback={<PageFallback />}>
        <Routes>
          {modules.flatMap((m) =>
            m.routes.map((r) => <Route key={`${m.id}:${r.path}`} path={r.path} element={<ModuleErrorBoundary moduleId={m.id}><r.component module={m} /></ModuleErrorBoundary>} />),
          )}
          <Route path="/apps" element={<SuitePreview full tiles={modules} />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </div>
      <BottomNav modules={visible} onPlus={() => setQuickOpen(true)} />
      <QuickAdd open={quickOpen} onClose={() => setQuickOpen(false)} modules={visible} />

    </>}
      <SuiteRunner />
      <FirstSyncSheet />
      {!online && (
        <div className="fixed z-[1050] top-[calc(var(--safe-top)+10px)] inset-x-0 mx-auto w-fit rounded-full bg-ink text-white text-xs font-bold px-3 py-1.5 shadow-lg" role="status">غير متصل — بياناتك محفوظة على الجهاز</div>
      )}
      {updateReady && (
        <div className="fixed z-[1050] inset-x-4 bottom-[calc(var(--nav-h)+var(--safe-bottom)+14px)] mx-auto max-w-sm rounded-2xl bg-ink text-white shadow-xl px-4 py-3 flex items-center gap-3 fade-in" role="status">
          <p className="flex-1 text-sm font-bold">يتوفر تحديث جديد لرفيقي</p>
          <button type="button" className="shrink-0 rounded-xl bg-white text-ink text-sm font-extrabold px-3 py-1.5" onClick={() => updateReady()}>حدّث الآن</button>
          <button type="button" aria-label="إغلاق" className="shrink-0 text-white/70 font-bold px-1" onClick={() => setUpdateReady(null)}>✕</button>
        </div>
      )}
      <Toast message={storageError} onDone={() => setStorageError('')} />
    </BrowserRouter>
    </AuthProvider>
  )
}
