import { seedCenters } from './centers/trial.js'
import { suiteGroups, installationName } from './modules/home/suite.js'
import { allAppKeys } from './core/storage.js'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'
import { seedDemoData, allModules } from './core/modules.js'
import { migrateAllIndexedDb } from './core/migrateIdentity.js'
import { initTheme } from './core/theme.js'

initTheme()
const appId = location.pathname.match(/^\/apps\/([a-z]+)(?:\/|$)/)?.[1]
// A first launch from an installed app can precede the original home page.
if (__CENTERS_TRIAL__) {
  if (!allAppKeys().some(k=>!k.startsWith('rafeqi:core:'))) seedCenters()
} else if (!appId && !/^\/(family|goals)\/?$/.test(location.pathname)) {
  try {
    if (!allAppKeys().some(k=>!k.startsWith('rafeqi:core:'))) seedDemoData()
  } catch { console.warn('تعذر التحقق من البيانات المحلية') }
}
if (appId) {
  // Deep links and offline navigation can be served the shared shell.
  const app = suiteGroups(allModules).find(m => m.id === appId && !m.href)
  if (app) {
    document.title = installationName(app)
    document.querySelector('link[rel="manifest"]')?.setAttribute('href','/apps/'+appId+'/manifest.webmanifest')
    document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href','/apps/'+appId+'/192.png')
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content',app.title)
  }
}
// ترحيل قواعد IndexedDB من الاسم القديم في الخلفية (النسخ قبل الحذف، دون الكتابة فوق موجود)
migrateAllIndexedDb().catch(() => {})
// اطلب تخزينًا دائمًا حتى لا يحذف المتصفح بيانات التطبيق عند ضغط المساحة
navigator.storage?.persist?.().catch(() => {})
// علامة إصدار مخطط البيانات — أساس أي ترحيل مستقبلي
try { localStorage.setItem('rafeqi:core:schemaVersion', '2') } catch { /* ignore */ }
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    // لا تحديث مفاجئ أثناء الإدخال: نعرض شريطًا والمستخدم يختار وقت التحديث
    window.dispatchEvent(new CustomEvent('rafeqi:update-available', { detail: () => updateSW(true) }))
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App appId={appId} />
  </StrictMode>,
)
