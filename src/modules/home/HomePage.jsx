import { Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { Settings, FlaskConical, X, UserRound } from 'lucide-react'
import { useAuth } from '../../core/auth.jsx'
import { IconButton, Button, Card } from '../../components/ui.jsx'
import { useEnabledModules, clearDemoData, hasDemoData } from '../../core/modules.js'
import { notifyAll, useStore } from '../../core/storage.js'
import { fmtDate, fmtHijri, greeting } from '../../core/format.js'

export const firstPath = (m) => `/${(m.routes[0]?.path || m.id).replace(/\/\*$/, '').replace(/\/:.*$/, '')}`

export default function HomePage() {
  const modules = useEnabledModules()
  const [profile] = useStore('core', 'profile', { name: '' })
  const [demoHidden, setDemoHidden] = useState(false)
  const { cloudEnabled, user } = useAuth()
  const demo = hasDemoData() && !demoHidden
  const [backupDismissed, setBackupDismissed] = useState(() => {
    try { return Date.now() - JSON.parse(localStorage.getItem('rafeqi-backup-reminder-dismissed') || '0') < 7 * 24 * 60 * 60 * 1000 } catch { return false }
  })
  const lastBackup = (() => { try { return JSON.parse(localStorage.getItem('rafeqi:core:lastBackupAt') || 'null') } catch { return null } })()
  const backupDue = !backupDismissed && (!lastBackup || Date.now() - lastBackup > 30 * 24 * 60 * 60 * 1000)
  const widgets = modules.filter((m) => m.homeWidget && m.id !== 'home').sort((a, b) => (a.widgetOrder ?? a.order) - (b.widgetOrder ?? b.order))
  const full = widgets.filter((m) => m.widgetSize !== 'half')
  const half = widgets.filter((m) => m.widgetSize === 'half')
  const tiles = modules.filter((m) => !m.core && m.navPlacement !== 'hidden')
  return (
    <div className="min-h-full pb-nav">
      <header className="pt-safe bg-gradient-to-b from-maroon-700 via-maroon-700 to-maroon-600 text-white rounded-b-[28px] shadow-lg shadow-maroon-900/10">
        <div className="max-w-2xl mx-auto px-5 pt-4 pb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src="/favicon.svg" alt="" className="size-9 rounded-xl ring-2 ring-white/20" />
              <span className="font-extrabold text-xl">رفيقي</span>
            </div>
            <div className="flex items-center gap-1">
              {cloudEnabled && (user ? (
                <Link to="/account" aria-label="حسابي" title={user.email} className="relative grid place-items-center size-9 rounded-full bg-white/15 font-extrabold hover:bg-white/25">
                  {(profile.name || user.email || '?').trim().charAt(0).toUpperCase()}
                  <span className="absolute -bottom-0.5 -end-0.5 size-3 rounded-full bg-emerald-400 ring-2 ring-maroon-700" />
                </Link>
              ) : (
                <Link to="/account" className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white/15 text-sm font-bold hover:bg-white/25"><UserRound size={16} />دخول</Link>
              ))}
              <Link to="/settings" aria-label="الإعدادات" title="الإعدادات" className="grid place-items-center size-9 rounded-full active:scale-95 text-white hover:bg-white/10"><Settings size={21} /></Link>
            </div>
          </div>
          <p className="mt-5 text-2xl font-extrabold">{greeting()}{profile.name ? ` يا ${profile.name}` : ''} 👋</p>
          <p className="text-sm text-white/75 mt-1">{fmtDate(new Date())} · {fmtHijri()}</p>
        </div>
      </header>
      <main className="max-w-2xl mx-auto px-4 -mt-3 space-y-3">
        {demo && (
          <Card className="p-3 flex items-start gap-2 bg-ember-50 border-ember-100">
            <FlaskConical size={18} className="text-ember-600 mt-0.5 shrink-0" />
            <p className="flex-1 text-sm"><b>بيانات تجريبية</b> لتجربة التطبيق. امسحها متى ما بدأت بإضافة بياناتك.</p>
            <div className="flex flex-col gap-1 items-end">
              <IconButton label="إخفاء" className="size-7" onClick={() => setDemoHidden(true)}><X size={16} /></IconButton>
              <Button size="sm" variant="ember" onClick={() => { clearDemoData(); notifyAll(); setDemoHidden(true) }}>مسحها</Button>
            </div>
          </Card>
        )}
        <h2 className="font-extrabold pt-1">أقسامي</h2>
        <div className="grid grid-cols-4 gap-2">
          {tiles.map((m) => (
            <Link key={m.id} to={firstPath(m)} className="block">
              <Card className="p-2 py-3 flex flex-col items-center gap-1.5 text-center active:scale-95 transition h-full">
                <span className="grid place-items-center size-12 rounded-2xl text-white shadow-sm" style={{ background: m.color }}><m.icon size={24} /></span>
                <span className="text-xs font-extrabold leading-tight">{m.title}</span>
              </Card>
            </Link>
          ))}
        </div>
        {backupDue && (
          <Card className="p-3.5 flex items-center gap-3 border-amber-100 bg-amber-50">
            <p className="flex-1 text-sm font-bold text-amber-900">{lastBackup ? 'مرّ أكثر من شهر على آخر نسخة احتياطية مشفّرة.' : 'لم تصدّر نسخة احتياطية مشفّرة بعد — بياناتك على هذا الجهاز.'}</p>
            <Link to="/settings" className="shrink-0 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-sm font-extrabold px-3 py-1.5">صدّر الآن</Link>
            <button type="button" aria-label="تذكير لاحقًا" className="shrink-0 text-amber-800/60 font-bold px-1" onClick={() => { try { localStorage.setItem('rafeqi-backup-reminder-dismissed', JSON.stringify(Date.now())) } catch { /* ignore */ } setBackupDismissed(true) }}>✕</button>
          </Card>
        )}
        <h2 className="font-extrabold pt-2">ملخّص يومك</h2>
        {full.map((m) => <Suspense key={m.id} fallback={<div className="h-28 rounded-3xl bg-sand-100 animate-pulse" role="status" aria-label="جارٍ التحميل" />}><m.homeWidget module={m} /></Suspense>)}
        {half.length > 0 && <div className="grid grid-cols-2 gap-3">{half.map((m) => <Suspense key={m.id} fallback={<div className="h-28 rounded-3xl bg-sand-100 animate-pulse" role="status" aria-label="جارٍ التحميل" />}><m.homeWidget module={m} /></Suspense>)}</div>}
      </main>
    </div>
  )
}
