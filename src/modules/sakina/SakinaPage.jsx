import { Siblings } from '../unified/Shared.jsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { MoonStar, Sunrise, BookOpen, CalendarDays, Sparkles, Check, ChevronLeft, ChevronRight, RotateCcw, Plus, Minus, Info, CalendarPlus, Lightbulb, Clock, MapPin, BellRing } from 'lucide-react'
import { Page, Card, Button, Tabs, Chip, Sheet, Field, Input, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { Mic } from 'lucide-react'
import { fmtDate, fmtTime, todayISO } from '../../core/format.js'
import { fmtHijri } from '../../core/format.js'
import { downloadIcs } from '../../core/ics.js'
import { useStore } from '../../core/storage.js'
import { permission, askPermission, notifyOnce, sentToday, canNotify } from '../../core/notify.js'
import { ADHKAR, ADHKAR_SOURCE } from './adhkar.js'
import { prayerTimes, nextPrayer, fmtCountdown } from './prayer.js'
import { fastingInfo, upcomingFasts, addDays, FAST_TYPES } from './fasting.js'
import { ACCENT, NS, useSettings, useLocation, useNow, useDayLog, useCustomAdhkar, useKhatmas, useQada, useIbadat, planNow, isQuiet, khatmaToday, MUSHAF_PAGES } from './store.js'
import MoreTab from './MoreTab.jsx'
import RamadanPanel from './RamadanPanel.jsx'
import { useQiyamReminder } from './QiyamSection.jsx'
import { DhikrFileImport, DictatedTextarea } from './DhikrImport.jsx'
import { formatCount } from '../../core/plural.js'

export const CATS = [
  { id: 'sabah', label: 'الصباح', src: 'sabah_masa', when: 'morning', log: 'sabah' },
  { id: 'masa', label: 'المساء', src: 'sabah_masa', when: 'evening', log: 'masa' },
  { id: 'sleep', label: 'النوم', src: 'sleep', log: 'sleep' },
  { id: 'prayer', label: 'بعد الصلاة', src: 'prayer', log: 'prayer' },
  { id: 'waking', label: 'الاستيقاظ', src: 'waking', log: 'waking' },
  { id: 'mine', label: 'أذكاري', src: 'mine', log: null },
]
export const adhkarOf = (cat, custom = []) => {
  const c = CATS.find((x) => x.id === cat)
  if (c.src === 'mine') return custom.map((x) => ({ ...x, note: 'ذكر أضفته بنفسك' }))
  return ADHKAR.filter((a) => a.cat === c.src && (!a.when || a.when === 'both' || a.when === c.when))
}

const nightNow = (loc, now) => { const t = Object.fromEntries(prayerTimes(loc, now).map((p) => [p.id, p.time])); return now >= t.isha || now < t.fajr }

/** تنبيهات هادئة: حد أقصى يومي، ولا شيء وقت النوم أو الدوام */
export function useSakinaReminders() {
  useQiyamReminder()
  const [s] = useSettings()
  const loc = useLocation()
  const now = useNow(60000)
  const [day] = useDayLog()
  const ibadat = useIbadat()
  useEffect(() => {
    if (!s.notify || permission() !== 'granted' || isQuiet(s, now)) return
    if (sentToday(NS) >= s.maxNotif) return
    const tomorrow = fastingInfo(addDays(todayISO(), 1))
    const tf = !tomorrow.haram && tomorrow.tags.find((t) => FAST_TYPES[t].kind === 'sunnah')
    const { nowItem } = planNow(loc, now, day, { tomorrowFast: tf && FAST_TYPES[tf].label })
    if (nowItem) notifyOnce(NS, nowItem.id, nowItem.title, nowItem.hint)
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    for (const it of ibadat.items) if (it.time && it.time <= hm && !day[`ib_${it.id}`]) notifyOnce(NS, `ib_${it.id}`, it.secret ? 'تذكير خاص' : it.title, it.secret ? 'عبادة خاصة بك' : 'حان وقتها')
  }, [now, s, loc, day, ibadat.items])
}

function TodayTab({ go }) {
  const loc = useLocation()
  const now = useNow(15000)
  const [day, patch] = useDayLog()
  const khatmas = useKhatmas()
  const times = prayerTimes(loc, now)
  const { next, ms } = nextPrayer(loc, now)
  const tomorrow = fastingInfo(addDays(todayISO(), 1))
  const todayF = fastingInfo(todayISO())
  const tf = !tomorrow.haram && tomorrow.tags.find((t) => FAST_TYPES[t].kind !== 'haram')
  const k = khatmas.items[0]
  const kt = k ? khatmaToday(k) : null
  const plan = planNow(loc, now, day, { tomorrowFast: tf && FAST_TYPES[tf].label, khatmaLeft: kt?.perDay })
  const fadl = useMemo(() => { const list = ADHKAR.filter((a) => /^من (قال|قرأ|صلى)/.test(a.note)); return list[new Date().getDate() % list.length] }, [])
  const ramadan = todayF.tags.includes('ramadan')
  return (
    <div className="space-y-3">
      <Card className="p-4">
        <p className="text-2xl font-extrabold">{fmtHijri(now)}</p>
        <p className="text-sm text-ink/60">{fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · التقويم: أم القرى</p>
        {todayF.tags.length > 0 && <p className={cx('mt-2 text-sm font-bold', todayF.haram ? 'text-red-700' : 'text-emerald-700')}>{todayF.tags.map((t) => FAST_TYPES[t].label).join(' · ')}</p>}
      </Card>
      <Card className="p-4 bg-gradient-to-l from-emerald-50 to-white" data-testid="next-prayer">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-ink/60">{next.label} بعد</p>
            <p className="text-3xl font-extrabold text-emerald-800" dir="rtl">{fmtCountdown(ms)}</p>
            <p className="text-xs text-ink/55 flex items-center gap-1 mt-0.5"><MapPin size={12} />{fmtTime(next.time)} · {loc.label}</p>
          </div>
          <Clock className="text-emerald-700/40" size={42} />
        </div>
        <div className="grid grid-cols-6 gap-1 mt-3 text-center">
          {times.map((p) => (
            <div key={p.id} className={cx('rounded-xl py-1.5', p.id === next.id ? 'bg-emerald-700 text-white' : 'bg-white border border-sand-200')}>
              <p className="text-[11px] font-bold">{p.label}</p><p className="text-xs" dir="ltr">{fmtTime(p.time).replace(/\s?[صم]$/, '')}</p>
            </div>
          ))}
        </div>
        {ramadan && <div className="flex items-center justify-between gap-2 mt-2"><p className="text-sm font-bold">🌙 السحور حتى {fmtTime(times[0].time)} · الإفطار {fmtTime(times[4].time)}</p><Button size="sm" variant="soft" onClick={() => go('fasting')} data-testid="open-ramadan">لوحة رمضان</Button></div>}
      </Card>
      <Card className="p-4">
        <p className="text-sm text-ink/60 mb-1">الآن</p>
        {plan.nowItem ? (
          <div className="flex items-center gap-3">
            <div className="flex-1"><p className="text-xl font-extrabold">{plan.nowItem.title}</p><p className="text-xs text-ink/55">{plan.nowItem.hint}</p></div>
            <Button size="sm" variant="ghost" onClick={() => patch({ [plan.nowItem.id === 'wird' ? 'wirdDone' : plan.nowItem.id]: true })}>لاحقًا ✓</Button>
            {['sabah', 'masa', 'sleep'].includes(plan.nowItem.id) ? <Button size="sm" style={{ background: ACCENT }} onClick={() => go('adhkar', plan.nowItem.id)}>ابدأ</Button>
              : plan.nowItem.id === 'wird' ? <Button size="sm" style={{ background: ACCENT }} onClick={() => go('wird')}>افتح</Button> : null}
          </div>
        ) : <p className="font-bold text-ink/70">لا شيء مستعجل الآن — يومك بخير 🌿</p>}
        {plan.rest.length > 0 && (<>
          <p className="text-sm text-ink/60 mt-3 mb-1">باقي يومك</p>
          {plan.rest.map((i) => <div key={i.id} className="flex justify-between text-sm py-1 border-t border-sand-100"><span className="font-bold">{i.title}</span><span className="text-ink/50">{fmtTime(i.from)}</span></div>)}
        </>)}
      </Card>
      {fadl && (
        <Card className="p-4 border-ember-100 bg-ember-50/50">
          <p className="font-extrabold flex items-center gap-1.5 mb-1"><Lightbulb size={17} className="text-ember-600" />هل تعلم؟</p>
          <p className="text-sm leading-relaxed">{fadl.note}</p>
          <p className="text-[11px] text-ink/50 mt-1">من حواشي «حصن المسلم» — عن: {fadl.text.replace(/[()﴿﴾]/g, '').slice(0, 40)}…</p>
        </Card>
      )}
    </div>
  )
}

function AdhkarReader({ cat, onBack }) {
  const custom = useCustomAdhkar()
  const list = adhkarOf(cat, custom.items)
  const [local, setLocal] = useState({})
  const [progress, setProgress] = useStore('adhkar', 'progress', {})
  const today = todayISO()
  const shared = ['sabah', 'masa', 'prayer', 'sleep'].includes(cat)
  const prog = shared ? progress?.[today]?.[cat] || {} : local
  const setProg = shared ? update => setProgress(all => ({
    ...all, [today]: { ...all?.[today], [cat]: update(all?.[today]?.[cat] || {}) },
  })) : setLocal
  const [i, setI] = useState(0)
  const [, patch] = useDayLog()
  const c = CATS.find((x) => x.id === cat)
  const item = list[i]
  const done = list.filter((x) => (prog[x.id] || 0) >= x.count).length
  useEffect(() => { if (list.length && done === list.length && c.log) patch({ [c.log]: true }) }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!item) return <Empty icon={BookOpen} title="لا توجد أذكار هنا بعد" action={<Button variant="soft" onClick={onBack}>رجوع</Button>} />
  const n = prog[item.id] || 0
  const tap = () => {
    if (n >= item.count) return
    const v = Math.min(item.count, n + 1)
    setProg((p) => ({ ...p, [item.id]: Math.min(item.count, (p[item.id] || 0) + 1) }))
    if (navigator.vibrate) navigator.vibrate(15)
    if (v >= item.count && i < list.length - 1) setTimeout(() => setI((x) => x === i ? x + 1 : x), 350)
  }
  const pct = Math.round((n / item.count) * 100)
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <Button size="sm" variant="ghost" onClick={onBack}>← الأقسام</Button>
        <p className="text-sm font-bold text-ink/60">أذكار {c.label} · {i + 1} من {list.length} · أنجزت {done}</p>
      </div>
      <Card className="p-5">
        <button onClick={tap} aria-label="عدّ" className="mx-auto block relative size-40 rounded-full active:scale-95 transition" style={{ background: `conic-gradient(${ACCENT} ${pct}%, #e7efe9 0)` }}>
          <span className="absolute inset-3 rounded-full bg-white grid place-items-center">
            <span><span className="block text-4xl font-extrabold" data-testid="dhikr-count">{n}</span><span className="text-xs text-ink/55">من {item.count} · اضغط للعدّ</span></span>
          </span>
        </button>
        <p className="mt-5 text-[1.35rem] leading-[2.3] text-center font-medium" style={{ fontFamily: '"Amiri", "Traditional Arabic", "Tajawal", serif' }} data-testid="dhikr-text">{item.text}</p>
        <p className="mt-3 text-xs text-ink/55 leading-relaxed border-t border-sand-100 pt-2"><Info size={12} className="inline ms-1" />{item.note}</p>
        <div className="flex justify-center gap-2 mt-4">
          <Button variant="outline" size="sm" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronRight size={16} />السابق</Button>
          <Button variant="ghost" size="sm" onClick={() => setProg((p) => ({ ...p, [item.id]: 0 }))}><RotateCcw size={15} />تصفير</Button>
          <Button size="sm" style={{ background: ACCENT }} disabled={i === list.length - 1} onClick={() => setI(i + 1)}>التالي<ChevronLeft size={16} /></Button>
        </div>
      </Card>
      {cat !== 'mine' && <p className="text-[11px] text-ink/45 text-center mt-2">{ADHKAR_SOURCE}</p>}
    </div>
  )
}

function AdhkarTab({ initial }) {
  const [cat, setCat] = useState(initial || null)
  const [day] = useDayLog()
  const custom = useCustomAdhkar()
  const [add, setAdd] = useState(false)
  const [f, setF] = useState({ text: '', count: 1 })
  if (cat) return <AdhkarReader cat={cat} onBack={() => setCat(null)} />
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {CATS.map((c) => (
          <button key={c.id} onClick={() => setCat(c.id)} className="text-start">
            <Card className="p-3 h-full active:scale-[.98] transition">
              <p className="font-extrabold">أذكار {c.label}</p>
              <p className="text-xs text-ink/55">{formatCount(adhkarOf(c.id, custom.items).length, 'dhikr')}{c.log && day[c.log] ? ' · ✓ أنجزتها اليوم' : ''}</p>
            </Card>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between mt-5 mb-2"><h3 className="font-extrabold">أذكاري الخاصة</h3><Button size="sm" variant="soft" onClick={() => setAdd(true)} data-testid="dhikr-add"><Plus size={15} />ذكر</Button></div>
      {custom.items.map((x) => <Card key={x.id} className="p-3 mb-2 flex gap-2 items-start"><p className="flex-1 text-sm">{x.text} <span className="text-ink/50">(×{x.count})</span></p><DeleteButton label="" onConfirm={() => custom.remove(x.id)} /></Card>)}
      <div className="flex gap-2 flex-wrap mt-2">
        <DhikrFileImport existing={custom.items} onImport={(list) => list.forEach((d) => custom.add(d))} />
        <Button variant="soft" onClick={() => setAdd(true)} data-testid="dhikr-voice-btn"><Mic size={16} />بالصوت</Button>
      </div>
      <p className="text-xs text-ink/50 mt-3">النصوص حرفيًا من «حصن المسلم» مع الحاشية (المصدر/التخريج) من الكتاب نفسه.</p>
      <Sheet open={add} onClose={() => setAdd(false)} title="ذكر خاص" footer={<Button className="w-full" disabled={!f.text.trim()} onClick={() => { custom.add({ text: f.text.trim(), count: Math.max(1, +f.count || 1) }); setF({ text: '', count: 1 }); setAdd(false) }}>حفظ</Button>}>
        <Field label="النص"><DictatedTextarea value={f.text} onChange={(t) => setF({ ...f, text: t })} /></Field>
        <Field label="العدد"><Input type="number" min="1" value={f.count} onChange={(e) => setF({ ...f, count: e.target.value })} /></Field>
      </Sheet>
    </div>
  )
}

function FastingTab() {
  const [mode, setMode] = useState('week')
  const [all, setLog] = useStore(NS, 'log', {})
  const toggleFast = (iso) => setLog((l) => ({ ...l, [iso]: { ...(l[iso] || {}), fasted: !l[iso]?.fasted } }))
  const [qada, setQada] = useQada()
  const [toast, setToast] = useState('')
  const today = todayISO()
  const start = mode === 'week' ? addDays(today, -new Date().getDay()) : today
  const days = Array.from({ length: mode === 'week' ? 7 : 30 }, (_, i) => fastingInfo(addDays(start, i)))
  const exportIcs = () => {
    const ev = upcomingFasts(today, 120).map((d) => ({ uid: `fast-${d.iso}`, allDay: true, start: d.iso, title: d.tags.map((t) => FAST_TYPES[t].label).join(' + '), description: `${d.hLabel} — ${d.tags.map((t) => FAST_TYPES[t].source).join(' | ')}`, alarmsMinutes: [240] }))
    downloadIcs('rafeqi-fasting', ev); setToast(`تم تصدير ${formatCount(ev.length, 'day', { oblique: true })} إلى التقويم (تذكير ٨ مساءً الليلة السابقة)`)
  }
  const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
  return (
    <div>
      <RamadanPanel />
      <Tabs tabs={[{ id: 'week', label: 'أسبوع' }, { id: 'month', label: '٣٠ يومًا' }]} value={mode} onChange={setMode} />
      <div className="space-y-2">
        {days.map((d) => {
          const fasted = all[d.iso]?.fasted
          const sunnah = d.tags.filter((t) => FAST_TYPES[t].kind !== 'haram')
          if (mode === 'month' && !d.tags.length) return null
          return (
            <Card key={d.iso} className={cx('p-3 flex items-center gap-3', d.iso === today && 'ring-2 ring-emerald-600/50')}>
              <div className="w-14 text-center"><p className="text-[11px] text-ink/55">{WD[d.wd]}</p><p className="text-lg font-extrabold">{d.h.d}</p></div>
              <div className="flex-1 min-w-0">
                <p className={cx('font-bold', d.haram ? 'text-red-700' : sunnah.length ? 'text-emerald-800' : 'text-ink/60')}>{d.tags.length ? d.tags.map((t) => FAST_TYPES[t].label).join(' · ') : 'يوم عادي'}</p>
                <p className="text-[11px] text-ink/50 truncate">{d.hLabel} · {fmtDate(d.iso, { day: 'numeric', month: 'long' })}{d.tags[0] ? ` · ${FAST_TYPES[d.tags[0]].source}` : ''}</p>
              </div>
              {!d.haram && d.iso <= today && (
                <Chip active={!!fasted} onClick={() => toggleFast(d.iso)}>{fasted ? '✓ صمت' : 'صمت؟'}</Chip>
              )}
            </Card>
          )
        })}
      </div>
      <Card className="p-4 mt-4">
        <p className="font-extrabold mb-2">عدّاد القضاء</p>
        <div className="flex items-center gap-3">
          <div className="flex-1"><p className="text-sm">عليّ: <b>{qada.owed}</b> يوم · قضيت: <b>{qada.done}</b> · الباقي: <b className="text-emerald-800">{Math.max(0, qada.owed - qada.done)}</b></p></div>
          <Button size="sm" variant="outline" onClick={() => setQada({ ...qada, owed: qada.owed + 1 })}><Plus size={14} />عليّ</Button>
          <Button size="sm" variant="soft" disabled={qada.done >= qada.owed} onClick={() => setQada({ ...qada, done: qada.done + 1 })}><Check size={14} />قضيت</Button>
        </div>
      </Card>
      <Button variant="soft" className="w-full mt-3" onClick={exportIcs}><CalendarPlus size={17} />أضف أيام الصيام لتقويم جوالك (.ics)</Button>
      <p className="text-[11px] text-ink/50 mt-2">التواريخ حسب تقويم أم القرى، وقد تختلف يومًا حسب رؤية الهلال. الاثنين والخميس لا يُذكّر بهما داخل رمضان.</p>
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  )
}

function WirdTab() {
  const khatmas = useKhatmas()
  const [, patch] = useDayLog()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: 'ختمتي', mode: 'days', days: 30, pagesPerDay: 5, endDate: addDays(todayISO(), 60) })
  const [note, setNote] = useState({})
  return (
    <div>
      {!khatmas.items.length && <Empty icon={BookOpen} title="ابدأ ختمة بخطتك" text="بعدد أيام، أو صفحات كل يوم، أو قبل تاريخ معيّن." />}
      {khatmas.items.map((k) => {
        const t = khatmaToday(k)
        const pct = Math.round(((k.page || 0) / MUSHAF_PAGES) * 100)
        const step = (n) => { const page = Math.max(0, Math.min(MUSHAF_PAGES, (k.page || 0) + n)); khatmas.update(k.id, { page, history: { ...(k.history || {}), [todayISO()]: Math.max(0, ((k.history || {})[todayISO()] || 0) + n) } }); if (n > 0) patch((d) => ({ wird: (d.wird || 0) + n })) }
        return (
          <Card key={k.id} className="p-4 mb-3">
            <div className="flex items-center justify-between"><p className="font-extrabold">{k.name}</p><DeleteButton label="" onConfirm={() => khatmas.remove(k.id)} /></div>
            <p className="text-sm text-ink/60">وقفت عند صفحة <b className="text-ink">{k.page || 0}</b> من {MUSHAF_PAGES} · {pct}%</p>
            <div className="h-2 rounded-full bg-sand-100 mt-2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: ACCENT }} /></div>
            {t.left ? <p className="text-sm mt-2">ورد اليوم: <b>{formatCount(t.perDay, 'page')}</b> · باقي {formatCount(t.daysLeft, 'day')}</p> : <p className="text-sm mt-2 font-bold text-emerald-700">ختمت — تقبّل الله 🤍</p>}
            <div className="flex gap-2 mt-3 flex-wrap">
              <Button size="sm" variant="outline" onClick={() => step(-1)}><Minus size={14} /></Button>
              <Button size="sm" variant="soft" onClick={() => step(1)}>+ صفحة</Button>
              <Button size="sm" style={{ background: ACCENT }} onClick={() => step(t.perDay || 1)}>قرأت ورد اليوم</Button>
            </div>
            <div className="mt-3 flex gap-2">
              <Input placeholder={`علامة/تدبّر على صفحة ${k.page || 1}`} value={note[k.id] || ''} onChange={(e) => setNote({ ...note, [k.id]: e.target.value })} />
              <Button size="sm" variant="soft" className="h-11" disabled={!note[k.id]?.trim()} onClick={() => { khatmas.update(k.id, { marks: [{ page: k.page || 1, text: note[k.id].trim(), at: todayISO() }, ...(k.marks || [])] }); setNote({ ...note, [k.id]: '' }) }}>حفظ</Button>
            </div>
            {(k.marks || []).slice(0, 3).map((m, i) => <p key={i} className="text-xs text-ink/60 mt-1">📌 ص {m.page}: {m.text}</p>)}
          </Card>
        )
      })}
      <Button className="w-full" style={{ background: ACCENT }} onClick={() => setOpen(true)}><Plus size={17} />ختمة جديدة</Button>
      <p className="text-[11px] text-ink/50 mt-2">الحساب على مصحف المدينة (٦٠٤ صفحات). اقرأ من مصحفك حاليًا.</p>
      <Sheet open={open} onClose={() => setOpen(false)} title="ختمة جديدة" footer={<Button className="w-full" onClick={() => { khatmas.add({ ...f, start: todayISO(), page: 0, marks: [], history: {} }); setOpen(false) }}>ابدأ</Button>}>
        <Field label="الاسم"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="flex gap-2 mb-3">{[['days', 'بعدد أيام'], ['pages', 'صفحات يوميًا'], ['date', 'قبل تاريخ']].map(([id, l]) => <Chip key={id} active={f.mode === id} onClick={() => setF({ ...f, mode: id })}>{l}</Chip>)}</div>
        {f.mode === 'days' && <Field label="عدد الأيام"><Input type="number" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} /></Field>}
        {f.mode === 'pages' && <Field label="صفحات كل يوم"><Input type="number" value={f.pagesPerDay} onChange={(e) => setF({ ...f, pagesPerDay: e.target.value })} /></Field>}
        {f.mode === 'date' && <Field label="أختم قبل"><Input type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>}
      </Sheet>
    </div>
  )
}

export default function SakinaPage({ module }) {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'today'
  const loc = useLocation()
  const now = useNow(60000)
  const night = nightNow(loc, now)
  useSakinaReminders()
  const go = (t, cat) => setParams(cat ? { tab: t, cat } : { tab: t })
  return (
    <div className={cx('min-h-full transition-colors', night && 'bg-[#f3ead8]')} data-night={night ? '1' : '0'}>
      <Page title={module.title} subtitle="أذكار · مواقيت · صيام · ورد" icon={MoonStar} accent={ACCENT}
        actions={canNotify() && permission() !== 'granted' ? <Button size="sm" variant="soft" onClick={askPermission}><BellRing size={15} />التنبيهات</Button> : null}>
      <Siblings ids={['prayer', 'adhkar', 'zakat']} />
        <Tabs value={tab} onChange={(t) => go(t)} tabs={[
          { id: 'today', label: 'يومي', icon: Sunrise }, { id: 'adhkar', label: 'أذكاري', icon: Sparkles },
          { id: 'fasting', label: 'صيامي', icon: CalendarDays }, { id: 'wird', label: 'وردي', icon: BookOpen }, { id: 'more', label: 'المزيد' },
        ]} />
        {tab === 'today' && <TodayTab go={go} />}
        {tab === 'adhkar' && <AdhkarTab key={params.get('cat') || ''} initial={params.get('cat')} />}
        {tab === 'fasting' && <FastingTab />}
        {tab === 'wird' && <WirdTab />}
        {tab === 'more' && <MoreTab />}
      </Page>
    </div>
  )
}

export function SakinaWidget() {
  const loc = useLocation()
  const now = useNow(30000)
  const nav = useNavigate()
  useSakinaReminders()
  const { next, ms } = nextPrayer(loc, now)
  const tomorrow = fastingInfo(addDays(todayISO(), 1))
  const tf = !tomorrow.haram && tomorrow.tags.filter((t) => FAST_TYPES[t].kind === 'sunnah')[0]
  return (
    <button className="w-full text-start" onClick={() => nav('/sakina')}>
      <Card className="p-3 bg-gradient-to-l from-emerald-50 to-white border-emerald-100">
        <p className="font-extrabold flex items-center gap-1.5"><MoonStar size={18} style={{ color: ACCENT }} />{next.label} بعد {fmtCountdown(ms)} <span className="text-xs text-ink/50 font-bold">({fmtTime(next.time)})</span></p>
        <p className="text-xs text-ink/60 mt-0.5">{fmtHijri(now)}{tf ? ` · غدًا ${FAST_TYPES[tf].label}` : ''}</p>
      </Card>
    </button>
  )
}
