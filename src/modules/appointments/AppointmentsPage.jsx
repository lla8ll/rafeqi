import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, Plus, MapPin, CalendarPlus, Bell, ChevronDown } from 'lucide-react'
import { Page, Card, Button, IconButton, Empty, Sheet, Field, Input, Textarea, Select, Chip, DeleteButton, DemoBadge, cx } from '../../components/ui.jsx'
import { useCollection } from '../../core/storage.js'
import { downloadIcs } from '../../core/ics.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, todayISO, daysBetween, toDate } from '../../core/format.js'
import { formatCount } from '../../core/plural.js'

export const CATS = [
  { id: 'health', label: 'صحة', emoji: '🩺', color: '#0f766e' },
  { id: 'work', label: 'عمل', emoji: '💼', color: '#7a1f2b' },
  { id: 'family', label: 'عائلة', emoji: '👨‍👩‍👧', color: '#f2711c' },
  { id: 'gov', label: 'معاملات', emoji: '🏛️', color: '#4f46e5' },
  { id: 'car', label: 'سيارة', emoji: '🚗', color: '#475569' },
  { id: 'other', label: 'أخرى', emoji: '📌', color: '#a83445' },
]
const cat = (id) => CATS.find((c) => c.id === id) || CATS.at(-1)
const REMIND = [{ v: 0, l: 'بدون' }, { v: 15, l: 'قبل ١٥ دقيقة' }, { v: 60, l: 'قبل ساعة' }, { v: 1440, l: 'قبل يوم' }]

/** ملف .ics يضيف الموعد لتقويم الجهاز (آيفون/قوقل) مع تنبيه حقيقي */
export function downloadApptIcs(a) {
  const start = new Date(`${a.date}T${a.time || '09:00'}`)
  downloadIcs(a.title || 'موعد', [{ uid: a.id, title: a.title, location: a.location, description: a.notes, start, end: new Date(start.getTime() + (a.duration || 60) * 60000), alarmsMinutes: a.remind ? [a.remind] : [] }])
}

function ApptSheet({ open, onClose, initial, onSave }) {
  const blank = { title: '', date: todayISO(), time: '10:00', duration: 60, location: '', category: 'health', notes: '', remind: 60 }
  const [f, setF] = useState(blank)
  useEffect(() => { if (open) setF(initial ? { ...blank, ...initial } : blank) }, [open, initial]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل الموعد' : 'موعد جديد'}
      footer={<Button className="w-full" disabled={!f.title.trim() || !f.date} onClick={() => { onSave({ ...f, title: f.title.trim(), demo: false }); onClose() }}>حفظ الموعد</Button>}>
      <Field label="الموعد"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="مثال: موعد طبيب الأسنان" /></Field>
      <div className="flex gap-2 flex-wrap mb-3">{CATS.map((c) => <Chip key={c.id} type="button" active={f.category === c.id} onClick={() => setF({ ...f, category: c.id })}>{c.emoji} {c.label}</Chip>)}</div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="التاريخ"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="الوقت"><Input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
      </div>
      <Field label="المكان"><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="العيادة، المكتب…" /></Field>
      <Field label="التذكير" hint="يعمل التذكير عند إضافة الموعد لتقويم جهازك بزر «أضف للتقويم».">
        <Select value={f.remind} onChange={(e) => setF({ ...f, remind: +e.target.value })}>{REMIND.map((r) => <option key={r.v} value={r.v}>{r.l}</option>)}</Select>
      </Field>
      <Field label="ملاحظات"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
    </Sheet>
  )
}

function ApptCard({ a, onEdit, onDelete }) {
  const c = cat(a.category)
  const d = daysBetween(todayISO(), a.date)
  return (
    <Card className="p-3">
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-14 rounded-xl text-center py-1.5 text-white" style={{ background: c.color }}>
          <p className="text-lg font-extrabold leading-none">{toDate(a.date).getDate()}</p>
          <p className="text-[10px] opacity-90">{fmtDate(a.date, { month: 'short' })}</p>
        </div>
        <button className="flex-1 min-w-0 text-start" onClick={onEdit}>
          <p className="font-extrabold truncate">{c.emoji} {a.title} <DemoBadge show={a.demo} /></p>
          <p className="text-xs text-ink/60">{fmtDate(a.date, { weekday: 'long' })} · {a.time}{d === 0 ? ' · اليوم' : d === 1 ? ' · غدًا' : d > 1 ? ` · بعد ${formatCount(d, 'day', { oblique: true })}` : ''}</p>
          {a.location && <p className="text-xs text-ink/50 flex items-center gap-1 mt-0.5"><MapPin size={12} />{a.location}</p>}
        </button>
      </div>
      <div className="flex gap-1 mt-2 justify-end">
        {a.remind > 0 && <span className="text-[11px] text-ink/50 flex items-center gap-1 me-auto"><Bell size={12} />{REMIND.find((r) => r.v === a.remind)?.l}</span>}
        <Button size="sm" variant="ghost" onClick={() => downloadApptIcs(a)}><CalendarPlus size={15} />أضف للتقويم</Button>
        <DeleteButton label="" onConfirm={onDelete} />
      </div>
    </Card>
  )
}

export default function AppointmentsPage() {
  const appts = useCollection('appointments', 'items', [])
  const [newOpen, setNewOpen] = useNewParam()
  const [edit, setEdit] = useState(null)
  const [showPast, setShowPast] = useState(false)
  const today = todayISO()
  const { upcoming, past } = useMemo(() => {
    const s = [...appts.items].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
    return { upcoming: s.filter((a) => a.date >= today), past: s.filter((a) => a.date < today).reverse() }
  }, [appts.items, today])
  return (
    <Page title="المواعيد" subtitle="مواعيدك القادمة في مكان واحد" icon={CalendarClock} accent="#0f766e" back="/"
      actions={<IconButton label="موعد جديد" onClick={() => setNewOpen(true)}><Plus size={22} /></IconButton>}>
      <div className="space-y-2">
        {upcoming.map((a) => <ApptCard key={a.id} a={a} onEdit={() => setEdit(a)} onDelete={() => appts.remove(a.id)} />)}
      </div>
      {upcoming.length === 0 && <Empty icon={CalendarClock} title="لا توجد مواعيد قادمة" action={<Button onClick={() => setNewOpen(true)}><Plus size={18} />موعد جديد</Button>} />}
      {past.length > 0 && (
        <div className="mt-6">
          <button className="flex items-center gap-1 text-sm font-bold text-ink/60 mb-2" onClick={() => setShowPast(!showPast)}>
            <ChevronDown size={16} className={cx('transition', showPast && 'rotate-180')} />المواعيد السابقة ({past.length})
          </button>
          {showPast && <div className="space-y-2 opacity-70">{past.map((a) => <ApptCard key={a.id} a={a} onEdit={() => setEdit(a)} onDelete={() => appts.remove(a.id)} />)}</div>}
        </div>
      )}
      <ApptSheet open={newOpen || !!edit} initial={edit} onClose={() => { setNewOpen(false); setEdit(null) }} onSave={(v) => (edit ? appts.update(edit.id, v) : appts.add(v))} />
    </Page>
  )
}

export function AppointmentsWidget() {
  const appts = useCollection('appointments', 'items', [])
  const nav = useNavigate()
  const next = [...appts.items].filter((a) => a.date >= todayISO()).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0]
  return (
    <button className="text-start w-full" onClick={() => nav('/appointments')}>
      <Card className="p-3 h-full">
        <p className="font-extrabold flex items-center gap-1.5 mb-1"><CalendarClock size={18} className="text-teal-700" />الموعد القادم</p>
        {next ? <>
          <p className="font-extrabold text-maroon-700 truncate">{next.title}</p>
          <p className="text-[11px] text-ink/70">{fmtDate(next.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {next.time}</p>
        </> : <p className="text-[11px] text-ink/70">لا توجد مواعيد</p>}
      </Card>
    </button>
  )
}
