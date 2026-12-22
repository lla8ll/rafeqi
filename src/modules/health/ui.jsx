import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  HeartPulse, Pill, Activity, ClipboardList, CalendarDays, MoonStar, Plus, Trash2,
  Info, TriangleAlert, ShieldCheck, Check, X, RotateCcw,
} from 'lucide-react'
import { Page, Card, Button, Chip, Tabs, Empty, Field, Input, Select, Textarea, Toast, cx } from '../../components/ui.jsx'
import { useStore } from '../../core/storage.js'
import { todayISO, fmtShortDate } from '../../core/format.js'
import { MedsTab } from '../meds/ui.jsx'
import { SleepMoodTab } from './sleepUi.jsx'
import {
  normalizeMeds, normalizeLogs, nextDose, nowLocal,
} from '../meds/logic.js'
import {
  NS, ACCENT, MEASURE_TYPES, MEASURE_TYPE_IDS, normalizeMeasurements, seriesOf,
  latestMeasurement, measureLabel, normalizeRanges, isOutOfRange, hasRange,
  trendPoints, BLOOD_TYPES, normalizeProfile, APPT_KINDS, APPT_STATUSES,
  sortAppointments, isSoonAppt, daysUntilAppt, nextAppointment,
  agendaTaskId, upsertAgendaTask,
} from './logic.js'

const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
const nowTime = () => nowLocal().slice(11)

function Disclaimer() {
  return (
    <Card className="p-3 mb-3 print:hidden" data-testid="health-disclaimer">
      <p className="text-sm text-ink/70 leading-relaxed flex gap-2">
        <Info size={17} className="shrink-0 mt-0.5" style={{ color: ACCENT }} />
        <span>«صحتي» <b>منظم شخصي لا بديل عن الطبيب</b>: يسجّل ما تدخله ويعرضه كما هو،
          ولا يشخّص ولا يفسّر أي قياس. حدود التنبيه في «قياساتي» وصفية تحددها أنت،
          وعند تجاوزها يظهر فقط «خارج النطاق الذي حددته» — راجع طبيبك لأي قرار صحي.</span>
      </p>
    </Card>
  )
}

// ---------------- قياساتي ----------------
function TrendChart({ type, series }) {
  const t = trendPoints(series)
  if (!series.length) return null
  return (
    <div data-testid={`trend-${type}`}>
      <svg viewBox="0 0 300 80" className="w-full h-20" dir="ltr" role="img"
        aria-label={`اتجاه ${MEASURE_TYPES[type].label}`}>
        {t.points2 && <polyline points={t.points2} fill="none" stroke="#e8772e" strokeWidth="2" strokeDasharray="4 3" />}
        <polyline points={t.points} fill="none" stroke={ACCENT} strokeWidth="2.5" strokeLinejoin="round" />
        {series.map((m, i) => {
          const [x, y] = t.points.split(' ')[i].split(',')
          return <circle key={m.id} cx={x} cy={y} r="3" fill={ACCENT} />
        })}
      </svg>
      <p className="text-[11px] text-ink/50 flex justify-between">
        <span>{fmtShortDate(series[0].at.slice(0, 10))}</span>
        <span>الأدنى {t.min} · الأعلى {t.max} {MEASURE_TYPES[type].unit}</span>
        <span>{fmtShortDate(series[series.length - 1].at.slice(0, 10))}</span>
      </p>
    </div>
  )
}

function MeasurementsTab() {
  const [raw, setRaw] = useStore(NS, 'measurements', [])
  const [rawRanges, setRawRanges] = useStore(NS, 'ranges', {})
  const [params, setParams] = useSearchParams()
  const list = useMemo(() => normalizeMeasurements(raw), [raw])
  const ranges = useMemo(() => normalizeRanges(rawRanges), [rawRanges])
  const [filter, setFilter] = useState('all')
  const [f, setF] = useState({ type: 'weight', date: todayISO(), time: nowTime(), value: '', value2: '', note: '' })
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')
  useEffect(() => {
    if (params.get('new') === '1') {
      const next = new URLSearchParams(params); next.delete('new')
      setParams(next, { replace: true })
      document.querySelector('[data-testid="measure-value"]')?.focus()
    }
  }, [params, setParams])
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const dual = MEASURE_TYPES[f.type].dual
  const add = () => {
    if (!f.date || !f.time) return setErr('اختر التاريخ والوقت.')
    if (!(+f.value > 0)) return setErr(`اكتب قيمة ${dual ? MEASURE_TYPES[f.type].label1 : MEASURE_TYPES[f.type].label}.`)
    if (dual && !(+f.value2 > 0)) return setErr(`اكتب قيمة ${MEASURE_TYPES[f.type].label2}.`)
    setErr('')
    setRaw((prev) => [...normalizeMeasurements(prev), {
      id: uid('msr'), type: f.type, at: `${f.date}T${f.time}`,
      value: +f.value, value2: dual ? +f.value2 : null, note: f.note.trim(),
    }])
    setF((p) => ({ ...p, value: '', value2: '', note: '', date: todayISO(), time: nowTime() }))
    setToast('حُفظ القياس ✓')
  }
  const shown = filter === 'all' ? list : list.filter((m) => m.type === filter)
  const rangeField = (key, label) => (
    <label className="flex-1 min-w-24">
      <span className="block text-xs font-bold mb-1 text-ink/60">{label}</span>
      <Input type="number" inputMode="decimal" value={ranges[f.type][key] ?? ''}
        data-testid={`range-${key}`} placeholder="بلا حد"
        onChange={(e) => setRawRanges((prev) => ({
          ...normalizeRanges(prev),
          [f.type]: { ...normalizeRanges(prev)[f.type], [key]: e.target.value === '' ? null : +e.target.value },
        }))} />
    </label>
  )
  return (
    <div>
      <Card className="p-3 mb-3" data-testid="measure-form">
        <p className="font-extrabold mb-2">قياس جديد</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {MEASURE_TYPE_IDS.map((t) => (
            <Chip key={t} active={f.type === t} data-testid={`measure-type-${t}`}
              onClick={() => set('type', t)}>{MEASURE_TYPES[t].label}</Chip>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="flex-1">
            <Field label={dual ? `${MEASURE_TYPES[f.type].label1} (${MEASURE_TYPES[f.type].unit})` : `${MEASURE_TYPES[f.type].label} (${MEASURE_TYPES[f.type].unit})`}>
              <Input type="number" inputMode="decimal" value={f.value} data-testid="measure-value"
                onChange={(e) => set('value', e.target.value)} placeholder="القيمة" />
            </Field>
          </div>
          {dual && (
            <div className="flex-1">
              <Field label={`${MEASURE_TYPES[f.type].label2} (${MEASURE_TYPES[f.type].unit})`}>
                <Input type="number" inputMode="decimal" value={f.value2} data-testid="measure-value2"
                  onChange={(e) => set('value2', e.target.value)} placeholder="القيمة" />
              </Field>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <div className="flex-1">
            <Field label="التاريخ">
              <Input type="date" value={f.date} data-testid="measure-date" onChange={(e) => set('date', e.target.value)} />
            </Field>
          </div>
          <div className="flex-1">
            <Field label="الوقت">
              <Input type="time" value={f.time} data-testid="measure-time" onChange={(e) => set('time', e.target.value)} />
            </Field>
          </div>
        </div>
        <Field label="ملاحظة (اختياري)">
          <Input value={f.note} data-testid="measure-note" onChange={(e) => set('note', e.target.value)}
            placeholder="مثال: قبل الفطور" />
        </Field>
        {err && <p className="text-sm font-bold text-red-700 mb-2" role="alert">{err}</p>}
        <Button className="w-full" style={{ background: ACCENT }} onClick={add} data-testid="measure-add">
          <Plus size={17} />حفظ القياس
        </Button>
      </Card>

      <Card className="p-3 mb-3" data-testid="range-editor">
        <p className="font-extrabold mb-1">حدود تنبيه وصفية — {MEASURE_TYPES[f.type].label}</p>
        <p className="text-xs text-ink/55 mb-2 leading-relaxed">
          حدود تحددها أنت (أو كما اتفقت مع طبيبك) للتنبيه البصري فقط؛ لا تشخيص ولا تفسير،
          ويظهر عند التجاوز: «خارج النطاق الذي حددته». اترك الحقل فارغًا لإلغاء الحد.
        </p>
        <div className="flex flex-wrap gap-2">
          {rangeField('min', dual ? `أدنى ${MEASURE_TYPES[f.type].label1}` : 'الأدنى')}
          {rangeField('max', dual ? `أعلى ${MEASURE_TYPES[f.type].label1}` : 'الأعلى')}
          {dual && rangeField('min2', `أدنى ${MEASURE_TYPES[f.type].label2}`)}
          {dual && rangeField('max2', `أعلى ${MEASURE_TYPES[f.type].label2}`)}
        </div>
      </Card>

      {MEASURE_TYPE_IDS.filter((t) => seriesOf(list, t).length).map((t) => (
        <Card key={t} className="p-3 mb-3">
          <p className="font-extrabold mb-1">اتجاه {MEASURE_TYPES[t].label}
            <span className="text-sm text-ink/55 font-bold"> · آخر قياس: {measureLabel(latestMeasurement(list.filter((m) => m.type === t)))}</span>
          </p>
          <TrendChart type={t} series={seriesOf(list, t)} />
        </Card>
      ))}

      <div className="flex flex-wrap gap-1.5 mb-3">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>الكل</Chip>
        {MEASURE_TYPE_IDS.map((t) => (
          <Chip key={t} active={filter === t} onClick={() => setFilter(t)}>{MEASURE_TYPES[t].label}</Chip>
        ))}
      </div>
      {shown.length ? (
        <div className="space-y-2">
          {shown.map((m) => {
            const out = isOutOfRange(m, ranges)
            return (
              <Card key={m.id} className="p-3" data-testid="measure-row">
                <div className="flex items-center gap-3">
                  <span className="grid place-items-center size-11 rounded-2xl text-white shrink-0" style={{ background: ACCENT }}>
                    <Activity size={20} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold">{measureLabel(m)}</p>
                    <p className="text-sm text-ink/60">
                      {fmtShortDate(m.at.slice(0, 10))} · <span dir="ltr">{m.at.slice(11)}</span>
                      {m.note ? ` · ${m.note}` : ''}
                    </p>
                    {out && (
                      <p className="text-sm font-bold text-amber-800 flex items-center gap-1 mt-0.5" data-testid="measure-out-of-range">
                        <TriangleAlert size={14} />خارج النطاق الذي حددته
                      </p>
                    )}
                  </div>
                  <Button size="sm" variant="danger" aria-label={`حذف قياس ${measureLabel(m)}`}
                    onClick={() => setRaw((prev) => normalizeMeasurements(prev).filter((x) => x.id !== m.id))}>
                    <Trash2 size={14} />حذف
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Empty icon={Activity} title="لا قياسات بعد"
          text="سجّل وزنك أو ضغطك أو سكرك أو نبضك، وسيظهر اتجاه كل نوع هنا. بياناتك على جهازك فقط." />
      )}
      {hasRange(ranges, f.type) && (
        <p className="text-[11px] text-ink/45 text-center mt-3">
          التنبيه وصفي بحسب حدودك أنت — ليس تشخيصًا ولا بديلًا عن مراجعة الطبيب.
        </p>
      )}
      {toast && <Toast message={toast} onDone={() => setToast('')} />}
    </div>
  )
}

// ---------------- ملفي الصحي ----------------
function ProfileTab() {
  const [raw, setRaw] = useStore(NS, 'profile', {})
  const [f, setF] = useState(() => normalizeProfile(raw))
  const [toast, setToast] = useState('')
  // مزامنة خارجية فقط (مزامنة/استعادة) دون مسح ما يكتبه المستخدم الآن:
  // raw الافتراضي كائن جديد كل تصيير، فالمقارنة بالنص لا بالهوية.
  const lastRaw = useRef(JSON.stringify(normalizeProfile(raw)))
  useEffect(() => {
    const j = JSON.stringify(normalizeProfile(raw))
    if (j !== lastRaw.current) { lastRaw.current = j; setF(normalizeProfile(raw)) }
  }, [raw])
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  return (
    <div>
      <Card className="p-3 mb-3" data-testid="profile-privacy">
        <p className="text-sm text-ink/70 leading-relaxed flex gap-2">
          <ShieldCheck size={17} className="shrink-0 mt-0.5" style={{ color: ACCENT }} />
          <span><b>خصوصية مشددة:</b> ملفك الصحي محفوظ <b>على جهازك فقط</b>، ولا يظهر في
            ويدجت الرئيسية ولا في أي ملخص عام أو مشاركة. لا يخرج إلا إن صدّرت نسخة احتياطية بنفسك.</span>
        </p>
      </Card>
      <Card className="p-3" data-testid="profile-form">
        <Field label="فصيلة الدم">
          <Select value={f.bloodType} data-testid="profile-blood" onChange={(e) => set('bloodType', e.target.value)}>
            <option value="">— غير مسجلة —</option>
            {BLOOD_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
          </Select>
        </Field>
        <Field label="حساسيات" hint="أدوية أو أطعمة أو غيرها، كما تعرفها من طبيبك.">
          <Textarea value={f.allergies} data-testid="profile-allergies" rows={2}
            onChange={(e) => set('allergies', e.target.value)} placeholder="مثال: بنسلين" />
        </Field>
        <Field label="أمراض مزمنة">
          <Textarea value={f.chronic} data-testid="profile-chronic" rows={2}
            onChange={(e) => set('chronic', e.target.value)} placeholder="مثال: ربو" />
        </Field>
        <Field label="عمليات سابقة">
          <Textarea value={f.surgeries} data-testid="profile-surgeries" rows={2}
            onChange={(e) => set('surgeries', e.target.value)} placeholder="مثال: استئصال الزائدة ٢٠١٩" />
        </Field>
        <p className="font-extrabold mt-2 mb-2">جهة اتصال الطوارئ</p>
        <Field label="الاسم">
          <Input value={f.emergencyName} data-testid="profile-emergency-name"
            onChange={(e) => set('emergencyName', e.target.value)} placeholder="اسم جهة الاتصال" />
        </Field>
        <div className="flex gap-2">
          <div className="flex-1">
            <Field label="الصلة">
              <Input value={f.emergencyRelation} data-testid="profile-emergency-relation"
                onChange={(e) => set('emergencyRelation', e.target.value)} placeholder="مثال: أخي" />
            </Field>
          </div>
          <div className="flex-1">
            <Field label="الجوال">
              <Input type="tel" dir="ltr" value={f.emergencyPhone} data-testid="profile-emergency-phone"
                onChange={(e) => set('emergencyPhone', e.target.value)} placeholder="05xxxxxxxx" />
            </Field>
          </div>
        </div>
        <Button className="w-full" style={{ background: ACCENT }} data-testid="profile-save"
          onClick={() => { const v = normalizeProfile(f); lastRaw.current = JSON.stringify(v); setRaw(v); setToast('حُفظ ملفك الصحي على جهازك ✓') }}>
          <Check size={17} />حفظ الملف الصحي
        </Button>
      </Card>
      {toast && <Toast message={toast} onDone={() => setToast('')} />}
    </div>
  )
}

// ---------------- مواعيدي الطبية ----------------
function AppointmentsTab() {
  const [raw, setRaw] = useStore(NS, 'appointments', [])
  const [agendaTasks, setAgendaTasks] = useStore('agenda', 'tasks', [])
  const list = useMemo(() => sortAppointments(raw), [raw])
  const today = todayISO()
  const [f, setF] = useState({ kind: 'visit', title: '', place: '', date: today, time: '', note: '', toAgenda: false })
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const linked = (id) => (Array.isArray(agendaTasks) ? agendaTasks : []).some((t) => t.id === agendaTaskId(id))

  const add = () => {
    if (!f.title.trim()) return setErr('اكتب عنوان الموعد.')
    if (!f.date) return setErr('اختر التاريخ.')
    setErr('')
    const appt = {
      id: uid('appt'), kind: f.kind, title: f.title.trim(), place: f.place.trim(),
      date: f.date, time: f.time, note: f.note.trim(), status: 'upcoming',
    }
    setRaw((prev) => [...sortAppointments(prev), appt])
    if (f.toAgenda) setAgendaTasks((prev) => upsertAgendaTask(prev, appt))
    setF({ kind: 'visit', title: '', place: '', date: today, time: '', note: '', toAgenda: false })
    setToast('حُفظ الموعد الطبي ✓')
  }
  const setStatus = (appt, status) => {
    const next = { ...appt, status }
    setRaw((prev) => sortAppointments(prev).map((a) => (a.id === appt.id ? next : a)))
    if (linked(appt.id)) setAgendaTasks((prev) => upsertAgendaTask(prev, next))
  }
  const remove = (appt) => {
    if (!window.confirm(`حذف موعد «${appt.title}»؟`)) return
    setRaw((prev) => sortAppointments(prev).filter((a) => a.id !== appt.id))
    if (linked(appt.id)) {
      setAgendaTasks((prev) => (Array.isArray(prev) ? prev : []).filter((t) => t.id !== agendaTaskId(appt.id)))
    }
  }
  const soonLabel = (a) => {
    const d = daysUntilAppt(a, today)
    return d === 0 ? 'اليوم' : d === 1 ? 'غدًا' : `بعد ${d} أيام`
  }
  return (
    <div>
      <Card className="p-3 mb-3" data-testid="appt-form">
        <p className="font-extrabold mb-2">موعد طبي جديد</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {Object.entries(APPT_KINDS).map(([id, k]) => (
            <Chip key={id} active={f.kind === id} data-testid={`appt-kind-${id}`}
              onClick={() => set('kind', id)}>{k.label}</Chip>
          ))}
        </div>
        <Field label="العنوان">
          <Input value={f.title} data-testid="appt-title" onChange={(e) => set('title', e.target.value)}
            placeholder="مثال: مراجعة طبيب الأسنان" />
        </Field>
        <Field label="الجهة (اختياري)">
          <Input value={f.place} data-testid="appt-place" onChange={(e) => set('place', e.target.value)}
            placeholder="مثال: عيادة النور" />
        </Field>
        <div className="flex gap-2">
          <div className="flex-1">
            <Field label="التاريخ">
              <Input type="date" value={f.date} data-testid="appt-date" onChange={(e) => set('date', e.target.value)} />
            </Field>
          </div>
          <div className="flex-1">
            <Field label="الوقت (اختياري)">
              <Input type="time" value={f.time} data-testid="appt-time" onChange={(e) => set('time', e.target.value)} />
            </Field>
          </div>
        </div>
        <Field label="ملاحظة (اختياري)">
          <Input value={f.note} data-testid="appt-note" onChange={(e) => set('note', e.target.value)}
            placeholder="مثال: إحضار التحاليل السابقة" />
        </Field>
        <label className="flex items-center gap-2 mb-3 text-sm font-bold">
          <input type="checkbox" checked={f.toAgenda} data-testid="appt-to-agenda"
            onChange={(e) => set('toAgenda', e.target.checked)} className="size-4 accent-cyan-700" />
          أضف مهمة مقابلة في «أجندتي» (اختياري، دون تكرار)
        </label>
        {err && <p className="text-sm font-bold text-red-700 mb-2" role="alert">{err}</p>}
        <Button className="w-full" style={{ background: ACCENT }} onClick={add} data-testid="appt-add">
          <Plus size={17} />حفظ الموعد
        </Button>
      </Card>

      {list.length ? (
        <div className="space-y-2">
          {list.map((a) => {
            const soon = isSoonAppt(a, today)
            return (
              <Card key={a.id} className={cx('p-3', soon && 'ring-2 ring-amber-300')} data-testid="appt-row">
                <div className="flex items-start gap-3">
                  <span className="grid place-items-center size-11 rounded-2xl text-white shrink-0" style={{ background: ACCENT }}>
                    <CalendarDays size={20} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold">{a.title}
                      <span className="text-xs text-ink/50 font-bold"> · {APPT_KINDS[a.kind].label}</span>
                    </p>
                    <p className="text-sm text-ink/60">
                      {fmtShortDate(a.date)}{a.time ? <> · <span dir="ltr">{a.time}</span></> : ''}
                      {a.place ? ` · ${a.place}` : ''}{a.note ? ` · ${a.note}` : ''}
                    </p>
                    <p className="flex flex-wrap gap-1.5 mt-1">
                      <span className={cx('text-xs font-extrabold rounded-full px-2 py-0.5',
                        a.status === 'upcoming' ? 'bg-cyan-50 text-cyan-800'
                          : a.status === 'done' ? 'bg-emerald-50 text-emerald-700' : 'bg-sand-100 text-ink/55')}>
                        {APPT_STATUSES[a.status].label}
                      </span>
                      {soon && (
                        <span className="text-xs font-extrabold rounded-full px-2 py-0.5 bg-amber-100 text-amber-800"
                          data-testid="appt-soon">قريب — {soonLabel(a)}</span>
                      )}
                      {linked(a.id) && (
                        <span className="text-xs font-bold rounded-full px-2 py-0.5 bg-sand-100 text-ink/55">في أجندتي</span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {a.status !== 'done' && (
                    <Button size="sm" variant="outline" aria-label={`تم ${a.title}`} onClick={() => setStatus(a, 'done')}>
                      <Check size={14} />تم
                    </Button>
                  )}
                  {a.status !== 'cancelled' && (
                    <Button size="sm" variant="outline" aria-label={`إلغاء ${a.title}`} onClick={() => setStatus(a, 'cancelled')}>
                      <X size={14} />أُلغي
                    </Button>
                  )}
                  {a.status !== 'upcoming' && (
                    <Button size="sm" variant="ghost" aria-label={`إعادة ${a.title} لقادم`} onClick={() => setStatus(a, 'upcoming')}>
                      <RotateCcw size={14} />قادم
                    </Button>
                  )}
                  <Button size="sm" variant="danger" aria-label={`حذف ${a.title}`} onClick={() => remove(a)}>
                    <Trash2 size={14} />حذف
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Empty icon={CalendarDays} title="لا مواعيد طبية بعد"
          text="سجّل مراجعاتك وتحاليلك وتطعيماتك، وسنبرز القريب منها خلال ٧ أيام." />
      )}
      {toast && <Toast message={toast} onDone={() => setToast('')} />}
    </div>
  )
}

// ---------------- صفحة صحتي ----------------
const TABS = [
  { id: 'meds', label: 'أدويتي', icon: Pill },
  { id: 'measurements', label: 'قياساتي', icon: Activity },
  { id: 'profile', label: 'ملفي الصحي', icon: ClipboardList },
  { id: 'appointments', label: 'مواعيدي الطبية', icon: CalendarDays },
  { id: 'sleep', label: 'نومي ومزاجي', icon: MoonStar },
]

export default function HealthPage() {
  const [params, setParams] = useSearchParams()
  const initial = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'meds'
  const [tab, setTab] = useState(initial)
  useEffect(() => {
    const t = params.get('tab')
    if (t && TABS.some((x) => x.id === t)) setTab(t)
  }, [params])
  const changeTab = (id) => {
    setTab(id)
    const next = new URLSearchParams(params)
    next.set('tab', id)
    next.delete('new')
    setParams(next, { replace: true })
  }
  return (
    <Page title="صحتي" subtitle="أدويتي وقياساتي وملفي الصحي ومواعيدي الطبية ونومي ومزاجي" icon={HeartPulse} accent={ACCENT}>
      <Disclaimer />
      <div className="print:hidden">
        <Tabs value={tab} onChange={changeTab} tabs={TABS} />
      </div>
      {tab === 'meds' && <MedsTab />}
      {tab === 'measurements' && <MeasurementsTab />}
      {tab === 'profile' && <ProfileTab />}
      {tab === 'appointments' && <AppointmentsTab />}
      {tab === 'sleep' && <SleepMoodTab />}
    </Page>
  )
}

// ويدجت «صحتي اليوم» — جرعة قادمة وآخر قياس وأقرب موعد طبي فقط؛
// لا يقرأ ملفي الصحي أبدًا (خصوصية مشددة).
export function HealthWidget() {
  const [rawMeds] = useStore('meds', 'medications', [])
  const [rawLogs] = useStore('meds', 'doseLogs', [])
  const [rawMeasures] = useStore(NS, 'measurements', [])
  const [rawAppts] = useStore(NS, 'appointments', [])
  const nav = useNavigate()
  const today = todayISO()
  const next = nextDose(normalizeMeds(rawMeds), normalizeLogs(rawLogs), nowLocal())
  const latest = latestMeasurement(rawMeasures)
  const appt = nextAppointment(rawAppts, today)
  const empty = !next && !latest && !appt
  return (
    <Card className="p-3" data-testid="health-widget">
      <button type="button" className="w-full text-start" onClick={() => nav('/health')}>
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <HeartPulse size={18} style={{ color: ACCENT }} />صحتي اليوم
        </p>
        {empty ? (
          <p className="text-sm text-ink/65">أدويتك وقياساتك ومواعيدك الطبية في مكان واحد — ابدأ بإضافة دواء أو قياس.</p>
        ) : (
          <div className="text-sm text-ink/65 space-y-0.5">
            {next && (
              <p>الجرعة القادمة: {next.name}{next.dose ? ` · ${next.dose}` : ''} — {next.date === today ? 'اليوم' : fmtShortDate(next.date)} <span dir="ltr">{next.dueAt.slice(11)}</span></p>
            )}
            {latest && <p>آخر قياس: {measureLabel(latest)} · {fmtShortDate(latest.at.slice(0, 10))}</p>}
            {appt && (
              <p>أقرب موعد طبي: {appt.title} — {fmtShortDate(appt.date)}{appt.time ? <> <span dir="ltr">{appt.time}</span></> : ''}</p>
            )}
          </div>
        )}
      </button>
    </Card>
  )
}
