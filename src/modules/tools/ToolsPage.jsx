import { lazy, Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Wrench, ImageDown, FileStack, QrCode, CalendarRange, LetterText, KeyRound, ShieldCheck,
} from 'lucide-react'
import { Page, Card, Toast, cx } from '../../components/ui.jsx'
import { useStore } from '../../core/storage.js'

// كل أداة حزمة مستقلة تُحمَّل كسولًا عند فتحها فقط — لا تُثقل بقية رفيقي.
const ImageTool = lazy(() => import('./tools/ImageTool.jsx'))
const PdfTool = lazy(() => import('./tools/PdfTool.jsx'))
const QrTool = lazy(() => import('./tools/QrTool.jsx'))
const DateTool = lazy(() => import('./tools/DateTool.jsx'))
const TextTool = lazy(() => import('./tools/TextTool.jsx'))
const PasswordTool = lazy(() => import('./tools/PasswordTool.jsx'))

export const TOOLS = [
  { id: 'image', label: 'ضغط الصور', desc: 'ضغط وتغيير مقاس وتحويل صيغة', icon: ImageDown, component: ImageTool },
  { id: 'pdf', label: 'صور إلى PDF', desc: 'ترتيب الصور ومقاس الصفحة', icon: FileStack, component: PdfTool },
  { id: 'qr', label: 'رمز QR', desc: 'رابط أو نص أو بيانات اتصال', icon: QrCode, component: QrTool },
  { id: 'date', label: 'هجري / ميلادي', desc: 'تحويل وتقويم شهري', icon: CalendarRange, component: DateTool },
  { id: 'text', label: 'عدّاد النصوص', desc: 'كلمات وأسطر وفرز وإزالة تكرار', icon: LetterText, component: TextTool },
  { id: 'password', label: 'كلمات المرور', desc: 'توليد قوي ونسخ فوري', icon: KeyRound, component: PasswordTool },
]

export default function ToolsPage() {
  const [params, setParams] = useSearchParams()
  // تفضيلات بسيطة فقط (آخر أداة وإعداداتها) — لا محتوى ولا ملفات ولا كلمات مرور
  const [prefs, setPrefsRaw] = useStore('tools', 'prefs', {})
  const [toast, setToast] = useState('')
  const setPrefs = (patch) => setPrefsRaw((cur) => ({ ...(cur || {}), ...patch }))

  const requested = params.get('tool')
  const activeId = TOOLS.some((t) => t.id === requested)
    ? requested
    : TOOLS.some((t) => t.id === prefs?.lastTool) ? prefs.lastTool : 'image'
  const active = TOOLS.find((t) => t.id === activeId)
  const ActiveTool = active.component

  useEffect(() => {
    if (prefs?.lastTool !== activeId) setPrefs({ lastTool: activeId })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId])

  const open = (id) => setParams(id === 'image' ? {} : { tool: id }, { replace: true })

  return (
    <Page title="أدواتي" subtitle="صندوق أدوات محلي — يعمل دون اتصال بعد أول تحميل" icon={Wrench} accent="#7a1f2b">
      <Card className="p-3 mb-3 border-maroon-100 bg-gradient-to-l from-maroon-50 to-white">
        <p className="flex items-start gap-1.5 text-sm leading-relaxed">
          <ShieldCheck size={18} className="shrink-0 mt-0.5 text-maroon-700" />
          <span>
            كل أداة تعمل <b>على جهازك فقط</b>: لا تُرفع ملفاتك أو نصوصك لأي خادم،
            ولا تُحفظ إلا تفضيلات بسيطة (آخر أداة وإعداداتها).
          </span>
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-2 mb-4" role="tablist" aria-label="أدواتي">
        {TOOLS.map((t) => {
          const Icon = t.icon
          const isActive = t.id === activeId
          return (
            <button key={t.id} type="button" role="tab" aria-selected={isActive}
              onClick={() => open(t.id)}
              className={cx(
                'rounded-2xl border px-2 py-3 text-center transition active:scale-[.98]',
                isActive
                  ? 'bg-maroon-700 border-maroon-700 text-white shadow-sm'
                  : 'bg-white border-sand-200 text-ink hover:bg-sand-100',
              )}>
              <Icon size={22} className="mx-auto" />
              <span className="block text-sm font-extrabold mt-1.5 leading-tight">{t.label}</span>
              <span className={cx('block text-[11px] leading-tight mt-0.5', isActive ? 'text-white/80' : 'text-ink/55')}>
                {t.desc}
              </span>
            </button>
          )
        })}
      </div>

      <Suspense fallback={<p className="text-center text-sm text-ink/50 py-10">جارٍ تحميل الأداة…</p>}>
        <ActiveTool prefs={prefs || {}} setPrefs={setPrefs} notify={setToast} />
      </Suspense>
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}
