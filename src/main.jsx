import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'
import { seedDemoData } from './core/modules.js'

seedDemoData()
// اطلب تخزينًا دائمًا حتى لا يحذف المتصفح بيانات التطبيق عند ضغط المساحة
navigator.storage?.persist?.().catch(() => {})
// علامة إصدار مخطط البيانات — أساس أي ترحيل مستقبلي
try { if (!localStorage.getItem('yawmi:core:schemaVersion')) localStorage.setItem('yawmi:core:schemaVersion', '1') } catch { /* ignore */ }
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    // لا تحديث مفاجئ أثناء الإدخال: نعرض شريطًا والمستخدم يختار وقت التحديث
    window.dispatchEvent(new CustomEvent('rafeqi:update-available', { detail: () => updateSW(true) }))
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
