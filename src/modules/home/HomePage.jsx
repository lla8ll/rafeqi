import { suiteGroups, isRetired } from './suite.js'
import SuitePreview from './SuitePreview.jsx'
import { Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { Settings, FlaskConical, X, UserRound, Search, ChevronLeft, CalendarDays,
  HeartPulse, Wallet, MoonStar, House, Compass, BookOpen, FolderOpen, LayoutGrid } from 'lucide-react'
import { useAuth } from '../../core/auth.jsx'
import { IconButton, Button, Card, Input, Sheet, brandAccent } from '../../components/ui.jsx'
import { useEnabledModules, clearDemoData, hasDemoData } from '../../core/modules.js'
import { notifyAll, useStore } from '../../core/storage.js'
import { fmtDate, fmtHijri, greeting } from '../../core/format.js'

import { firstPath, useLayout } from '../../core/layout.js'
import LayoutEditor from '../../components/LayoutEditor.jsx'

export default function HomePage() {
  const modules = useEnabledModules().filter(m=>!isRetired(m))
  const [profile] = useStore('core', 'profile', { name: '' })
  const [demoHidden, setDemoHidden] = useState(false)
  const { cloudEnabled, user } = useAuth()
  const demo = hasDemoData() && !demoHidden
  const [backupDismissed, setBackupDismissed] = useState(() => {
    try { return Date.now() - JSON.parse(localStorage.getItem('rafeqi-backup-reminder-dismissed') || '0') < 7 * 24 * 60 * 60 * 1000 } catch { return false }
  })
  const lastBackup = (() => { try { return JSON.parse(localStorage.getItem('rafeqi:core:lastBackupAt') || 'null') } catch { return null } })()
  const backupDue = !backupDismissed && (!lastBackup || Date.now() - lastBackup > 30 * 24 * 60 * 60 * 1000)
  const { selected: widgets } = useLayout(modules, 'summaryCards')
  const tiles = modules.filter((m) => !m.core && m.navPlacement !== 'hidden')
  return (
    <div className="min-h-full pb-nav">
      <header className="brand-hero pt-safe text-white rounded-b-[28px]">
        <div className="max-w-2xl mx-auto px-5 pt-4 pb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src="/icons/icon-96.png" alt="" className="brand-mark size-10 rounded-xl" />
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
        <SectionDirectory tiles={suiteGroups(tiles).filter(g=>!g.href)} />
        <SuitePreview tiles={tiles} />
        {backupDue && (
          <Card className="p-3.5 flex items-center gap-3 border-amber-100 bg-amber-50">
            <p className="flex-1 text-sm font-bold text-amber-900">{lastBackup ? 'مرّ أكثر من شهر على آخر نسخة احتياطية مشفّرة.' : 'لم تصدّر نسخة احتياطية مشفّرة بعد — بياناتك على هذا الجهاز.'}</p>
            <Link to="/settings" className="shrink-0 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-sm font-extrabold px-3 py-1.5">صدّر الآن</Link>
            <button type="button" aria-label="تذكير لاحقًا" className="shrink-0 text-amber-800/60 font-bold px-1" onClick={() => { try { localStorage.setItem('rafeqi-backup-reminder-dismissed', JSON.stringify(Date.now())) } catch { /* ignore */ } setBackupDismissed(true) }}>✕</button>
          </Card>
        )}
        <section aria-label="ملخّص يومك" className="pt-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-lg">ملخّص يومك</h2>
            <LayoutEditor modules={modules} kind="summaryCards" compact />
          </div>
          {!widgets.length && <p className="text-sm text-ink/60 text-center">اختر بطاقاتك من «تخصيص»</p>}
          {widgets.map(m => (
            <Suspense key={m.id} fallback={<div className="h-28 rounded-3xl bg-sand-100 animate-pulse" role="status" aria-label="جارٍ التحميل" />}>
              <div data-widget={m.id}><m.homeWidget module={m} /></div>
            </Suspense>
          ))}
        </section>
      </main>
    </div>
  )
}

const categories = [
  { title: 'يومي', icon: CalendarDays, color: '#2457a6', ids: ['agenda', 'tasks', 'appointments', 'focus'] },
  { title: 'صحتي وأهدافي', icon: HeartPulse, color: '#a83463', ids: ['health', 'habits', 'goals', 'wishlist'] },
  { title: 'مالي', icon: Wallet, color: '#047857', ids: ['finance', 'invoices', 'subscriptions', 'debts', 'huqooq'] },
  { title: 'ديني', icon: MoonStar, color: '#6d3c98', ids: ['sakina', 'prayer', 'adhkar', 'zakat'] },
  { title: 'بيتي وعائلتي', icon: House, color: '#a34e18', ids: ['family', 'occasions', 'kitchen', 'homecare'] },
  { title: 'سفري وتنقّلي', icon: Compass, color: '#0e7490', ids: ['places', 'travel', 'packing', 'vehicles'] },
  { title: 'معرفتي', icon: BookOpen, color: '#4338a0', ids: ['readings', 'flashcards', 'watch', 'links'] },
  { title: 'وثائقي وأدواتي', icon: FolderOpen, color: '#546078', ids: ['documents', 'cv', 'tools'] },
]

function groupTiles(tiles) {
  const remaining = new Map(tiles.map(m => [m.id, m]))
  const groups = categories.map(({ ids, ...category }) => {
    const items = ids.map(id => remaining.get(id)).filter(Boolean)
    items.forEach(m => remaining.delete(m.id))
    return { ...category, items }
  })
  if (remaining.size) groups.push({ title: 'أقسام أخرى', icon: LayoutGrid, color: '#546078', items: [...remaining.values()] })
  return groups.filter(group => group.items.length)
}

const normalize = value => value.trim().replace(/[ً-ٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه')

function SectionLinks({ items }) {
  return (
    <Card className="divide-y divide-sand-200">
      {items.map(m => (
        <Link key={m.id} to={firstPath(m)} className="flex items-center gap-3 p-3 font-bold hover:bg-sand-100 first:rounded-t-2xl last:rounded-b-2xl">
          <span className="grid place-items-center size-10 rounded-xl text-white" style={{ background: brandAccent(m.color) }}>
            <m.icon size={21} />
          </span>
          {m.title}
          <ChevronLeft className="ms-auto text-ink/60" size={18} />
        </Link>
      ))}
    </Card>
  )
}

function SectionDirectory({ tiles }) {
  const [selected, setSelected] = useState(null)
  const [query, setQuery] = useState('')
  const groups = groupTiles(tiles)
  const active = groups.find(group => group.title === selected)
  const term = normalize(query)
  const results = term && tiles.filter(m => normalize([m.title,m.integration,...m.children.map(c=>c.title)].join(' ')).toLowerCase().includes(term.toLowerCase()))
  if (!tiles.length) return null

  return (
    <section aria-labelledby="sections-title" className="space-y-3 pt-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="sections-title" className="font-extrabold">أقسامي</h2>
        <div className="relative w-3/5 max-w-64">
          <Search size={17} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink/60 pointer-events-none" />
          <Input type="search" aria-label="ابحث عن قسم" placeholder="ابحث عن قسم" className="ps-9" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
      </div>
      {term ? (
        results.length ? <SectionLinks items={results} /> : <p role="status" className="text-center py-4 text-ink/60">لم نجد قسمًا بهذا الاسم</p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {groups.map(({ title, icon: Icon, color, items }) => (
            <button key={title} type="button" aria-haspopup="dialog" onClick={() => setSelected(title)}
              className="brand-card rounded-2xl bg-white border border-sand-200/70 flex items-center gap-1.5 p-2 sm:p-4 sm:gap-3 text-start hover:border-maroon-300 active:scale-[.98] transition">
              <span className="grid place-items-center size-9 sm:size-11 shrink-0 rounded-xl text-white" style={{ background: brandAccent(color) }}><Icon size={21} /></span>
              <span>
                <span className="block text-sm sm:text-base font-extrabold">{title}</span>
                <span className="block text-xs text-ink/60 mt-0.5">{items.length === 1 ? 'قسم واحد' : items.length === 2 ? 'قسمان' : items.length + ' أقسام'}</span>
              </span>
              <ChevronLeft size={16} className="hidden min-[420px]:block ms-auto shrink-0 text-ink/60" />
            </button>
          ))}
        </div>
      )}
      <Sheet open={!!active} title={active?.title} onClose={() => setSelected(null)}>
        {active && <SectionLinks items={active.items} />}
      </Sheet>
    </section>
  )
}
