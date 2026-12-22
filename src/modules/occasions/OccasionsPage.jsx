import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PartyPopper, Plus, Pencil, Bell, BellRing, Gift, Repeat, Archive,
  Share2, Download, Import, CalendarHeart, NotebookPen,
} from 'lucide-react'
import { Page, Card, Button, Chip, Sheet, Field, Input, Textarea, Empty, DeleteButton, Toast, Checkbox, cx } from '../../components/ui.jsx'
import DualDateInput from '../../components/DualDateInput.jsx'
import { useCollection, useStore } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, todayISO } from '../../core/format.js'
import { formatHijri } from '../../core/hijri.js'
import { unitWord } from '../../core/plural.js'
import { canNotify, permission, askPermission, notifyOnce } from '../../core/notify.js'
import { CATEGORIES, categoryOf, countdownLabel, splitOccasions, nearestOccasion, remindersDue, importFromHuqooq } from './logic.js'

export const NS = 'occasions'
export const ACCENT = '#7a1f2b'

const REMIND_PRESETS = [
  { v: null, label: 'بدون تذكير' }, { v: 0, label: 'في اليوم نفسه' },
  { v: 1, label: 'قبل يوم' }, { v: 3, label: 'قبل 3 أيام' },
  { v: 7, label: 'قبل أسبوع' }, { v: 14, label: 'قبل أسبوعين' },
]
const remindLabel = (d) => (d == null ? '' : d === 0 ? 'تذكير في اليوم نفسه' : `تذكير قبل ${d} ${unitWord(d, 'day')}`)

/** تذكيرات المناسبات: إشعار متصفح مرة واحدة لكل حدوث، والتطبيق مفتوح فقط */
function useOccasionReminders(items) {
  const [reminded, setReminded] = useStore(NS, 'reminded', {})
  useEffect(() => {
    const check = async () => {
      if (permission() !== 'granted') return
      for (const o of remindersDue(items, todayISO(), reminded)) {
        const sent = await notifyOnce(NS, `occ-${o.id}-${o.next}`, `مناسباتي: ${o.title}`, `${countdownLabel(o.days)} — ${fmtDate(o.next, { weekday: 'long', day: 'numeric', month: 'long' })}${o.gift ? ` · الهدية المخططة: ${o.gift}` : ''}`)
        if (sent) setReminded((r) => ({ ...r, [o.id]: o.next }))
      }
    }
    check()
    const t = setInterval(check, 60000)
    return () => clearInterval(t)
  }, [items, reminded, setReminded])
}

// ---------- صورة العدّ التنازلي للمشاركة (canvas محلي بهوية رفيقي) ----------
function wrapLines(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const w of words) {
    const trial = line ? `${line} ${w}` : w
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = w } else line = trial
    if (lines.length === maxLines) break
  }
  if (line && lines.length < maxLines) lines.push(line)
  return lines.length ? lines : ['']
}

export async function makeCountdownImage(occ) {
  const W = 1080, H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  try { await document.fonts.ready } catch { /* خط النظام يكفي */ }
  // خلفية رملية دافئة بتدرّج خفيف
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#fffaf4'); bg.addColorStop(1, '#f6e4d0')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)
  // شريط عنّابي علوي وقوس زخرفي
  ctx.fillStyle = '#7a1f2b'; ctx.fillRect(0, 0, W, 26)
  ctx.strokeStyle = '#f2711c'; ctx.lineWidth = 6
  ctx.beginPath(); ctx.arc(W / 2, 560, 330, 0, Math.PI * 2); ctx.stroke()
  ctx.strokeStyle = '#e9b6bd'; ctx.lineWidth = 3
  ctx.beginPath(); ctx.arc(W / 2, 560, 356, 0, Math.PI * 2); ctx.stroke()
  ctx.textAlign = 'center'; ctx.direction = 'rtl'
  ctx.fillStyle = '#7a1f2b'
  ctx.font = '800 54px Tajawal, sans-serif'
  ctx.fillText('مناسباتي', W / 2, 150)
  // العنوان
  ctx.fillStyle = '#2b2118'
  ctx.font = '800 72px Tajawal, sans-serif'
  const titleLines = wrapLines(ctx, occ.title, W - 180, 2)
  titleLines.forEach((l, i) => ctx.fillText(l, W / 2, 300 + i * 92))
  // العدّ التنازلي داخل القوس
  if (occ.days === 0) {
    ctx.fillStyle = '#d85a10'; ctx.font = '800 170px Tajawal, sans-serif'
    ctx.fillText('اليوم', W / 2, 610)
  } else if (occ.days === 1) {
    ctx.fillStyle = '#d85a10'; ctx.font = '800 170px Tajawal, sans-serif'
    ctx.fillText('غدًا', W / 2, 610)
  } else {
    ctx.fillStyle = '#7a1f2b'; ctx.font = '800 250px Tajawal, sans-serif'
    ctx.fillText(String(Math.abs(occ.days)), W / 2, 640)
    ctx.fillStyle = '#d85a10'; ctx.font = '800 64px Tajawal, sans-serif'
    ctx.fillText(occ.days > 0 ? `${unitWord(occ.days, 'day')} متبقية` : `${unitWord(-occ.days, 'day')} مضت`, W / 2, 740)
  }
  // التاريخان والفئة
  ctx.fillStyle = '#5e1520'; ctx.font = '700 52px Tajawal, sans-serif'
  ctx.fillText(fmtDate(occ.next, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 1010)
  ctx.fillStyle = '#8a6d4f'; ctx.font = '600 46px Tajawal, sans-serif'
  ctx.fillText(formatHijri(occ.next), W / 2, 1085)
  ctx.font = '700 44px Tajawal, sans-serif'; ctx.fillStyle = '#a83445'
  ctx.fillText(categoryOf(occ.category).label + (occ.yearly ? ' · تتكرر سنويًا' : ''), W / 2, 1165)
  // توقيع رفيقي
  ctx.fillStyle = '#7a1f2b'; ctx.font = '800 56px Tajawal, sans-serif'
  ctx.fillText('رفيقي', W / 2, 1275)
  return new Promise((res) => canvas.toBlob(res, 'image/png'))
}

async function shareCountdown(occ) {
  const blob = await makeCountdownImage(occ)
  if (!blob) return false
  const file = new File([blob], `occasion-${occ.next}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: occ.title, text: `${occ.title} — ${countdownLabel(occ.days)}` }); return true } catch { /* أُلغيت أو تعذّرت: ننزّل بدلًا منها */ }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = file.name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return true
}

// ---------- بطاقة مناسبة ----------
function OccasionCard({ occ, onEdit, onDelete, onShare, muted }) {
  const soon = occ.days >= 0 && occ.days <= 7
  return (
    <Card className={cx('p-3 mb-2 flex gap-3', muted && 'opacity-70', soon && 'border-ember-300 bg-ember-50/60')}>
      <div className={cx('shrink-0 w-[74px] rounded-2xl grid place-items-center py-2 text-center', occ.days === 0 ? 'bg-ember-500 text-white' : soon ? 'bg-ember-100 text-ember-600' : 'bg-maroon-50 text-maroon-700')}>
        {occ.days === 0 || occ.days === 1 || occ.days === -1 ? (
          <span className="font-extrabold text-lg leading-tight px-1">{countdownLabel(occ.days)}</span>
        ) : (
          <span>
            <span className="block font-extrabold text-3xl leading-none">{Math.abs(occ.days)}</span>
            <span className="block text-[11px] font-bold mt-1">{unitWord(Math.abs(occ.days), 'day')} {occ.days > 0 ? 'متبقية' : 'مضت'}</span>
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-extrabold leading-snug">{occ.title}</p>
        <p className="text-xs text-ink/60 mt-0.5">
          {fmtDate(occ.next, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {formatHijri(occ.next)}
        </p>
        <p className="text-xs mt-1 flex flex-wrap gap-1">
          <span className="rounded-full bg-sand-100 px-2 py-0.5 font-bold text-ink/70">{categoryOf(occ.category).label}</span>
          {occ.yearly && <span className="rounded-full bg-maroon-50 text-maroon-700 px-2 py-0.5 font-bold inline-flex items-center gap-1"><Repeat size={11} />سنوية{occ.calendar === 'hijri' ? ' هجرية' : ''}</span>}
          {occ.remindDays != null && occ.days >= 0 && <span className="rounded-full bg-ember-100 text-ember-600 px-2 py-0.5 font-bold inline-flex items-center gap-1"><Bell size={11} />{remindLabel(occ.remindDays)}</span>}
        </p>
        {occ.gift && <p className="text-xs text-ink/70 mt-1 flex items-center gap-1"><Gift size={13} className="text-maroon-600" />الهدية المخططة: {occ.gift}</p>}
        {occ.note && <p className="text-xs text-ink/55 mt-1 flex items-start gap-1"><NotebookPen size={13} className="mt-0.5 shrink-0" />{occ.note}</p>}
        <div className="flex gap-1.5 mt-2">
          <Button size="sm" variant="soft" onClick={() => onShare(occ)} aria-label={`صورة مشاركة ${occ.title}`}><Share2 size={14} />صورة العدّ</Button>
          <Button size="sm" variant="ghost" onClick={() => onEdit(occ)} aria-label={`تعديل ${occ.title}`}><Pencil size={14} />تعديل</Button>
          <DeleteButton label="" onConfirm={() => onDelete(occ.id)} />
        </div>
      </div>
    </Card>
  )
}

// ---------- نموذج إضافة/تعديل ----------
const emptyForm = () => ({ title: '', date: todayISO(), calendar: 'greg', yearly: false, category: 'family', note: '', gift: '', remindDays: null })

function OccasionSheet({ open, initial, onClose, onSave }) {
  const [f, setF] = useState(emptyForm)
  useEffect(() => { if (open) setF(initial ? { ...emptyForm(), ...initial } : emptyForm()) }, [open, initial])
  const valid = f.title.trim() && f.date
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل المناسبة' : 'مناسبة جديدة'}
      footer={<Button className="w-full" disabled={!valid} onClick={() => { onSave({ ...f, title: f.title.trim(), note: f.note.trim(), gift: f.gift.trim() }); onClose() }}>حفظ</Button>}>
      <Field label="عنوان المناسبة">
        <Input placeholder="مثال: زواج أخي، ذكرى زواجنا، رحلة العلا…" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </Field>
      <Field label="التاريخ" hint={f.calendar === 'hijri' ? 'التكرار السنوي الهجري يتبع الشهر واليوم الهجريين (أم القرى).' : undefined}>
        <DualDateInput value={f.date} calendar={f.calendar}
          onChange={(date) => setF({ ...f, date })}
          onCalendarChange={(calendar) => setF({ ...f, calendar })} />
      </Field>
      <div className="flex items-center gap-2 mb-3">
        <Checkbox checked={!!f.yearly} onChange={(yearly) => setF({ ...f, yearly })} label="تتكرر سنويًا" />
        <span className="text-sm font-bold">تتكرر سنويًا</span>
        <span className="text-xs text-ink/50">تتجدد تلقائيًا بعد مرورها</span>
      </div>
      <Field label="الفئة">
        <div className="flex gap-1.5 flex-wrap">
          {CATEGORIES.map((c) => <Chip key={c.id} type="button" active={f.category === c.id} onClick={() => setF({ ...f, category: c.id })}>{c.label}</Chip>)}
        </div>
      </Field>
      <Field label="الهدية المخططة (اختياري)">
        <Input placeholder="مثال: ساعة، باقة ورد، مبلغ…" value={f.gift} onChange={(e) => setF({ ...f, gift: e.target.value })} />
      </Field>
      <Field label="ملاحظة (اختياري)">
        <Textarea placeholder="أي تفاصيل تريد تذكّرها…" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </Field>
      <Field label="التذكير" hint="إشعار متصفح يعمل فقط حيث يدعمه الجهاز والتطبيق مفتوح — لا يوجد إشعار في الخلفية.">
        <div className="flex gap-1.5 flex-wrap mb-2">
          {REMIND_PRESETS.map((p) => <Chip key={String(p.v)} type="button" active={f.remindDays === p.v} onClick={() => setF({ ...f, remindDays: p.v })}>{p.label}</Chip>)}
        </div>
        <Input type="number" min="0" max="365" placeholder="أو عدد أيام مخصص قبلها"
          value={f.remindDays != null && !REMIND_PRESETS.some((p) => p.v === f.remindDays) ? f.remindDays : ''}
          onChange={(e) => setF({ ...f, remindDays: e.target.value === '' ? null : Math.max(0, Math.min(365, Math.round(+e.target.value) || 0)) })} />
      </Field>
    </Sheet>
  )
}

// ---------- الصفحة ----------
export default function OccasionsPage({ module }) {
  const occ = useCollection(NS, 'items', [])
  const huqooqOcc = useCollection('huqooq', 'occasions', []) // قراءة فقط للاستيراد الاختياري
  const [newOpen, setNewOpen] = useNewParam()
  const [editing, setEditing] = useState(null)
  const [showPast, setShowPast] = useState(false)
  const [toast, setToast] = useState('')
  const [perm, setPerm] = useState(permission())
  const today = todayISO()
  const { upcoming, past } = useMemo(() => splitOccasions(occ.items, today), [occ.items, today])
  const importable = useMemo(() => importFromHuqooq(huqooqOcc.items, occ.items), [huqooqOcc.items, occ.items])
  useOccasionReminders(occ.items)

  const save = (v) => {
    if (editing) { occ.update(editing.id, v); setToast('تم الحفظ ✓') }
    else { occ.add(v); setToast('أُضيفت المناسبة ✓') }
    setEditing(null)
  }
  const doImport = () => {
    importable.forEach((o) => occ.add(o))
    setToast(`استُوردت ${importable.length} من حقوقي (نسخ فقط، لم تتغير بيانات حقوقي) ✓`)
  }
  const share = async (o) => { if (await shareCountdown(o)) setToast('جهزت صورة العدّ التنازلي ✓') }

  return (
    <Page title={module.title} subtitle="عدّ تنازلي لمناسباتك السنوية والكبيرة" icon={PartyPopper} accent={ACCENT}
      actions={<>
        {canNotify() && perm !== 'granted' && (
          <Button size="sm" variant="soft" aria-label="تفعيل تنبيهات المناسبات"
            onClick={async () => setPerm(await askPermission())}><BellRing size={15} /></Button>
        )}
        <Button size="sm" onClick={() => { setEditing(null); setNewOpen(true) }}><Plus size={16} />مناسبة</Button>
      </>}>
      {upcoming[0] && (
        <Card className="p-4 mb-3 text-white border-0 bg-gradient-to-l from-maroon-700 to-maroon-500">
          <p className="text-xs font-bold text-white/80 flex items-center gap-1.5"><CalendarHeart size={15} />أقرب مناسبة</p>
          <p className="font-extrabold text-xl mt-1">{upcoming[0].title}</p>
          <p className="text-4xl font-extrabold mt-1">{countdownLabel(upcoming[0].days)}</p>
          <p className="text-sm text-white/85 mt-1">{fmtDate(upcoming[0].next, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {formatHijri(upcoming[0].next)}</p>
          <Button size="sm" variant="soft" className="mt-3" onClick={() => share(upcoming[0])}><Download size={14} />صورة عدّ تنازلي للمشاركة</Button>
        </Card>
      )}

      {importable.length > 0 && (
        <Card className="p-3 mb-3 border-ember-200 bg-ember-50/70">
          <p className="text-sm font-bold">في «حقوقي» {importable.length} {importable.length === 1 ? 'مناسبة هدية' : 'مناسبات هدايا'} غير موجودة هنا.</p>
          <p className="text-xs text-ink/60 mt-0.5">الاستيراد ينسخها هنا مرة واحدة فقط، دون حذف أو تعديل أي شيء في حقوقي.</p>
          <Button size="sm" variant="ember" className="mt-2" onClick={doImport}><Import size={15} />استيراد من حقوقي</Button>
        </Card>
      )}

      {!occ.items.length && (
        <Empty icon={PartyPopper} title="لا مناسبات بعد"
          text="أضف مناسبة كبيرة أو سنوية (ميلادية أو هجرية) وسيعدّ رفيقي الأيام المتبقية، مع تذكير وصورة عدّ تنازلي للمشاركة."
          action={<Button onClick={() => setNewOpen(true)}><Plus size={16} />أضف أول مناسبة</Button>} />
      )}

      {upcoming.map((o) => (
        <OccasionCard key={o.id} occ={o} onShare={share}
          onEdit={(x) => { setEditing(x); setNewOpen(true) }}
          onDelete={(id) => { occ.remove(id); setToast('حُذفت المناسبة') }} />
      ))}
      {!!occ.items.length && !upcoming.length && <p className="text-sm text-ink/55 mb-2">لا مناسبات قادمة — كلها في الأرشيف بالأسفل.</p>}

      {past.length > 0 && (
        <div className="mt-4">
          <button type="button" className="w-full flex items-center gap-2 font-extrabold text-ink/70 py-2" onClick={() => setShowPast(!showPast)} aria-expanded={showPast}>
            <Archive size={17} />الأرشيف — ما مضى ({past.length})
            <span className="text-xs font-bold text-maroon-700">{showPast ? 'إخفاء' : 'عرض'}</span>
          </button>
          {showPast && past.map((o) => (
            <OccasionCard key={o.id} occ={o} muted onShare={share}
              onEdit={(x) => { setEditing(x); setNewOpen(true) }}
              onDelete={(id) => { occ.remove(id); setToast('حُذفت المناسبة') }} />
          ))}
        </div>
      )}

      <p className="text-[11px] text-ink/50 mt-4 leading-relaxed">
        التذكير إشعار متصفح يعمل فقط حيث يدعمه الجهاز والتطبيق مفتوح، مرة واحدة لكل مناسبة — لا يوجد خادم إشعارات في الخلفية.
        السنوية الميلادية في 29 فبراير تُحسب 28 فبراير في السنوات غير الكبيسة، والهجرية تتبع أم القرى.
      </p>

      <OccasionSheet open={newOpen} initial={editing} onClose={() => { setNewOpen(false); setEditing(null) }} onSave={save} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function OccasionsWidget() {
  const occ = useCollection(NS, 'items', [])
  const nav = useNavigate()
  useOccasionReminders(occ.items)
  const next = nearestOccasion(occ.items, todayISO())
  if (!next) return null
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/occasions')}>
      <Card className="p-3 border-maroon-100 bg-gradient-to-l from-maroon-50 to-white">
        <p className="font-extrabold flex items-center gap-1.5"><PartyPopper size={18} style={{ color: ACCENT }} />{next.title} — {countdownLabel(next.days)}</p>
        <p className="text-xs text-ink/60 mt-0.5">{fmtDate(next.next, { weekday: 'long', day: 'numeric', month: 'long' })} · {formatHijri(next.next)}{next.gift ? ` · الهدية: ${next.gift}` : ''}</p>
      </Card>
    </button>
  )
}
