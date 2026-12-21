import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CarFront, Plus, Gauge, Wrench, Fuel, FileText, Route, Mic, Square, CalendarPlus, BatteryCharging, MapPin, AlertTriangle, Camera, Pencil } from 'lucide-react'
import { Page, Card, Button, Tabs, Chip, Sheet, Field, Input, Textarea, Select, Empty, DeleteButton, DemoBadge, Toast, PhotoPicker, BlobImage, cx } from '../../components/ui.jsx'
import { Siren } from 'lucide-react'
import DualDateInput from '../../components/DualDateInput.jsx'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, fmtMoney, todayISO, daysBetween } from '../../core/format.js'
import { formatHijri } from '../../core/hijri.js'
import { downloadIcs } from '../../core/ics.js'
import { saveBlob, compressImage, uid, useBlobUrl } from '../../core/storage.js'
import { permission, askPermission, notifyOnce, canNotify } from '../../core/notify.js'
import { useRecorder, recordingSupported, fmtDur } from '../agenda/recorder.js'
import { ACCENT, NS, TYPES, typeOf, PAPERS, tasksFor, taskStatus, fuelStats, monthlySpend, chargeStats, useVehicles, useServices, useFuel, useCharges, useTrips, usePapers, useVNotes } from './store.js'
import { formatCount } from '../../core/plural.js'
import DashboardGuide from './DashboardGuide.jsx'

const km = (n) => `${Math.round(n).toLocaleString('en-US')} كم`
const ST = { late: { label: 'متأخر', cls: 'bg-red-100 text-red-700', bar: '#dc2626' }, soon: { label: 'قريب', cls: 'bg-amber-100 text-amber-700', bar: '#f59e0b' }, ok: { label: 'جيد', cls: 'bg-emerald-100 text-emerald-700', bar: '#059669' } }
const paperLeft = (p) => (p.expiry ? daysBetween(todayISO(), p.expiry) : null)

function GaugeArc({ value, max, label, sub }) {
  const r = Math.max(0, Math.min(1, value / max))
  const a = Math.PI * (1 - r)
  const x = 60 + 48 * Math.cos(a), y = 60 - 48 * Math.sin(a)
  const color = r < 0.1 ? '#dc2626' : r < 0.25 ? '#f59e0b' : '#38bdf8'
  return (
    <div className="text-center">
      <svg viewBox="0 0 120 70" className="w-44 mx-auto" aria-hidden>
        <path d="M12 60 A48 48 0 0 1 108 60" fill="none" stroke="#ffffff22" strokeWidth="10" strokeLinecap="round" />
        <path d={`M12 60 A48 48 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />
        <line x1="60" y1="60" x2={x} y2={y} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /><circle cx="60" cy="60" r="4" fill="#fff" />
      </svg>
      <p className="text-2xl font-extrabold -mt-2" data-testid="gauge-value">{label}</p><p className="text-xs text-white/70">{sub}</p>
    </div>
  )
}

function VehicleSheet({ open, onClose, initial, onSave, defaultType }) {
  const blank = { type: defaultType || 'car', name: '', make: '', model: '', year: '', plate: '', odometer: '', fuelType: '91', ratedRange: '', batteryWh: '', batteryHealth: '', photoId: null }
  const [f, setF] = useState(blank)
  useEffect(() => { if (open) setF(initial ? { ...blank, ...initial } : { ...blank, type: defaultType || 'car' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const ev = f.type === 'scooter'
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل المركبة' : 'مركبة جديدة'} footer={<Button className="w-full" style={{ background: ACCENT }} disabled={!f.name.trim()} onClick={() => { const odo = +f.odometer || 0; onSave({ ...f, name: f.name.trim(), odometer: odo, ...(initial ? {} : { baseOdo: odo, baseDate: todayISO() }), demo: false }); onClose() }}>حفظ</Button>}>
      <Field label="النوع"><div className="flex gap-1.5 flex-wrap">{TYPES.map((t) => <Chip key={t.id} type="button" active={f.type === t.id} onClick={() => set({ type: t.id })}>{t.emoji} {t.label}</Chip>)}</div></Field>
      <Field label="الاسم"><Input value={f.name} placeholder={ev ? 'سكوتري' : 'سيارة العائلة'} onChange={(e) => set({ name: e.target.value })} /></Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="الشركة"><Input value={f.make} onChange={(e) => set({ make: e.target.value })} /></Field>
        <Field label="الموديل"><Input value={f.model} onChange={(e) => set({ model: e.target.value })} /></Field>
        <Field label="السنة"><Input type="number" value={f.year} onChange={(e) => set({ year: e.target.value })} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="العداد (كم)"><Input type="number" inputMode="numeric" value={f.odometer} onChange={(e) => set({ odometer: e.target.value })} /></Field>
        {!ev ? <Field label="اللوحة"><Input value={f.plate} onChange={(e) => set({ plate: e.target.value })} /></Field>
          : <Field label="المدى حسب الشركة (كم)"><Input type="number" value={f.ratedRange} onChange={(e) => set({ ratedRange: e.target.value })} /></Field>}
      </div>
      {!ev && <Field label="الوقود"><Select value={f.fuelType} onChange={(e) => set({ fuelType: e.target.value })}><option value="91">بنزين 91</option><option value="95">بنزين 95</option><option value="diesel">ديزل</option><option value="hybrid">هجين</option></Select></Field>}
      {ev && <div className="grid grid-cols-2 gap-2"><Field label="سعة البطارية (Wh)"><Input type="number" value={f.batteryWh} onChange={(e) => set({ batteryWh: e.target.value })} /></Field><Field label="صحة البطارية (٪)" hint="من تطبيق الشركة إن توفّر"><Input type="number" value={f.batteryHealth} onChange={(e) => set({ batteryHealth: e.target.value })} /></Field></div>}
      <Field label="صورة المركبة"><PhotoPicker photoId={f.photoId} onPick={async (file) => { const id = `veh-${uid()}`; await saveBlob(id, await compressImage(file)); set({ photoId: id }) }} onClear={() => set({ photoId: null })} /></Field>
    </Sheet>
  )
}

export default function VehiclesPage({ module }) {
  const vs = useVehicles()
  const services = useServices()
  const papers = usePapers()
  const [params, setParams] = useSearchParams()
  const type = params.get('type') || 'all'
  const [open, setOpen] = useNewParam()
  const list = vs.items.filter((v) => type === 'all' || v.type === type)
  return (
    <Page title={module.title} subtitle="صيانة · وقود وشحن · أوراق وتجديدات" icon={CarFront} accent={ACCENT}
      actions={<Button size="sm" style={{ background: ACCENT }} onClick={() => setOpen(true)}><Plus size={16} />مركبة</Button>}>
      <Tabs value={type} onChange={(t) => setParams(t === 'all' ? {} : { type: t })} tabs={[{ id: 'all', label: 'الكل', count: vs.items.length }, ...TYPES.map((t) => ({ id: t.id, label: `${t.emoji} ${t.label}`, count: vs.items.filter((v) => v.type === t.id).length }))]} />
      {!list.length && <Empty icon={CarFront} title="أضف مركبتك" text="سيارة، دباب، أو سكوتر كهربائي — لكل نوع صيانته." action={<Button style={{ background: ACCENT }} onClick={() => setOpen(true)}><Plus size={16} />إضافة</Button>} />}
      <div className="space-y-3">
        {list.map((v) => {
          const sts = tasksFor(v).map((t) => ({ t, s: taskStatus(v, t, services.items) })).filter((x) => x.s.status !== 'log')
          const late = sts.filter((x) => x.s.status === 'late').length, soon = sts.filter((x) => x.s.status === 'soon').length
          const pl = papers.items.filter((p) => p.vehicleId === v.id && paperLeft(p) != null && paperLeft(p) <= 30).length
          return (
            <Link key={v.id} to={`/vehicles/${v.id}`} className="block">
              <Card className="p-3 flex items-center gap-3 active:scale-[.99] transition">
                <div className="size-16 rounded-2xl overflow-hidden bg-sky-50 grid place-items-center text-3xl shrink-0"><BlobImage id={v.photoId} className="size-full object-cover" fallback={typeOf(v.type).emoji} /></div>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold truncate">{v.name} <DemoBadge show={v.demo} /></p>
                  <p className="text-xs text-ink/55 truncate">{typeOf(v.type).label} · {[v.make, v.model, v.year].filter(Boolean).join(' ')} · {km(v.odometer || 0)}</p>
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {late > 0 && <span className="text-[11px] font-bold rounded-full px-2 bg-red-100 text-red-700">{late} متأخر</span>}
                    {soon > 0 && <span className="text-[11px] font-bold rounded-full px-2 bg-amber-100 text-amber-700">{soon} قريب</span>}
                    {pl > 0 && <span className="text-[11px] font-bold rounded-full px-2 bg-sky-100 text-sky-700">{pl} تجديد</span>}
                    {!late && !soon && !pl && <span className="text-[11px] font-bold rounded-full px-2 bg-emerald-100 text-emerald-700">كل شيء تمام</span>}
                  </div>
                </div>
              </Card>
            </Link>
          )
        })}
      </div>
      <p className="text-[11px] text-ink/50 mt-4">فترات الصيانة إرشادية عامة — عدّلها حسب كتيّب الشركة المصنّعة لمركبتك.</p>
      <VehicleSheet open={open} onClose={() => setOpen(false)} defaultType={type === 'all' ? 'car' : type} onSave={(v) => vs.add(v)} />
    </Page>
  )
}

/* ---------------- تفاصيل المركبة ---------------- */
function OdoSheet({ v, open, onClose, onSave }) {
  const [val, setVal] = useState('')
  const [photo, setPhoto] = useState(null)
  useEffect(() => { if (open) { setVal(String(v.odometer || '')); setPhoto(null) } }, [open, v.odometer])
  return (
    <Sheet open={open} onClose={onClose} title="قراءة العداد" footer={<Button className="w-full" style={{ background: ACCENT }} disabled={!(+val >= 0)} onClick={() => { onSave(+val, photo); onClose() }}>حفظ</Button>}>
      <Field label="الكيلومترات الحالية" hint={+val < (v.odometer || 0) ? 'تنبيه: أقل من القراءة السابقة' : ''}><Input type="number" inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value)} autoFocus /></Field>
      <Field label="صورة العداد (للتوثيق)">
        <PhotoPicker photoId={photo} onPick={async (file) => { const id = `veh-${uid()}`; await saveBlob(id, await compressImage(file)); setPhoto(id) }} onClear={() => setPhoto(null)} />
      </Field>
    </Sheet>
  )
}

function ServiceSheet({ v, task, open, onClose, onSave }) {
  const [f, setF] = useState({})
  useEffect(() => { if (open) setF({ taskId: task?.id || tasksFor(v)[0].id, date: todayISO(), odo: v.odometer || '', cost: '', shop: '', note: '', warrantyMonths: '' }) }, [open, task, v])
  return (
    <Sheet open={open} onClose={onClose} title="تسجيل صيانة" footer={<Button className="w-full" style={{ background: ACCENT }} onClick={() => { onSave({ ...f, odo: +f.odo || 0, cost: +f.cost || 0, warrantyMonths: +f.warrantyMonths || 0, vehicleId: v.id }); onClose() }}>حفظ</Button>}>
      <Field label="البند"><Select value={f.taskId} onChange={(e) => setF({ ...f, taskId: e.target.value })}>{tasksFor(v).map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.label}</option>)}</Select></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="التاريخ"><Input type="date" value={f.date || ''} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="العداد"><Input type="number" value={f.odo} onChange={(e) => setF({ ...f, odo: e.target.value })} /></Field>
        <Field label="التكلفة (ر.س)"><Input type="number" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></Field>
        <Field label="ضمان القطعة (أشهر)"><Input type="number" value={f.warrantyMonths} onChange={(e) => setF({ ...f, warrantyMonths: e.target.value })} /></Field>
      </div>
      <Field label="الورشة"><Input value={f.shop} onChange={(e) => setF({ ...f, shop: e.target.value })} /></Field>
      <Field label="ملاحظة"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
    </Sheet>
  )
}

function IntervalSheet({ v, task, onClose, onSave }) {
  const [f, setF] = useState({ km: task?.km ?? '', days: task?.days ?? '' })
  if (!task) return null
  return (
    <Sheet open onClose={onClose} title={`فترة ${task.label}`} footer={<Button className="w-full" style={{ background: ACCENT }} onClick={() => { onSave({ ...(v.intervals || {}), [task.id]: { km: +f.km || null, days: +f.days || null } }); onClose() }}>حفظ</Button>}>
      <div className="grid grid-cols-2 gap-2">
        <Field label="كل (كم)"><Input type="number" value={f.km ?? ''} onChange={(e) => setF({ ...f, km: e.target.value })} /></Field>
        <Field label="أو كل (يوم)"><Input type="number" value={f.days ?? ''} onChange={(e) => setF({ ...f, days: e.target.value })} /></Field>
      </div>
      <p className="text-xs text-ink/55">أيهما أقرب يحدد الموعد. اتركه فارغًا لإلغاء أحدهما.</p>
    </Sheet>
  )
}

function VoiceNotes({ v }) {
  const notes = useVNotes()
  const mine = notes.items.filter((n) => n.vehicleId === v.id)
  const r = useRecorder({ transcribe: true, onDone: async ({ blob, duration, transcript }) => { const audioId = `audio-${uid()}`; await saveBlob(audioId, blob); notes.add({ vehicleId: v.id, audioId, duration, text: transcript, date: todayISO() }) } })
  const [text, setText] = useState('')
  return (
    <Card className="p-3">
      <p className="font-extrabold mb-2">ملاحظات</p>
      <div className="flex gap-2">
        <Input placeholder="صوت غريب، موعد ورشة…" value={text} onChange={(e) => setText(e.target.value)} />
        <Button className="h-11" variant="soft" disabled={!text.trim()} onClick={() => { notes.add({ vehicleId: v.id, text: text.trim(), date: todayISO() }); setText('') }}>حفظ</Button>
        {recordingSupported() && (r.state === 'recording'
          ? <Button className="h-11" variant="ember" onClick={r.stop} aria-label="إيقاف"><Square size={16} />{fmtDur(r.elapsed)}</Button>
          : <Button className="h-11" variant="outline" onClick={r.start} aria-label="ملاحظة صوتية"><Mic size={16} /></Button>)}
      </div>
      {r.error && <p className="text-xs text-red-700 mt-1">{r.error}</p>}
      {mine.map((n) => <NoteRow key={n.id} n={n} onDelete={() => notes.remove(n.id)} />)}
    </Card>
  )
}
function NoteRow({ n, onDelete }) {
  const url = useBlobUrl(n.audioId)
  return (
    <div className="flex items-center gap-2 py-1.5 border-t border-sand-100 mt-1 text-sm">
      <span className="flex-1">{n.text || 'ملاحظة صوتية'} <span className="text-xs text-ink/45">· {fmtDate(n.date, { day: 'numeric', month: 'short' })}</span></span>
      {url && <audio src={url} controls className="h-8 w-36" />}
      <DeleteButton label="" onConfirm={onDelete} />
    </div>
  )
}

function Overview({ v, vs, services, papers, go, setOdo }) {
  const tasks = tasksFor(v)
  const primary = tasks.find((t) => t.primary) || tasks[0]
  const ps = taskStatus(v, primary, services.items)
  const fills = useFuel().items.filter((f) => f.vehicleId === v.id)
  const charges = useCharges().items.filter((c) => c.vehicleId === v.id)
  const trips = useTrips()
  const fs = fuelStats(fills)
  const cs = chargeStats(charges, v)
  const ev = v.type === 'scooter'
  const urgent = tasks.map((t) => ({ t, s: taskStatus(v, t, services.items) })).filter((x) => x.s.status === 'late' || x.s.status === 'soon')
  const soonPapers = papers.items.filter((p) => p.vehicleId === v.id && paperLeft(p) != null && paperLeft(p) <= 30)
  const [trip, setTrip] = useState(false)
  const [guide, setGuide] = useState(false)
  const [t, setT] = useState({ purpose: '', startOdo: '', endOdo: '' })
  return (
    <div className="space-y-3">
      {urgent.slice(0, 2).map(({ t: tk, s }) => <button key={tk.id} className="w-full text-start" onClick={() => go('service')}><Card className={cx('p-3 flex items-center gap-2', s.status === 'late' ? 'bg-red-50 border-red-100' : 'bg-amber-50 border-amber-100')}><AlertTriangle size={17} className={s.status === 'late' ? 'text-red-600' : 'text-amber-600'} /><span className="flex-1 text-sm font-bold">{tk.emoji} {tk.label} — {s.status === 'late' ? 'متأخر' : 'قريب'}{s.kmLeft != null ? ` · ${s.kmLeft < 0 ? `تجاوز ${km(-s.kmLeft)}` : `باقي ${km(s.kmLeft)}`}` : ''}{s.daysLeft != null ? ` · ${s.daysLeft < 0 ? `منذ ${formatCount(-s.daysLeft, 'day', { oblique: true })}` : `بعد ${formatCount(s.daysLeft, 'day', { oblique: true })}`}` : ''}</span></Card></button>)}
      <Card className="p-4 text-white" style={{ background: 'linear-gradient(160deg,#0c2a43,#0f3d5e)' }}>
        <div className="flex items-start justify-between">
          <div className="size-14 rounded-2xl overflow-hidden bg-white/10 grid place-items-center text-2xl"><BlobImage id={v.photoId} className="size-full object-cover" fallback={typeOf(v.type).emoji} /></div>
          <div className="text-end"><p className="font-extrabold">{v.name}</p><p className="text-xs text-white/70">{[v.make, v.model, v.year].filter(Boolean).join(' · ')}</p></div>
        </div>
        {ev ? <GaugeArc value={cs.avgRange ?? v.ratedRange ?? 0} max={v.ratedRange || 50} label={cs.avgRange ? km(cs.avgRange) : '—'} sub={`المدى الفعلي للشحنة الكاملة${v.ratedRange ? ` (الشركة: ${v.ratedRange} كم)` : ''}`} />
          : <GaugeArc value={Math.max(0, ps.kmLeft ?? 0)} max={primary.km || 5000} label={ps.kmLeft == null ? '—' : ps.kmLeft < 0 ? `+${km(-ps.kmLeft)}` : km(ps.kmLeft)} sub={ps.kmLeft < 0 ? `تجاوزت موعد ${primary.label}` : `باقي على ${primary.label}${ps.assumed ? ' (من تاريخ الإضافة)' : ''}`} />}
        <button onClick={() => setOdo(true)} className="w-full mt-2 text-start"><p className="text-xs text-white/60 flex items-center gap-1"><Gauge size={13} />قراءة العداد — اضغط للتحديث</p><p className="text-4xl font-extrabold tracking-wide" dir="ltr" data-testid="odometer">{(v.odometer || 0).toLocaleString('en-US')} <span className="text-base">كم</span></p></button>
        <div className="grid grid-cols-3 gap-2 mt-3">
          <Button size="sm" className="bg-ember-500 hover:bg-ember-600" onClick={() => go('energy')}>{ev ? <><BatteryCharging size={15} />شحن</> : <><Fuel size={15} />وقود</>}</Button>
          <Button size="sm" variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20" onClick={() => setTrip(true)}><Route size={15} />رحلة</Button>
          <Button size="sm" variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20" onClick={() => go('service')}><Wrench size={15} />صيانة</Button>
        </div>
      </Card>
      {!ev && fs.worse && <Card className="p-3 bg-red-50 border-red-100 text-sm"><b>الاستهلاك زاد:</b> آخر تعبئة أسوأ من متوسطك بأكثر من ١٥٪. افحص ضغط الكفرات وفلتر الهواء وأسلوب القيادة.</Card>}
      {ev && v.batteryHealth && <Card className="p-3 text-sm">🔋 صحة البطارية: <b>{v.batteryHealth}٪</b> · دورات الشحن: <b>{cs.cycles.toFixed(1)}</b>{cs.whPerKm ? ` · ${cs.whPerKm.toFixed(1)} Wh/كم` : ''}</Card>}
      {soonPapers.length > 0 && <button className="w-full text-start" onClick={() => go('papers')}><Card className="p-3 bg-sky-50 border-sky-100 text-sm"><b>تجديدات قريبة:</b> {soonPapers.map((p) => `${PAPERS[v.type].find((x) => x.id === p.type)?.label} (${paperLeft(p) < 0 ? 'منتهي' : formatCount(paperLeft(p), 'day')})`).join('، ')}</Card></button>}
      <Card className="p-3">
        <p className="font-extrabold mb-1 flex items-center gap-1.5"><Route size={16} />الرحلات</p>
        {trips.items.filter((x) => x.vehicleId === v.id).slice(0, 4).map((x) => <div key={x.id} className="flex justify-between text-sm py-1 border-t border-sand-100"><span>{x.purpose || 'رحلة'} · {fmtDate(x.date, { day: 'numeric', month: 'short' })}</span><b>{km((x.endOdo || 0) - (x.startOdo || 0))}</b></div>)}
        {!trips.items.some((x) => x.vehicleId === v.id) && <p className="text-xs text-ink/50">سجّل رحلة لتعرف مسافتها وتحدّث العداد.</p>}
      </Card>
      <VoiceNotes v={v} />
      <div className="grid grid-cols-2 gap-2">
        <a href={`https://www.google.com/maps/search/${encodeURIComponent(ev ? 'صيانة سكوتر' : v.type === 'moto' ? 'ورشة دراجات نارية' : 'ورشة سيارات')}`} target="_blank" rel="noreferrer"><Button variant="soft" className="w-full"><MapPin size={16} />أقرب ورشة</Button></a>
        {!ev && <a href="https://www.google.com/maps/search/%D9%85%D8%AD%D8%B7%D8%A9+%D8%A8%D9%86%D8%B2%D9%8A%D9%86" target="_blank" rel="noreferrer"><Button variant="soft" className="w-full"><Fuel size={16} />أقرب محطة</Button></a>}
      </div>
      {!ev && <Button variant="soft" className="w-full" onClick={() => setGuide(true)} data-testid="dash-guide-open"><Siren size={17} />دليل لمبات الطبلون وأكواد الأعطال</Button>}
      {!ev && <DashboardGuide open={guide} onClose={() => setGuide(false)} type={v.type} />}
      <Sheet open={trip} onClose={() => setTrip(false)} title="رحلة" footer={<Button className="w-full" style={{ background: ACCENT }} disabled={!(+t.endOdo > +(t.startOdo || v.odometer || 0))} onClick={() => { const s = +t.startOdo || v.odometer || 0; trips.add({ vehicleId: v.id, date: todayISO(), purpose: t.purpose, startOdo: s, endOdo: +t.endOdo }); if (+t.endOdo > (v.odometer || 0)) vs.update(v.id, { odometer: +t.endOdo }); setTrip(false); setT({ purpose: '', startOdo: '', endOdo: '' }) }}>حفظ</Button>}>
        <Field label="الوجهة / الغرض"><Input value={t.purpose} onChange={(e) => setT({ ...t, purpose: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2"><Field label="عداد البداية"><Input type="number" placeholder={String(v.odometer || 0)} value={t.startOdo} onChange={(e) => setT({ ...t, startOdo: e.target.value })} /></Field><Field label="عداد النهاية"><Input type="number" value={t.endOdo} onChange={(e) => setT({ ...t, endOdo: e.target.value })} /></Field></div>
      </Sheet>
    </div>
  )
}

function ServiceTab({ v, vs, services }) {
  const [sheet, setSheet] = useState(null)
  const [interval, setInterval_] = useState(null)
  const [sub, setSub] = useState('table')
  const rows = tasksFor(v).map((t) => ({ t, s: taskStatus(v, t, services.items) }))
  const history = services.items.filter((s) => s.vehicleId === v.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const ics = () => downloadIcs(`rafeqi-${v.id.slice(0, 6)}-service`, rows.filter((x) => x.s.dueDate).map(({ t, s }) => ({ uid: `veh-${v.id}-${t.id}`, allDay: true, start: s.dueDate, title: `${v.name}: ${t.label}`, description: s.kmLeft != null ? `أو عند ${km((v.odometer || 0) + s.kmLeft)}` : '', alarmsMinutes: [7 * 1440 - 540] })))
  return (
    <div>
      <Tabs value={sub} onChange={setSub} tabs={[{ id: 'table', label: 'الجدول' }, { id: 'history', label: 'السجل والقطع', count: history.length }]} />
      {sub === 'table' && <>
        <div className="space-y-2">
          {rows.map(({ t, s }) => (
            <Card key={t.id} className="p-3" data-testid={`task-${t.id}`}>
              <div className="flex items-center gap-2">
                <span className="text-xl">{t.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold">{t.label}</p>
                  {s.status === 'log' ? <p className="text-xs text-ink/55">{s.last ? `آخر مرة ${fmtDate(s.last.date, { day: 'numeric', month: 'short' })}` : 'سجّل عند الحاجة'}</p>
                    : <p className="text-xs text-ink/55">{s.kmLeft != null && (s.kmLeft < 0 ? `تجاوز ${km(-s.kmLeft)}` : `${km(s.kmLeft)} متبقية`)}{s.kmLeft != null && s.dueDate ? ' — أو ' : ''}{s.dueDate && `يوم ${fmtDate(s.dueDate, { day: 'numeric', month: 'long', year: 'numeric' })}`}{s.assumed ? ' · محسوب من تاريخ الإضافة' : ''}</p>}
                </div>
                {s.status !== 'log' && <span className={cx('text-[11px] font-bold rounded-full px-2 py-0.5', ST[s.status].cls)}>{ST[s.status].label}</span>}
              </div>
              {s.status !== 'log' && <div className="h-1.5 rounded-full bg-sand-100 mt-2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(3, Math.min(100, (s.ratio ?? 1) * 100))}%`, background: ST[s.status].bar }} /></div>}
              <div className="flex gap-2 mt-2"><Button size="sm" variant="soft" onClick={() => setSheet(t)}>تم ✓</Button>{!t.log && <Button size="sm" variant="ghost" onClick={() => setInterval_(t)}><Pencil size={13} />الفترة {t.km ? `${t.km.toLocaleString('en-US')} كم` : ''}{t.km && t.days ? ' / ' : ''}{t.days ? formatCount(t.days, 'day') : ''}</Button>}</div>
            </Card>
          ))}
        </div>
        <Button variant="soft" className="w-full mt-3" onClick={ics}><CalendarPlus size={16} />أضف مواعيد الصيانة لتقويم جوالك</Button>
        <p className="text-[11px] text-ink/50 mt-2">المواعيد إرشادية عامة لأغلب المركبات؛ ارجع دائمًا لكتيّب مركبتك.</p>
      </>}
      {sub === 'history' && (
        <div className="space-y-2">
          {history.map((h) => { const t = tasksFor(v).find((x) => x.id === h.taskId); const wEnd = h.warrantyMonths ? new Date(new Date(`${h.date}T12:00`).setMonth(new Date(`${h.date}T12:00`).getMonth() + h.warrantyMonths)).toISOString().slice(0, 10) : null; return (
            <Card key={h.id} className="p-3 flex items-center gap-2"><span>{t?.emoji}</span><div className="flex-1"><p className="font-bold text-sm">{t?.label} <DemoBadge show={h.demo} /></p><p className="text-xs text-ink/55">{fmtDate(h.date, { day: 'numeric', month: 'short', year: 'numeric' })} · {km(h.odo || 0)}{h.shop ? ` · ${h.shop}` : ''}{wEnd ? ` · ضمان حتى ${fmtDate(wEnd, { day: 'numeric', month: 'short', year: 'numeric' })}${wEnd < todayISO() ? ' (انتهى)' : ''}` : ''}{h.taskId === 'tires' ? ` · عمر الكفرات ${formatCount(Math.floor(daysBetween(h.date, todayISO()) / 30), 'month')}` : ''}</p></div>{h.cost > 0 && <b className="text-sm">{fmtMoney(h.cost)}</b>}<DeleteButton label="" onConfirm={() => services.remove(h.id)} /></Card>) })}
          {!history.length && <Empty icon={Wrench} title="لا سجل بعد" />}
          {history.length > 0 && <p className="text-sm font-bold">إجمالي الصيانة: {fmtMoney(history.reduce((a, h) => a + (h.cost || 0), 0))}</p>}
        </div>
      )}
      <ServiceSheet v={v} task={sheet} open={!!sheet} onClose={() => setSheet(null)} onSave={(rec) => { services.add(rec); if (rec.odo > (v.odometer || 0)) vs.update(v.id, { odometer: rec.odo }) }} />
      {interval && <IntervalSheet v={v} task={interval} onClose={() => setInterval_(null)} onSave={(intervals) => vs.update(v.id, { intervals })} />}
    </div>
  )
}

function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.total))
  return <div className="flex items-end gap-2 h-28 mt-2">{data.map((d) => <div key={d.key} className="flex-1 text-center"><p className="text-[10px] text-ink/50">{Math.round(d.total)}</p><div className="rounded-t-lg mx-auto w-full" style={{ height: `${(d.total / max) * 80 + 2}px`, background: ACCENT }} /><p className="text-[10px] text-ink/50 mt-0.5">{d.label}</p></div>)}</div>
}

function EnergyTab({ v, vs }) {
  const fuel = useFuel()
  const charges = useCharges()
  const ev = v.type === 'scooter'
  const [f, setF] = useState({ odo: '', liters: '', cost: '', full: true, station: '', fromPct: '', toPct: '100', kwh: '' })
  const mine = (ev ? charges : fuel).items.filter((x) => x.vehicleId === v.id).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.odo || 0) - (a.odo || 0))
  const save = () => {
    const odo = +f.odo || v.odometer || 0
    if (ev) charges.add({ vehicleId: v.id, date: todayISO(), odo, fromPct: +f.fromPct || 0, toPct: +f.toPct || 100, kwh: +f.kwh || 0, cost: +f.cost || 0 })
    else fuel.add({ vehicleId: v.id, date: todayISO(), odo, liters: +f.liters, cost: +f.cost || 0, full: f.full, station: f.station })
    if (odo > (v.odometer || 0)) vs.update(v.id, { odometer: odo })
    setF({ ...f, odo: '', liters: '', cost: '', fromPct: '', kwh: '' })
  }
  if (ev) {
    const cs = chargeStats(mine, v)
    return (
      <div>
        <div className="grid grid-cols-2 gap-2 mb-3" data-testid="charge-stats">
          {[['المدى الفعلي', cs.avgRange ? km(cs.avgRange) : '—'], ['آخر مدى', cs.lastRange ? km(cs.lastRange) : '—'], ['دورات الشحن', cs.cycles.toFixed(1)], ['الاستهلاك', cs.whPerKm ? `${cs.whPerKm.toFixed(1)} Wh/كم` : '—']].map(([a, b]) => <Card key={a} className="p-3"><p className="text-xs text-ink/55">{a}</p><p className="text-lg font-extrabold">{b}</p></Card>)}
        </div>
        <Card className="p-3 mb-3">
          <p className="font-extrabold mb-2">تسجيل شحن</p>
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" placeholder="البطارية قبل (٪)" value={f.fromPct} onChange={(e) => setF({ ...f, fromPct: e.target.value })} aria-label="البطارية قبل" />
            <Input type="number" placeholder="بعد (٪)" value={f.toPct} onChange={(e) => setF({ ...f, toPct: e.target.value })} aria-label="البطارية بعد" />
            <Input type="number" placeholder={`العداد (${v.odometer || 0})`} value={f.odo} onChange={(e) => setF({ ...f, odo: e.target.value })} aria-label="العداد" />
            <Input type="number" step="0.01" placeholder="kWh (اختياري)" value={f.kwh} onChange={(e) => setF({ ...f, kwh: e.target.value })} aria-label="كيلوواط ساعة" />
          </div>
          <Button className="w-full mt-2" style={{ background: ACCENT }} disabled={!f.fromPct} onClick={save}><BatteryCharging size={16} />حفظ الشحنة</Button>
        </Card>
        {mine.map((c) => <div key={c.id} className="flex items-center gap-2 py-2 border-b border-sand-100 text-sm"><span className="flex-1">{c.fromPct}٪ ← {c.toPct}٪{c.kwh ? ` · ${c.kwh} kWh` : ''} · {km(c.odo || 0)} <DemoBadge show={c.demo} /></span><span className="text-xs text-ink/50">{fmtDate(c.date, { day: 'numeric', month: 'short' })}</span><DeleteButton label="" onConfirm={() => charges.remove(c.id)} /></div>)}
        <p className="text-[11px] text-ink/50 mt-2">المدى = الكيلومترات بين شحنتين ÷ النسبة المستهلكة × ١٠٠. لا يوجد وقود أو زيت للسكوتر.</p>
      </div>
    )
  }
  const fs = fuelStats(mine)
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 mb-3" data-testid="fuel-stats">
        {[['المتوسط', fs.avgL100 ? `${fs.avgL100.toFixed(1)} لتر/100كم` : '—'], ['المتوسط', fs.avgKmpl ? `${fs.avgKmpl.toFixed(1)} كم/لتر` : '—'], ['تكلفة الكيلو', fs.costPerKm ? `${fs.costPerKm.toFixed(2)} ر.س` : '—'], ['المسافة', fs.distance ? km(fs.distance) : '—'], ['أفضل تعبئة', fs.best ? `${fs.best.toFixed(1)} كم/لتر` : '—'], ['أسوأ تعبئة', fs.worst ? `${fs.worst.toFixed(1)} كم/لتر` : '—']].map(([a, b], i) => <Card key={i} className="p-3"><p className="text-xs text-ink/55">{a}</p><p className="text-lg font-extrabold">{b}</p></Card>)}
      </div>
      <Card className="p-3 mb-3"><p className="font-extrabold">صرف الوقود الشهري</p><Bars data={monthlySpend(mine)} /></Card>
      <Card className="p-3 mb-3">
        <p className="font-extrabold mb-2">تعبئة جديدة</p>
        <div className="grid grid-cols-3 gap-2">
          <Input type="number" step="0.01" placeholder="لتر" value={f.liters} onChange={(e) => setF({ ...f, liters: e.target.value })} aria-label="لتر" />
          <Input type="number" step="0.01" placeholder="ريال" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} aria-label="التكلفة" />
          <Input type="number" placeholder={`العداد`} value={f.odo} onChange={(e) => setF({ ...f, odo: e.target.value })} aria-label="العداد" />
        </div>
        <label className="flex items-center gap-2 text-sm mt-2"><input type="checkbox" checked={f.full} onChange={(e) => setF({ ...f, full: e.target.checked })} className="size-5 accent-sky-700" />تعبئة كاملة (لحساب الاستهلاك بدقة)</label>
        <Button className="w-full mt-2" style={{ background: ACCENT }} disabled={!(+f.liters > 0)} onClick={save}><Fuel size={16} />حفظ</Button>
      </Card>
      {mine.map((x) => <div key={x.id} className="flex items-center gap-2 py-2 border-b border-sand-100 text-sm"><span className="flex-1">{(+x.liters).toFixed(1)} لتر · {fmtMoney(x.cost)} · {km(x.odo || 0)} <DemoBadge show={x.demo} /></span><span className="text-xs text-ink/50">{fmtDate(x.date, { day: 'numeric', month: 'short' })}</span><DeleteButton label="" onConfirm={() => fuel.remove(x.id)} /></div>)}
    </div>
  )
}

function PapersTab({ v, papers }) {
  const [open, setOpen] = useState(false)
  const types = PAPERS[v.type]
  const [f, setF] = useState({ type: types[0].id, expiry: todayISO(), calendar: 'hijri', number: '' })
  const mine = papers.items.filter((p) => p.vehicleId === v.id).sort((a, b) => (a.expiry || '').localeCompare(b.expiry || ''))
  const ics = () => downloadIcs(`rafeqi-${v.id.slice(0, 6)}-papers`, mine.filter((p) => p.expiry).map((p) => ({ uid: `vpaper-${p.id}`, allDay: true, start: p.expiry, title: `انتهاء ${types.find((t) => t.id === p.type)?.label}: ${v.name}`, description: formatHijri(p.expiry), alarmsMinutes: [30 * 1440 - 540, 7 * 1440 - 540] })))
  return (
    <div>
      <div className="space-y-2">
        {mine.map((p) => { const t = types.find((x) => x.id === p.type) || types.at(-1); const left = paperLeft(p); return (
          <Card key={p.id} className="p-3 flex items-center gap-3">
            <span className="text-xl">{t.emoji}</span>
            <div className="flex-1"><p className="font-extrabold">{t.label} <DemoBadge show={p.demo} /></p><p className="text-xs text-ink/55">{fmtDate(p.expiry, { day: 'numeric', month: 'long', year: 'numeric' })} · {formatHijri(p.expiry)}</p></div>
            <span className={cx('text-[11px] font-bold rounded-full px-2 py-0.5', left < 0 ? 'bg-red-100 text-red-700' : left <= 30 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700')}>{left < 0 ? 'منتهي' : formatCount(left, 'day')}</span>
            <DeleteButton label="" onConfirm={() => papers.remove(p.id)} />
          </Card>) })}
      </div>
      {!mine.length && <Empty icon={FileText} title="أضف أوراق مركبتك" text={v.type === 'scooter' ? 'الضمان والتأمين.' : 'الاستمارة، التأمين، الفحص الدوري.'} />}
      <div className="grid grid-cols-2 gap-2 mt-3">
        <Button style={{ background: ACCENT }} onClick={() => setOpen(true)}><Plus size={16} />ورقة</Button>
        <Button variant="soft" disabled={!mine.length} onClick={ics}><CalendarPlus size={16} />للتقويم</Button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="تاريخ انتهاء" footer={<Button className="w-full" style={{ background: ACCENT }} onClick={() => { papers.add({ ...f, vehicleId: v.id }); setOpen(false) }}>حفظ</Button>}>
        <Field label="النوع"><div className="flex gap-1.5 flex-wrap">{types.map((t) => <Chip key={t.id} active={f.type === t.id} onClick={() => setF({ ...f, type: t.id })}>{t.emoji} {t.label}</Chip>)}</div></Field>
        <Field label="ينتهي في"><DualDateInput value={f.expiry} onChange={(x) => setF({ ...f, expiry: x })} calendar={f.calendar} onCalendarChange={(c) => setF({ ...f, calendar: c })} /></Field>
      </Sheet>
    </div>
  )
}

export function VehicleDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const vs = useVehicles()
  const services = useServices()
  const papers = usePapers()
  const [params, setParams] = useSearchParams()
  const [odo, setOdo] = useState(false)
  const [edit, setEdit] = useState(false)
  const [toast, setToast] = useState('')
  const v = vs.items.find((x) => x.id === id)
  if (!v) return <Page title="مركباتي" back="/vehicles"><Empty icon={CarFront} title="المركبة غير موجودة" /></Page>
  const tab = params.get('tab') || 'home'
  const go = (t) => setParams({ tab: t })
  const ev = v.type === 'scooter'
  return (
    <Page title={v.name} subtitle={typeOf(v.type).label} back="/vehicles" accent={ACCENT}
      actions={<>
        {canNotify() && permission() !== 'granted' && <Button size="sm" variant="soft" onClick={askPermission} aria-label="تفعيل التنبيهات">🔔</Button>}
        <Button size="sm" variant="ghost" onClick={() => setEdit(true)} aria-label="تعديل"><Pencil size={16} /></Button>
      </>}>
      <Tabs value={tab} onChange={go} tabs={[{ id: 'home', label: 'الرئيسية', icon: Gauge }, { id: 'service', label: 'الصيانة', icon: Wrench }, { id: 'energy', label: ev ? 'الشحن' : 'الوقود', icon: ev ? BatteryCharging : Fuel }, { id: 'papers', label: 'التجديدات', icon: FileText }]} />
      {tab === 'home' && <Overview v={v} vs={vs} services={services} papers={papers} go={go} setOdo={setOdo} />}
      {tab === 'service' && <ServiceTab v={v} vs={vs} services={services} />}
      {tab === 'energy' && <EnergyTab v={v} vs={vs} />}
      {tab === 'papers' && <PapersTab v={v} papers={papers} />}
      <OdoSheet v={v} open={odo} onClose={() => setOdo(false)} onSave={(val, photo) => { vs.update(v.id, { odometer: val, odoUpdated: todayISO(), ...(photo ? { odoPhotoId: photo } : {}) }); setToast('تم تحديث العداد ✓') }} />
      <VehicleSheet open={edit} onClose={() => setEdit(false)} initial={v} onSave={(p) => vs.update(v.id, p)} />
      <div className="mt-6"><DeleteButton label="حذف المركبة" onConfirm={() => { vs.remove(v.id); nav('/vehicles') }} /></div>
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

/** تنبيهات المركبات: صيانة متأخرة/قريبة وأوراق خلال ٧ أيام — مرة يوميًا لكل بند */
function useVehicleAlerts(vs, services, papers) {
  useEffect(() => {
    if (permission() !== 'granted') return
    for (const v of vs) {
      for (const t of tasksFor(v)) { const s = taskStatus(v, t, services); if (s.status === 'late') notifyOnce(NS, `${v.id}-${t.id}`, `${v.name}: ${t.label}`, 'موعدها حان أو تجاوزته') }
      for (const p of papers.filter((x) => x.vehicleId === v.id)) { const l = paperLeft(p); if (l != null && l <= 7) notifyOnce(NS, `paper-${p.id}`, `${v.name}: ${PAPERS[v.type].find((x) => x.id === p.type)?.label}`, l < 0 ? 'منتهية' : `تنتهي بعد ${formatCount(l, 'day', { oblique: true })}`) }
    }
  }, [vs, services, papers])
}

export function VehiclesWidget() {
  const vs = useVehicles()
  const services = useServices()
  const papers = usePapers()
  const nav = useNavigate()
  useVehicleAlerts(vs.items, services.items, papers.items)
  const alerts = []
  for (const v of vs.items) {
    for (const t of tasksFor(v)) { const s = taskStatus(v, t, services.items); if (s.status === 'late' || s.status === 'soon') alerts.push({ v, text: `${t.label} — ${s.status === 'late' ? 'متأخر' : 'قريب'}`, late: s.status === 'late' }) }
    for (const p of papers.items.filter((x) => x.vehicleId === v.id)) { const l = paperLeft(p); if (l != null && l <= 30) alerts.push({ v, text: `${PAPERS[v.type].find((x) => x.id === p.type)?.label} — ${l < 0 ? 'منتهي' : formatCount(l, 'day')}`, late: l < 0 }) }
  }
  if (!alerts.length) return null
  return (
    <button className="w-full text-start" onClick={() => nav('/vehicles')}>
      <Card className="p-3 border-sky-100 bg-gradient-to-l from-sky-50 to-white">
        <p className="font-extrabold flex items-center gap-1.5 mb-1"><CarFront size={18} style={{ color: ACCENT }} />مركباتي ({alerts.length})</p>
        {alerts.slice(0, 3).map((a, i) => <div key={i} className="flex items-center gap-2 text-sm py-0.5"><span className={cx('size-2 rounded-full', a.late ? 'bg-red-600' : 'bg-amber-500')} /><span className="flex-1 truncate"><b>{a.v.name}</b>: {a.text}</span></div>)}
      </Card>
    </button>
  )
}
