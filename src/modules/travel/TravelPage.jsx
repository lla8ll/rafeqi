import { Siblings, SharedPacking } from '../unified/Shared.jsx'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plane, Plus, Luggage, FileText, Wallet, Route as RouteIcon, ChevronLeft, Sparkles } from 'lucide-react'
import { Page, Card, Button, IconButton, Tabs, Empty, Sheet, Field, Input, Select, Chip, Checkbox, DeleteButton, DemoBadge, cx } from '../../components/ui.jsx'
import { useCollection, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, fmtShortDate, fmtMoney, todayISO, addDaysISO, daysBetween, toDate } from '../../core/format.js'
import { formatCount } from '../../core/plural.js'

import { CLIMATES, packingTemplate, docsTemplate } from './templates.js'
export { CLIMATES, packingTemplate, docsTemplate }
const CURRENCIES = ['SAR', 'USD', 'EUR', 'AED', 'TRY', 'GBP', 'EGP']

function TripSheet({ open, onClose, onSave }) {
  const blank = { destination: '', start: addDaysISO(14), end: addDaysISO(19), climate: 'mild', travelers: 'أنا' }
  const [f, setF] = useState(blank)
  useEffect(() => { if (open) setF(blank) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const submit = () => {
    const travelers = f.travelers.split(/[,،]/).map((x) => x.trim()).filter(Boolean)
    onSave({ destination: f.destination.trim(), start: f.start, end: f.end, climate: f.climate, travelers, packing: travelers.flatMap((t) => packingTemplate(f.climate, t)), docs: docsTemplate(), expenses: [], itinerary: {}, currency: 'SAR' })
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="رحلة جديدة" footer={<Button className="w-full" disabled={!f.destination.trim() || !f.start || !f.end || f.end < f.start} onClick={submit}>إنشاء الرحلة</Button>}>
      <Field label="الوجهة"><Input value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })} placeholder="مثال: أبها، إسطنبول" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="من"><Input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
        <Field label="إلى"><Input type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
      </div>
      <Field label="الطقس المتوقع" hint="نجهّز لك قائمة الشنطة حسب الطقس.">
        <div className="flex gap-2 flex-wrap">{CLIMATES.map((c) => <Chip key={c.id} type="button" active={f.climate === c.id} onClick={() => setF({ ...f, climate: c.id })}>{c.emoji} {c.label}</Chip>)}</div>
      </Field>
      <Field label="المسافرون" hint="افصل الأسماء بفاصلة — شنطة لكل مسافر"><Input value={f.travelers} onChange={(e) => setF({ ...f, travelers: e.target.value })} /></Field>
    </Sheet>
  )
}

export default function TravelPage() {
  const trips = useCollection('travel', 'trips', [])
  const [newOpen, setNewOpen] = useNewParam()
  const nav = useNavigate()
  const sorted = [...trips.items].sort((a, b) => a.start.localeCompare(b.start))
  return (
    <Page title="السفر" subtitle="شنطة لكل مسافر، الأوراق، المصاريف والبرنامج" icon={Plane} accent="#4f46e5" back="/"
      actions={<IconButton label="رحلة جديدة" onClick={() => setNewOpen(true)}><Plus size={22} /></IconButton>}>
      <Siblings ids={['packing']} />
      <SharedPacking />
      <div className="space-y-3">
        {sorted.map((t) => {
          const until = daysBetween(todayISO(), t.start)
          const packed = t.packing.filter((p) => p.done).length
          const pct = t.packing.length ? Math.round((packed / t.packing.length) * 100) : 0
          const c = CLIMATES.find((x) => x.id === t.climate)
          return (
            <button key={t.id} className="block w-full text-start" onClick={() => nav(`/travel/${t.id}`)}>
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{c?.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-lg truncate">{t.destination} <DemoBadge show={t.demo} /></p>
                    <p className="text-xs text-ink/60">{fmtShortDate(t.start)} ← {fmtShortDate(t.end)} · {formatCount(daysBetween(t.start, t.end) + 1, 'day')}</p>
                  </div>
                  <span className={cx('text-xs font-bold rounded-full px-2 py-1', until > 0 ? 'bg-indigo-50 text-indigo-700' : until >= -daysBetween(t.start, t.end) ? 'bg-emerald-50 text-emerald-700' : 'bg-sand-100 text-ink/50')}>
                    {until > 0 ? `بعد ${formatCount(until, 'day', { oblique: true })}` : until >= -daysBetween(t.start, t.end) ? 'جارية' : 'انتهت'}
                  </span>
                  <ChevronLeft size={18} className="text-ink/30" />
                </div>
                <div className="mt-3 h-2 rounded-full bg-sand-100 overflow-hidden"><div className="h-full bg-gradient-to-l from-ember-400 to-maroon-600" style={{ width: `${pct}%` }} /></div>
                <p className="text-[11px] text-ink/50 mt-1">الشنطة جاهزة {pct}% · {t.travelers.length} مسافر</p>
              </Card>
            </button>
          )
        })}
      </div>
      {trips.items.length === 0 && <Empty icon={Plane} title="لا توجد رحلات" text="أنشئ رحلة ونجهّز لك الشنطة والأوراق تلقائيًا." action={<Button onClick={() => setNewOpen(true)}><Plus size={18} />رحلة جديدة</Button>} />}
      <TripSheet open={newOpen} onClose={() => setNewOpen(false)} onSave={(t) => { const n = trips.add(t); nav(`/travel/${n.id}`) }} />
    </Page>
  )
}

function CheckList({ items, onToggle, onRemove, onAdd, placeholder }) {
  const [v, setV] = useState('')
  return (
    <>
      <form className="flex gap-2 mb-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV('') } }}>
        <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
        <Button type="submit" aria-label="إضافة" className="shrink-0 w-11 px-0"><Plus size={20} /></Button>
      </form>
      <Card className="divide-y divide-sand-100">
        {items.map((i) => (
          <div key={i.id} className="flex items-center gap-3 px-3 py-2.5">
            <Checkbox checked={i.done} onChange={() => onToggle(i.id)} label={i.name} />
            <span className={cx('flex-1 font-bold text-sm', i.done && 'line-through text-ink/40')}>{i.name}</span>
            <DeleteButton label="" onConfirm={() => onRemove(i.id)} />
          </div>
        ))}
        {items.length === 0 && <p className="text-sm text-ink/50 p-3">القائمة فارغة</p>}
      </Card>
    </>
  )
}

export function TripPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const trips = useCollection('travel', 'trips', [])
  const [tab, setTab] = useState('packing')
  const [who, setWho] = useState(null)
  const [exp, setExp] = useState({ label: '', amount: '', currency: 'SAR' })
  const [stop, setStop] = useState({ time: '', text: '' })
  const [day, setDay] = useState(null)
  const t = trips.items.find((x) => x.id === id)
  if (!t) return <Page title="الرحلة" back="/travel"><Empty icon={Plane} title="الرحلة غير موجودة" action={<Button onClick={() => nav('/travel')}>رحلاتي</Button>} /></Page>
  const up = (patch) => trips.update(t.id, patch)
  const traveler = who && t.travelers.includes(who) ? who : t.travelers[0]
  const days = Array.from({ length: daysBetween(t.start, t.end) + 1 }, (_, i) => addDaysISO(i, toDate(t.start)))
  const curDay = day && days.includes(day) ? day : days[0]
  const totals = t.expenses.reduce((m, e) => ({ ...m, [e.currency]: (m[e.currency] || 0) + Number(e.amount || 0) }), {})
  const toggleIn = (key, iid) => up((x) => ({ [key]: x[key].map((i) => (i.id === iid ? { ...i, done: !i.done } : i)) }))
  const removeIn = (key, iid) => up((x) => ({ [key]: x[key].filter((i) => i.id !== iid) }))

  return (
    <Page title={t.destination} subtitle={`${fmtDate(t.start, { day: 'numeric', month: 'long' })} — ${fmtDate(t.end, { day: 'numeric', month: 'long' })}`} back="/travel">
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'packing', label: 'الشنطة', icon: Luggage }, { id: 'docs', label: 'الأوراق', icon: FileText },
        { id: 'plan', label: 'البرنامج', icon: RouteIcon }, { id: 'money', label: 'المصاريف', icon: Wallet },
      ]} />
      {tab === 'packing' && (<>
        <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar">
          {t.travelers.map((n) => { const mine = t.packing.filter((p) => p.traveler === n); return <Chip key={n} active={traveler === n} onClick={() => setWho(n)}>🧳 {n} · {mine.filter((p) => p.done).length}/{mine.length}</Chip> })}
        </div>
        <CheckList items={t.packing.filter((p) => p.traveler === traveler)} placeholder={`أضف غرضًا لشنطة ${traveler}`}
          onAdd={(name) => up((x) => ({ packing: [...x.packing, { id: uid(), traveler, name, done: false }] }))}
          onToggle={(iid) => toggleIn('packing', iid)} onRemove={(iid) => removeIn('packing', iid)} />
        <Button variant="ghost" className="w-full mt-3" onClick={() => {
          const have = new Set(t.packing.filter((p) => p.traveler === traveler).map((p) => p.name))
          up((x) => ({ packing: [...x.packing, ...packingTemplate(x.climate, traveler).filter((p) => !have.has(p.name))] }))
        }}><Sparkles size={16} />أكمل القائمة حسب الطقس</Button>
      </>)}
      {tab === 'docs' && <CheckList items={t.docs} placeholder="مستند آخر…" onAdd={(name) => up((x) => ({ docs: [...x.docs, { id: uid(), name, done: false }] }))} onToggle={(iid) => toggleIn('docs', iid)} onRemove={(iid) => removeIn('docs', iid)} />}
      {tab === 'plan' && (<>
        <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar">
          {days.map((d, i) => <Chip key={d} active={curDay === d} onClick={() => setDay(d)}>اليوم {i + 1} · {fmtShortDate(d)}</Chip>)}
        </div>
        <form className="flex gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); if (!stop.text.trim()) return; up((x) => ({ itinerary: { ...x.itinerary, [curDay]: [...(x.itinerary[curDay] || []), { id: uid(), ...stop, text: stop.text.trim() }].sort((a, b) => (a.time || '').localeCompare(b.time || '')) } })); setStop({ time: '', text: '' }) }}>
          <Input type="time" className="w-28" value={stop.time} onChange={(e) => setStop({ ...stop, time: e.target.value })} aria-label="الوقت" />
          <Input value={stop.text} onChange={(e) => setStop({ ...stop, text: e.target.value })} placeholder="نشاط أو مكان" aria-label="النشاط" />
          <Button type="submit" aria-label="إضافة" className="shrink-0 w-11 px-0"><Plus size={20} /></Button>
        </form>
        <div className="relative ps-5 border-s-2 border-maroon-100 space-y-3">
          {(t.itinerary[curDay] || []).map((s) => (
            <div key={s.id} className="relative">
              <span className="absolute -start-[27px] top-3 size-3 rounded-full bg-ember-500 ring-4 ring-sand-50" />
              <Card className="p-3 flex items-center gap-2"><span className="text-xs font-bold text-maroon-600 w-12 tabular-nums">{s.time || '—'}</span><span className="flex-1 font-bold text-sm">{s.text}</span>
                <DeleteButton label="" onConfirm={() => up((x) => ({ itinerary: { ...x.itinerary, [curDay]: x.itinerary[curDay].filter((y) => y.id !== s.id) } }))} /></Card>
            </div>
          ))}
          {!(t.itinerary[curDay] || []).length && <p className="text-sm text-ink/50">لا يوجد برنامج لهذا اليوم بعد.</p>}
        </div>
      </>)}
      {tab === 'money' && (<>
        <Card className="p-4 mb-3 bg-gradient-to-l from-maroon-700 to-maroon-600 text-white border-0">
          <p className="text-xs opacity-80">إجمالي المصاريف</p>
          {Object.keys(totals).length ? Object.entries(totals).map(([c, v]) => <p key={c} className="text-2xl font-extrabold">{fmtMoney(v, c)}</p>) : <p className="text-2xl font-extrabold">{fmtMoney(0)}</p>}
        </Card>
        <form className="grid grid-cols-6 gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); if (!exp.label.trim() || !exp.amount) return; up((x) => ({ expenses: [{ id: uid(), ...exp, label: exp.label.trim(), date: todayISO() }, ...x.expenses] })); setExp({ ...exp, label: '', amount: '' }) }}>
          <Input className="col-span-6" value={exp.label} onChange={(e) => setExp({ ...exp, label: e.target.value })} placeholder="البند (فندق، أكل، مواصلات…)" aria-label="البند" />
          <Input className="col-span-3" inputMode="decimal" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value.replace(/[^\d.]/g, '') })} placeholder="المبلغ" aria-label="المبلغ" />
          <Select className="col-span-2" value={exp.currency} onChange={(e) => setExp({ ...exp, currency: e.target.value })} aria-label="العملة">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
          <Button type="submit" aria-label="إضافة" className="col-span-1 px-0"><Plus size={20} /></Button>
        </form>
        <Card className="divide-y divide-sand-100">
          {t.expenses.map((e) => (
            <div key={e.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex-1 font-bold text-sm">{e.label}</span>
              <span className="text-sm font-extrabold text-maroon-700">{fmtMoney(e.amount, e.currency)}</span>
              <DeleteButton label="" onConfirm={() => removeIn('expenses', e.id)} />
            </div>
          ))}
          {t.expenses.length === 0 && <p className="text-sm text-ink/50 p-3">لا توجد مصاريف بعد</p>}
        </Card>
        <p className="text-[11px] text-ink/50 mt-2">المجاميع منفصلة لكل عملة (تحويل العملات يحتاج خدمة أسعار صرف).</p>
      </>)}
      <div className="mt-8 flex justify-center"><DeleteButton label="حذف الرحلة" onConfirm={() => { trips.remove(t.id); nav('/travel') }} /></div>
    </Page>
  )
}

export function TravelWidget() {
  const trips = useCollection('travel', 'trips', [])
  const nav = useNavigate()
  const next = [...trips.items].filter((t) => t.end >= todayISO()).sort((a, b) => a.start.localeCompare(b.start))[0]
  if (!next) return null
  const until = daysBetween(todayISO(), next.start)
  const pct = next.packing.length ? Math.round((next.packing.filter((p) => p.done).length / next.packing.length) * 100) : 0
  return (
    <button className="w-full text-start" onClick={() => nav(`/travel/${next.id}`)}>
      <Card className="p-4 flex items-center gap-3 bg-gradient-to-l from-indigo-50 to-white">
        <span className="grid place-items-center size-11 rounded-xl bg-indigo-600 text-white"><Plane size={22} className="flip-rtl" /></span>
        <div className="flex-1 min-w-0">
          <p className="font-extrabold truncate">رحلتك إلى {next.destination}</p>
          <p className="text-xs text-ink/60">{until > 0 ? `بعد ${formatCount(until, 'day', { oblique: true })}` : 'جارية الآن'} · الشنطة {pct}%</p>
        </div>
        <ChevronLeft size={18} className="text-ink/30" />
      </Card>
    </button>
  )
}
