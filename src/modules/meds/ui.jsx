import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Pill, Plus, Pencil, Trash2, Check, X, Clock, BellRing, Printer, Share2, Copy,
  TriangleAlert, Info, CalendarCheck, Stethoscope, Package,
} from 'lucide-react'
import { Card, Button, Chip, Tabs, Empty, Field, Input, Sheet, Toast, cx } from '../../components/ui.jsx'
import { useStore } from '../../core/storage.js'
import { todayISO, fmtShortDate } from '../../core/format.js'
import { canNotify, permission, askPermission, notifyOnce } from '../../core/notify.js'
import {
  NS, ACCENT, normalizeMeds, normalizeLogs, dosesOn, withStatus, nextDose,
  dueForNotification, applyDoseStatus, stockStatus, lowStockMeds,
  weeklyAdherence, scheduleLabel, periodLabel, currentMeds, doctorSummaryText,
  nowLocal, isCurrent,
} from './logic.js'

const uid = () => `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

function useMeds() {
  const [rawMeds, setRawMeds] = useStore(NS, 'medications', [])
  const [rawLogs, setRawLogs] = useStore(NS, 'doseLogs', [])
  const [now, setNow] = useState(nowLocal)
  useEffect(() => {
    const t = setInterval(() => setNow(nowLocal()), 30000)
    return () => clearInterval(t)
  }, [])
  const meds = useMemo(() => normalizeMeds(rawMeds), [rawMeds])
  const logs = useMemo(() => normalizeLogs(rawLogs), [rawLogs])
  // تنبيه الجرعة والتطبيق مفتوح فقط، بنص صريح باسم الدواء وجرعته
  useEffect(() => {
    for (const d of dueForNotification(meds, logs, now)) {
      notifyOnce(NS, `dose-${d.id}`, `موعد دواء: ${d.name}`,
        `${d.dose ? `${d.dose} · ` : ''}الساعة ${d.time}${d.note ? ` · ${d.note}` : ''}`)
    }
  }, [meds, logs, now])
  const mark = (doseObj, status) => {
    const r = applyDoseStatus(meds, logs, doseObj, status, nowLocal())
    setRawMeds(r.medications)
    setRawLogs(r.doseLogs)
  }
  return { meds, logs, now, today: todayISO(), setRawMeds, setRawLogs, mark }
}

function Disclaimer() {
  return (
    <Card className="p-3 mb-3 print:hidden" data-testid="meds-disclaimer">
      <p className="text-sm text-ink/70 leading-relaxed flex gap-2">
        <Info size={17} className="shrink-0 mt-0.5" style={{ color: ACCENT }} />
        <span>تبويب «أدويتي» منظم شخصي يذكّرك بما أدخلته فقط — <b>ليس بديلًا عن إرشاد الطبيب أو الصيدلي</b>،
          ولا يغيّر جرعة أو موعدًا. عند الشك في جرعة فاتت أو تكررت اسأل طبيبك أو الصيدلي.
          التنبيه يعمل والتطبيق مفتوح فقط.</span>
      </p>
    </Card>
  )
}

const STATUS = {
  taken: { label: 'أُخذت ✓', cls: 'bg-emerald-50 text-emerald-700' },
  missed: { label: 'فاتت', cls: 'bg-red-50 text-red-700' },
  snoozed: { label: 'مؤجلة', cls: 'bg-amber-50 text-amber-700' },
  pending: { label: 'بانتظار التأشير', cls: 'bg-sand-100 text-ink/55' },
}

function DoseRow({ d, now, mark }) {
  const overdue = d.status === 'pending' && d.scheduledAt < now
  return (
    <Card className="p-3" data-testid="dose-row">
      <div className="flex items-center gap-3">
        <span className="grid place-items-center size-11 rounded-2xl text-white shrink-0" style={{ background: ACCENT }}>
          <Pill size={20} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-extrabold truncate">{d.name}{d.dose ? <span className="text-ink/55 font-bold text-sm"> · {d.dose}</span> : null}</p>
          <p className="text-sm text-ink/60">
            <span dir="ltr">{d.time}</span>
            {d.note ? ` · ${d.note}` : ''}
            {overdue ? <span className="text-red-700 font-bold"> · تأخرت</span> : null}
            {d.status === 'snoozed' && d.log?.snoozedUntil
              ? <span className="text-amber-700 font-bold"> · حتى <span dir="ltr">{d.log.snoozedUntil.slice(11)}</span></span> : null}
          </p>
        </div>
        <span className={cx('text-xs font-extrabold rounded-full px-2 py-1 shrink-0', STATUS[d.status].cls)}>
          {STATUS[d.status].label}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-2.5">
        <Button size="sm" style={{ background: ACCENT }} disabled={d.status === 'taken'}
          aria-label={`أُخذت ${d.name} ${d.time}`} onClick={() => mark(d, 'taken')}>
          <Check size={15} />أُخذت
        </Button>
        <Button size="sm" variant="outline" disabled={d.status === 'missed'}
          aria-label={`فاتت ${d.name} ${d.time}`} onClick={() => mark(d, 'missed')}>
          <X size={15} />فاتت
        </Button>
        <Button size="sm" variant="outline"
          aria-label={`تأجيل ${d.name} ${d.time}`} onClick={() => mark(d, 'snoozed')}>
          <Clock size={15} />تأجيل ٣٠ دقيقة
        </Button>
        {d.status !== 'pending' && (
          <Button size="sm" variant="ghost" aria-label={`تراجع ${d.name} ${d.time}`}
            onClick={() => mark(d, null)}>تراجع</Button>
        )}
      </div>
    </Card>
  )
}

function MedSheet({ open, onClose, initial, today, onSave }) {
  const [f, setF] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    setF(initial ? {
      ...initial, continuous: !initial.endDate,
      stock: initial.stock ?? '', refillThreshold: initial.refillThreshold,
    } : {
      id: uid(), name: '', dose: '', scheduleType: 'times', times: ['08:00'],
      intervalHours: 8, startTime: '08:00', startDate: today, endDate: '',
      continuous: true, note: '', stock: '', refillThreshold: 5,
    })
  }, [open, initial, today])
  if (!open || !f) return null
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const save = () => {
    if (!f.name.trim()) return setErr('اكتب اسم الدواء.')
    if (f.scheduleType === 'times' && !f.times.filter(Boolean).length) return setErr('أضف وقتًا واحدًا على الأقل.')
    if (!f.startDate) return setErr('اختر تاريخ البدء.')
    if (!f.continuous && (!f.endDate || f.endDate < f.startDate)) return setErr('تاريخ الانتهاء قبل البدء.')
    onSave({
      id: f.id, name: f.name.trim(), dose: f.dose.trim(), scheduleType: f.scheduleType,
      times: f.times.filter(Boolean), intervalHours: +f.intervalHours || 8, startTime: f.startTime || '08:00',
      startDate: f.startDate, endDate: f.continuous ? null : f.endDate, note: f.note.trim(),
      stock: f.stock === '' ? null : Math.max(0, Math.floor(+f.stock) || 0),
      refillThreshold: Math.max(0, Math.floor(+f.refillThreshold) || 0),
    })
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل دواء' : 'دواء جديد'}
      footer={<Button className="w-full" style={{ background: ACCENT }} onClick={save} data-testid="med-save">حفظ الدواء</Button>}>
      <Field label="اسم الدواء">
        <Input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="مثال: ميتفورمين" data-testid="med-name" />
      </Field>
      <Field label="الجرعة" hint="كما وصفها الطبيب، نص حر.">
        <Input value={f.dose} onChange={(e) => set('dose', e.target.value)} placeholder="مثال: قرص ٥٠٠ ملغ" data-testid="med-dose" />
      </Field>
      <Field label="المواعيد">
        <div className="flex gap-1.5 mb-2">
          <Chip active={f.scheduleType === 'times'} onClick={() => set('scheduleType', 'times')} data-testid="med-type-times">أوقات محددة يوميًا</Chip>
          <Chip active={f.scheduleType === 'interval'} onClick={() => set('scheduleType', 'interval')} data-testid="med-type-interval">كل N ساعة</Chip>
        </div>
        {f.scheduleType === 'times' ? (
          <div className="space-y-2">
            {f.times.map((t, i) => (
              <div key={i} className="flex gap-2 items-center">
                <Input type="time" value={t} data-testid={`med-time-${i}`} className="flex-1"
                  onChange={(e) => set('times', f.times.map((x, j) => (j === i ? e.target.value : x)))} />
                {f.times.length > 1 && (
                  <Button size="sm" variant="ghost" aria-label="حذف الوقت"
                    onClick={() => set('times', f.times.filter((_, j) => j !== i))}><Trash2 size={16} /></Button>
                )}
              </div>
            ))}
            <Button size="sm" variant="soft" data-testid="med-add-time"
              onClick={() => set('times', [...f.times, '20:00'])}><Plus size={15} />وقت آخر</Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <label className="flex-1">
              <span className="block text-xs font-bold mb-1 text-ink/60">كل (ساعة)</span>
              <Input type="number" min="1" max="72" value={f.intervalHours} data-testid="med-interval"
                onChange={(e) => set('intervalHours', e.target.value)} />
            </label>
            <label className="flex-1">
              <span className="block text-xs font-bold mb-1 text-ink/60">أول جرعة (وقت البدء)</span>
              <Input type="time" value={f.startTime} data-testid="med-start-time"
                onChange={(e) => set('startTime', e.target.value)} />
            </label>
          </div>
        )}
      </Field>
      <div className="flex gap-2">
        <div className="flex-1">
          <Field label="تاريخ البدء">
            <Input type="date" value={f.startDate} data-testid="med-start-date"
              onChange={(e) => set('startDate', e.target.value)} />
          </Field>
        </div>
        <div className="flex-1">
          <Field label="تاريخ الانتهاء">
            <Input type="date" value={f.endDate || ''} disabled={f.continuous} data-testid="med-end-date"
              onChange={(e) => set('endDate', e.target.value)} />
          </Field>
        </div>
      </div>
      <label className="flex items-center gap-2 mb-3 text-sm font-bold">
        <input type="checkbox" checked={f.continuous} data-testid="med-continuous"
          onChange={(e) => set('continuous', e.target.checked)} className="size-4 accent-cyan-700" />
        مستمر (بلا تاريخ انتهاء)
      </label>
      <Field label="ملاحظة" hint="مثال: مع الأكل، قبل النوم.">
        <Input value={f.note} onChange={(e) => set('note', e.target.value)} placeholder="مع الأكل" data-testid="med-note" />
      </Field>
      <div className="flex gap-2">
        <div className="flex-1">
          <Field label="الكمية المتبقية (اختياري)" hint="تنقص عند تأشير «أُخذت».">
            <Input type="number" min="0" value={f.stock} data-testid="med-stock"
              onChange={(e) => set('stock', e.target.value)} placeholder="مثال: ٣٠" />
          </Field>
        </div>
        <div className="flex-1">
          <Field label="تنبيه إعادة شراء عند">
            <Input type="number" min="0" value={f.refillThreshold} data-testid="med-threshold"
              onChange={(e) => set('refillThreshold', e.target.value)} />
          </Field>
        </div>
      </div>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

// تبويب «أدويتي» داخل قسم «صحتي» — قابل للتضمين دون غلاف Page،
// وبياناته تبقى بمفاتيحها rafeqi:meds:* كما هي.
export function MedsTab() {
  const st = useMeds()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState('today')
  const [sheet, setSheet] = useState(null) // null | {} جديد | دواء للتعديل
  const [toast, setToast] = useState('')
  useEffect(() => {
    if (params.get('new') === '1') {
      setSheet({})
      const next = new URLSearchParams(params); next.delete('new')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  const todayDoses = withStatus(dosesOn(st.meds, st.today), st.logs)
  const low = lowStockMeds(st.meds, st.today)
  const adherence = weeklyAdherence(st.meds, st.logs, st.now)
  const current = currentMeds(st.meds, st.today)
  const summary = doctorSummaryText(st.meds, st.today)

  const saveMed = (med) => {
    st.setRawMeds((list) => {
      const arr = normalizeMeds(list)
      return arr.some((m) => m.id === med.id) ? arr.map((m) => (m.id === med.id ? med : m)) : [...arr, med]
    })
    setToast('حُفظ الدواء ✓')
  }
  const deleteMed = (med) => {
    if (!window.confirm(`حذف «${med.name}» وسجل تأشير جرعاته؟`)) return
    st.setRawMeds((list) => normalizeMeds(list).filter((m) => m.id !== med.id))
    st.setRawLogs((list) => normalizeLogs(list).filter((l) => l.medId !== med.id))
  }
  const shareSummary = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'ملخص الأدوية الحالية', text: summary }); return } catch { /* أُلغيت */ } }
    try { await navigator.clipboard.writeText(summary); setToast('نُسخ الملخص ✓') } catch { setToast('تعذّرت المشاركة') }
  }

  return (
    <div>
      {canNotify() && permission() !== 'granted' && (
        <div className="flex justify-end mb-3 print:hidden">
          <Button size="sm" variant="soft" onClick={askPermission}><BellRing size={15} />تفعيل تنبيهات الجرعة</Button>
        </div>
      )}
      <Disclaimer />
      <div className="print:hidden">
        <Tabs value={tab} onChange={setTab} tabs={[
          { id: 'today', label: 'جرعات اليوم', icon: CalendarCheck, count: todayDoses.length || null },
          { id: 'meds', label: 'أدويتي', icon: Pill, count: st.meds.length || null },
          { id: 'adherence', label: 'الالتزام' },
          { id: 'doctor', label: 'ملخص الطبيب', icon: Stethoscope },
        ]} />
      </div>

      {low.length > 0 && tab !== 'doctor' && (
        <Card className="p-3 mb-3 print:hidden" data-testid="low-stock-alert">
          <p className="text-sm font-bold text-amber-800 flex gap-2">
            <TriangleAlert size={17} className="shrink-0 mt-0.5" />
            <span>قارب على النفاد — أعد الشراء: {low.map((m) => `${m.name} (بقي ${m.stock})`).join('، ')}</span>
          </p>
        </Card>
      )}

      {tab === 'today' && (
        todayDoses.length ? (
          <div className="space-y-2">
            {todayDoses.map((d) => <DoseRow key={d.id} d={d} now={st.now} mark={st.mark} />)}
          </div>
        ) : (
          <Empty icon={Pill} title="لا جرعات اليوم"
            text={st.meds.length ? 'لا دواء سارٍ اليوم، أو جرعاته تبدأ لاحقًا.' : 'أضف دواءك الأول بمواعيده كما وصفها الطبيب، وسيذكّرك رفيقي عند كل جرعة والتطبيق مفتوح.'}
            action={<Button style={{ background: ACCENT }} onClick={() => setSheet({})}><Plus size={17} />دواء جديد</Button>} />
        )
      )}

      {tab === 'meds' && (
        <div className="space-y-2">
          <Button className="w-full" style={{ background: ACCENT }} onClick={() => setSheet({})} data-testid="med-add">
            <Plus size={17} />دواء جديد
          </Button>
          {!st.meds.length && (
            <Empty icon={Pill} title="لا أدوية بعد" text="يبدأ القسم فارغًا — أدويتك وبياناتها الصحية تبقى على جهازك." />
          )}
          {st.meds.map((m) => {
            const s = stockStatus(m)
            return (
              <Card key={m.id} className="p-3" data-testid="med-card">
                <div className="flex items-start gap-3">
                  <span className="grid place-items-center size-11 rounded-2xl text-white shrink-0" style={{ background: ACCENT }}>
                    <Pill size={20} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold">{m.name}{m.dose ? <span className="text-ink/55 font-bold text-sm"> · {m.dose}</span> : null}
                      {!isCurrent(m, st.today) && <span className="text-xs text-ink/45 font-bold"> · غير سارٍ اليوم</span>}
                    </p>
                    <p className="text-sm text-ink/60">{scheduleLabel(m)} · {periodLabel(m)}{m.note ? ` · ${m.note}` : ''}</p>
                    {s && (
                      <p className={cx('text-sm font-bold flex items-center gap-1 mt-0.5', s.low ? 'text-amber-800' : 'text-ink/60')}
                        data-testid="med-stock-label">
                        <Package size={14} />المتبقي {s.stock}
                        {s.daysLeft != null ? ` · يكفي ~${s.daysLeft} ${s.daysLeft === 1 ? 'يوم' : 'أيام'}` : ''}
                        {s.low ? ' · أعد الشراء' : ''}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5 mt-2.5">
                  <Button size="sm" variant="outline" aria-label={`تعديل ${m.name}`} onClick={() => setSheet(m)}>
                    <Pencil size={14} />تعديل
                  </Button>
                  <Button size="sm" variant="danger" aria-label={`حذف ${m.name}`} onClick={() => deleteMed(m)}>
                    <Trash2 size={14} />حذف
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {tab === 'adherence' && (
        <Card className="p-4" data-testid="adherence">
          <p className="font-extrabold mb-1">التزام آخر ٧ أيام</p>
          {adherence.pct == null ? (
            <p className="text-sm text-ink/60">لا جرعات مستحقة في آخر ٧ أيام بعد — سيظهر التزامك هنا بعد أول جرعة.</p>
          ) : (
            <>
              <p className="text-4xl font-extrabold" style={{ color: ACCENT }} data-testid="adherence-pct">{adherence.pct}٪</p>
              <p className="text-sm text-ink/60 mb-3">
                أُخذت {adherence.taken} من {adherence.due} جرعة مستحقة · فاتت {adherence.missed} · غير مؤشّرة {adherence.pending}
              </p>
              <div className="space-y-1.5">
                {adherence.days.map((d) => (
                  <div key={d.date} className="flex items-center gap-2 text-sm">
                    <span className="w-20 shrink-0 font-bold text-ink/60">{fmtShortDate(d.date)}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-sand-100 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${d.pct ?? 0}%`, background: ACCENT }} />
                    </div>
                    <span className="w-16 shrink-0 text-ink/60">{d.due ? `${d.taken}/${d.due}` : '—'}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-ink/50 mt-3">سجل شخصي لمتابعتك — شاركه مع طبيبك إن رغبت، ولا يغيّر أي جرعة.</p>
            </>
          )}
        </Card>
      )}

      {tab === 'doctor' && (
        <div>
          <div className="print:hidden flex flex-wrap gap-2 mb-3">
            <Button style={{ background: ACCENT }} onClick={() => window.print()} data-testid="doctor-print">
              <Printer size={16} />طباعة / حفظ PDF
            </Button>
            <Button variant="outline" onClick={shareSummary} data-testid="doctor-share">
              <Share2 size={16} />مشاركة الملخص
            </Button>
            <Button variant="outline" data-testid="doctor-copy"
              onClick={async () => { try { await navigator.clipboard.writeText(summary); setToast('نُسخ الملخص ✓') } catch { setToast('تعذّر النسخ') } }}>
              <Copy size={16} />نسخ
            </Button>
          </div>
          <div className="meds-sheet mx-auto w-full max-w-[210mm] bg-[#ffffff] text-[#2b1a1c] shadow-[0_2px_16px_rgb(94_21_32/.14)] border border-[#f6e4d0] rounded-2xl print:rounded-none p-5"
            dir="rtl" data-testid="doctor-summary">
            <h2 className="text-xl font-extrabold mb-1">ملخص الأدوية الحالية</h2>
            <p className="text-sm text-[#2b1a1c]/60 mb-4">{fmtShortDate(st.today)} · الأدوية الحالية ومواعيدها فقط</p>
            {current.length ? (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b-2 border-[#2b1a1c]/15 text-start">
                    <th className="py-2 text-start">الدواء</th>
                    <th className="py-2 text-start">الجرعة</th>
                    <th className="py-2 text-start">المواعيد</th>
                    <th className="py-2 text-start">الفترة</th>
                    <th className="py-2 text-start">ملاحظة</th>
                  </tr>
                </thead>
                <tbody>
                  {current.map((m) => (
                    <tr key={m.id} className="border-b border-[#2b1a1c]/10">
                      <td className="py-2 font-extrabold">{m.name}</td>
                      <td className="py-2">{m.dose || '—'}</td>
                      <td className="py-2">{scheduleLabel(m)}</td>
                      <td className="py-2">{periodLabel(m)}</td>
                      <td className="py-2">{m.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p>لا أدوية حالية مسجلة.</p>}
            <p className="text-xs text-[#2b1a1c]/55 mt-5">منظم شخصي من تطبيق «رفيقي» — يُرجى التحقق مع الطبيب.</p>
          </div>
        </div>
      )}

      <MedSheet open={sheet !== null} onClose={() => setSheet(null)}
        initial={sheet?.id ? sheet : null} today={st.today} onSave={saveMed} />
      {toast && <Toast message={toast} onDone={() => setToast('')} />}
    </div>
  )
}
export default MedsTab

export function MedsWidget() {
  const st = useMeds()
  const nav = useNavigate()
  const next = nextDose(st.meds, st.logs, st.now)
  const low = lowStockMeds(st.meds, st.today)
  return (
    <Card className="p-3" data-testid="meds-widget">
      <button type="button" className="w-full text-start" onClick={() => nav('/health?tab=meds')}>
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Pill size={18} style={{ color: ACCENT }} />الجرعة القادمة
        </p>
        <p className="text-sm text-ink/65">
          {next
            ? `${next.name}${next.dose ? ` · ${next.dose}` : ''} — ${next.date === st.today ? 'اليوم' : fmtShortDate(next.date)} ${next.dueAt.slice(11)}${next.dueAt < st.now ? ' · تأخرت' : ''}${next.note ? ` · ${next.note}` : ''}`
            : st.meds.length ? 'لا جرعات قادمة — كلها مؤشّرة أو انتهت.' : 'أضف أدويتك ومواعيدها ليذكّرك رفيقي بكل جرعة.'}
        </p>
        {low.length > 0 && (
          <p className="text-sm font-bold text-amber-800 mt-1">قارب على النفاد: {low.map((m) => m.name).join('، ')}</p>
        )}
      </button>
    </Card>
  )
}
