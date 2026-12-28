import LayoutEditor from '../../components/LayoutEditor.jsx'
import { useEffect, useRef, useState } from 'react'
import { Settings, Download, Upload, FlaskConical, Trash2, Smartphone, KeyRound, Puzzle, UserRound, ChevronLeft, Sun, Moon, MonitorSmartphone, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../core/auth.jsx'
import { SyncBadge } from '../account/AccountPage.jsx'
import { Page, Card, Button, Field, Input, Toast, cx, brandAccent } from '../../components/ui.jsx'
import EncryptedBackup from './EncryptedBackup.jsx'
import { useEnabledModules, allModules, isEnabled, useModuleToggles, clearDemoData, seedDemoData } from '../../core/modules.js'
import { exportBackup, importBackup, wipeAll, notifyAll, useStore, writeJSON } from '../../core/storage.js'
import { recordingSupported, speechToTextSupported } from '../agenda/recorder.js'
import { listQuarantine, clearQuarantine } from '../../core/quarantine.js'
import { getThemePref, setThemePref } from '../../core/theme.js'
import { supabase } from '../../core/supabase.js'

function Switch({ on, onChange, disabled, label }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={cx('relative w-12 h-7 rounded-full transition shrink-0 disabled:opacity-40', on ? 'bg-maroon-700' : 'bg-sand-200')}>
      <span className={cx('absolute top-1 size-5 rounded-full bg-white shadow transition-all', on ? 'start-6' : 'start-1')} />
    </button>
  )
}


function DataHealth({ onToast }) {
  const [usage, setUsage] = useState(null)
  const [persisted, setPersisted] = useState(null)
  const [quarantined, setQuarantined] = useState(() => listQuarantine(localStorage))
  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUsage(e.usage || 0)).catch(() => {})
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {})
  }, [])
  const downloadQuarantine = () => {
    const data = Object.fromEntries(quarantined.map((q) => [q.storageKey, localStorage.getItem(q.storageKey)]))
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'rafeqi-quarantine.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <Card className="p-4 mb-4 text-sm space-y-1.5">
      <p>المساحة المستخدمة على الجهاز: <b>{usage == null ? '…' : `${(usage / 1024 / 1024).toFixed(1)} MB`}</b></p>
      <p>التخزين الدائم: <b>{persisted == null ? '…' : persisted ? 'مفعّل ✓' : 'غير مفعّل — ثبّت التطبيق على الشاشة الرئيسية لحماية أفضل'}</b></p>
      {quarantined.length > 0 ? (
        <>
          <p className="text-amber-800">وُجدت {quarantined.length} نسخة بيانات تالفة أو متعارضة محفوظة في الحجر بدل حذفها ({quarantined.map((q) => q.key).join('، ')}). نزّلها قبل مسحها إن أردت محاولة استرجاعها.</p>
          <div className="flex gap-2 pt-1">
            <Button variant="soft" onClick={downloadQuarantine}><Download size={16} />تنزيل المحجور</Button>
            <Button variant="outline" onClick={() => { clearQuarantine(localStorage); setQuarantined([]); onToast('مُسح الحجر') }}>مسح الحجر</Button>
          </div>
        </>
      ) : <p className="text-ink/55">لا بيانات تالفة محجورة ✓</p>}
    </Card>
  )
}

export default function SettingsPage() {
  const modules = useEnabledModules()
  const [toggles, setToggles] = useModuleToggles()
  const [profile, setProfile] = useStore('core', 'profile', { name: '' })
  const [toast, setToast] = useState('')
  const [wipeArmed, setWipeArmed] = useState(false)
  const fileRef = useRef()
  const { cloudEnabled, user } = useAuth()
  const [themePref, setThemePrefState] = useState(() => getThemePref())
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => {
    if (!user) { setIsAdmin(false); return }
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(Boolean(data))).catch(() => {})
  }, [user])

  const doExport = async () => {
    const data = await exportBackup()
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `rafeqi-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    setToast('تم تنزيل النسخة الاحتياطية ✓')
  }
  const doImport = async (file) => {
    try { await importBackup(JSON.parse(await file.text())); setToast('تمت استعادة البيانات ✓') } catch (e) { setToast(`تعذّرت الاستعادة: ${e.message}`) }
  }
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone)

  return (
    <Page title="الإعدادات" subtitle="الأقسام، البيانات، والنسخ الاحتياطي" back="/" icon={Settings}>
      {cloudEnabled && (
        <Link to="/account" className="block mb-4">
          <Card className="p-3 flex items-center gap-3 active:scale-[.99] transition">
            <span className="grid place-items-center size-11 rounded-xl bg-maroon-700 text-white font-extrabold shrink-0">{user ? (profile.name || user.email || '?').trim().charAt(0).toUpperCase() : <UserRound size={20} />}</span>
            <div className="flex-1 min-w-0">
              <p className="font-extrabold">{user ? 'حسابي' : 'سجّل دخولك (اختياري)'}</p>
              {user ? <p className="text-xs text-ink/55 truncate" dir="ltr">{user.email}</p> : <p className="text-xs text-ink/55">زامن بياناتك بين أجهزتك — أو كمّل كضيف</p>}
              {user && <SyncBadge className="mt-1" />}
            </div>
            <ChevronLeft size={20} className="text-ink/40" />
          </Card>
        </Link>
      )}
      {isAdmin && (
        <Link to="/admin" className="block mb-4">
          <Card className="p-3 flex items-center gap-3 active:scale-[.99] transition">
            <span className="grid place-items-center size-11 rounded-xl bg-maroon-700 text-white shrink-0"><ShieldCheck size={20} /></span>
            <div className="flex-1 min-w-0">
              <p className="font-extrabold">لوحة الإدارة</p>
              <p className="text-xs text-ink/55">المستخدمون والإحصاءات والإعلان العام</p>
            </div>
            <ChevronLeft size={20} className="text-ink/40" />
          </Card>
        </Link>
      )}
      <h2 className="font-extrabold mb-2">الرئيسية والتنقّل</h2>
      <Card className="grid gap-2 p-3 mb-5">
        <LayoutEditor modules={modules} kind="summaryCards" />
        <LayoutEditor modules={modules} kind="shortcuts" />
      </Card>
      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><Moon size={18} />المظهر</h2>
      <Card className="p-3 mb-4">
        <div className="flex gap-1 p-1 bg-sand-100 rounded-2xl" role="radiogroup" aria-label="المظهر">
          {[{ id: 'light', label: 'فاتح', icon: Sun }, { id: 'dark', label: 'ليلي', icon: Moon }, { id: 'system', label: 'حسب النظام', icon: MonitorSmartphone }].map((o) => (
            <button key={o.id} role="radio" aria-checked={themePref === o.id}
              onClick={() => { setThemePrefState(o.id); setThemePref(o.id) }}
              className={cx('flex-1 h-10 px-2 rounded-xl text-sm font-bold transition flex items-center justify-center gap-1.5', themePref === o.id ? 'bg-white text-maroon-700 shadow-sm' : 'text-ink/60')}>
              <o.icon size={16} />{o.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink/55 mt-2">يُحفظ اختيارك على هذا الجهاز فقط.</p>
      </Card>

      <Card className="p-4 mb-4">
        <Field label="اسمك (للترحيب)"><Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="مثال: هيل" /></Field>
      </Card>

      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><Puzzle size={18} />الأقسام (الإضافات)</h2>
      <Card className="divide-y divide-sand-100 mb-4">
        {allModules.filter((m) => !m.core).map((m) => (
          <div key={m.id} className="flex items-center gap-3 p-3">
            <span className="grid place-items-center size-10 rounded-xl text-white shrink-0" style={{ background: brandAccent(m.color) }}><m.icon size={20} /></span>
            <div className="flex-1 min-w-0">
              <p className="font-extrabold">{m.title} <span className="text-[11px] text-ink/40 font-normal" dir="ltr">{m.id}</span></p>
              <p className="text-xs text-ink/55 line-clamp-2">{m.description}</p>
            </div>
            <Switch label={`تفعيل ${m.title}`} on={isEnabled(m, toggles)} onChange={(v) => setToggles({ ...toggles, [m.id]: v })} />
          </div>
        ))}
      </Card>

      <h2 className="font-extrabold mb-2">بياناتك</h2>
      <Card className="p-4 mb-4 space-y-2">
        <p className="text-sm text-ink/60">{user ? 'بياناتك محفوظة على هذا الجهاز وتتزامن مع حسابك تلقائيًا. المسح هنا ينمسح من حسابك بعد.' : 'كل بياناتك محفوظة على هذا الجهاز فقط (localStorage + IndexedDB) — بدون حساب وبدون خادم.'}</p>
        <Button variant="soft" className="w-full" onClick={() => { const n = clearDemoData(); notifyAll(); setToast(n ? `حُذف ${n} عنصر تجريبي ✓` : 'لا توجد بيانات تجريبية') }}><FlaskConical size={17} />مسح البيانات التجريبية</Button>
        <Button variant="outline" className="w-full" onClick={() => { writeJSON('core', 'seeded', {}); seedDemoData(); notifyAll(); setToast('أُعيدت البيانات التجريبية ✓') }}><FlaskConical size={17} />إعادة البيانات التجريبية</Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={doExport}><Download size={17} />تصدير JSON</Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload size={17} />استعادة JSON</Button>
        </div>
        <p className="text-[11px] text-ink/50 -mt-1">ملف JSON عادي غير مشفّر — بياناتك فيه نص صريح؛ الأفضل استخدام النسخة المشفّرة أدناه.</p>
        <EncryptedBackup onToast={setToast} />
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = '' }} />
        <p className="text-xs text-ink/70">نسخ Notes وSalary المستوردة منفصلة عن نسخ رفيقي ومسح بياناته. يمكنك تصديرها وإزالتها من الدفتر الموحّد أو السجل المالي.</p>
        <Button variant="danger" className="w-full" onClick={async () => { if (!wipeArmed) { setWipeArmed(true); setTimeout(() => setWipeArmed(false), 3000); return } await wipeAll(); writeJSON('core', 'seeded', Object.fromEntries(allModules.map((m) => [m.id, true]))); setWipeArmed(false); setToast('تم مسح بيانات رفيقي الأساسية') }}>
          <Trash2 size={17} />{wipeArmed ? 'اضغط مرة ثانية للتأكيد' : 'مسح بيانات رفيقي الأساسية'}
        </Button>
      </Card>


      <h2 className="font-extrabold mb-2">سلامة البيانات على الجهاز</h2>
      <DataHealth onToast={setToast} />
      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><Smartphone size={18} />التثبيت على الآيفون</h2>
      <Card className="p-4 mb-4 text-sm leading-relaxed">
        {standalone ? <p className="text-emerald-700 font-bold">✓ التطبيق مثبّت ويعمل من الشاشة الرئيسية.</p> : (
          <ol className="list-decimal ps-5 space-y-1">
            <li>افتح الرابط في <b>Safari</b>.</li>
            <li>اضغط زر <b>المشاركة</b> (المربع والسهم).</li>
            <li>اختر <b>«إضافة إلى الشاشة الرئيسية»</b> ثم «إضافة».</li>
          </ol>
        )}
        <p className="text-xs text-ink/50 mt-2">يعمل بدون إنترنت بعد أول فتح (ما عدا صور الخريطة غير المحفوظة).</p>
      </Card>

      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><KeyRound size={18} />دعم المتصفح والمفاتيح</h2>
      <Card className="p-4 mb-4 text-sm space-y-1.5">
        <p>🎙️ التسجيل الصوتي: <b>{recordingSupported() ? 'مدعوم' : 'غير مدعوم هنا'}</b></p>
        <p>📝 تحويل الكلام لنص: <b>{speechToTextSupported() ? 'مدعوم (تجريبي)' : 'غير مدعوم هنا'}</b> — في آيفون قد لا يعمل داخل التطبيق المثبّت؛ الصوت يُحفظ دائمًا.</p>
        <p>🗺️ الخريطة: OpenStreetMap — بدون مفتاح.</p>
        <p>🔔 إشعارات الوثائق: <b>{typeof Notification !== 'undefined' ? 'مدعومة عند فتح التطبيق' : 'غير مدعومة هنا'}</b> — لا يوجد خادم Push، لذا التذكير المضمون عبر «تصدير للتقويم».</p>
        <p className="text-ink/60">يحتاج مفتاح API: إعادة صياغة السيرة بالذكاء الاصطناعي (YOUR_API_KEY_HERE في src/modules/cv/ai.js)، البحث عن أماكن (Google Places)، فك روابط Google المختصرة، إشعارات Push بخادم، تحويل العملات، الطقس الدقيق للشنطة.</p>
      </Card>
      <p className="text-center text-xs text-ink/40 pb-4">رفيقي v{typeof __APP_VERSION__ === 'undefined' ? '' : __APP_VERSION__}</p>
      <p className="text-center text-xs pb-4"><a href="/privacy.html" className="text-maroon-700 font-bold underline">سياسة الخصوصية</a></p>
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}
