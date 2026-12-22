// منطق «أدويتي» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// منظم شخصي فقط: لا يقدّم أي إرشاد طبي، ولا يغيّر جرعة أو موعدًا من عنده؛
// يعرض ما أدخله المستخدم كما هو وينبّه عند حلول الموعد والتطبيق مفتوح.
//
// نموذج البيانات (rafeqi:meds:*):
//   medications: [{ id, name, dose, scheduleType:'times'|'interval',
//     times:['08:00',...], intervalHours, startTime:'22:00',
//     startDate:'YYYY-MM-DD', endDate:'YYYY-MM-DD'|null (null = مستمر),
//     note, stock:number|null, refillThreshold:number }]
//   doseLogs: [{ id:'<medId>@<YYYY-MM-DDTHH:MM>', medId, scheduledAt,
//     status:'taken'|'missed'|'snoozed', at, snoozedUntil }]
//
// كل الحساب على «ساعة حائط» محلية بصيغة YYYY-MM-DDTHH:MM دون تحويل منطقة
// زمنية: نحوّلها لأرقام عبر Date.UTC كمجرّد عدّاد تقويمي، فتعبر الجرعات
// منتصف الليل (كل ٨ ساعات من ٢٢:٠٠ ← ٠٦:٠٠ ثم ١٤:٠٠...) دون انزياح.

export const NS = 'meds'
export const ACCENT = '#0e7490'
export const SNOOZE_MINUTES = 30
export const DEFAULT_REFILL_THRESHOLD = 5

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''))
const isDateTime = (s) => /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''))

const pad = (n) => String(n).padStart(2, '0')
/** 'YYYY-MM-DDTHH:MM' ← دقائق عدّادية (UTC كتقويم فقط) */
function toMinutes(dt) {
  const [d, t] = String(dt).split('T')
  const [y, m, dd] = d.split('-').map(Number)
  const [hh, mm] = (t || '00:00').split(':').map(Number)
  return Date.UTC(y, m - 1, dd, hh, mm) / 60000
}
function fromMinutes(min) {
  const d = new Date(min * 60000)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}
export const dateOf = (dt) => String(dt || '').slice(0, 10)
export const timeOf = (dt) => String(dt || '').slice(11, 16)
export function addDays(iso, n) {
  if (!isISODate(iso)) return ''
  return dateOf(fromMinutes(toMinutes(`${iso}T12:00`) + n * 1440))
}
export const addMinutes = (dt, n) => (isDateTime(dt) ? fromMinutes(toMinutes(dt) + n) : '')
/** الآن بصيغة ساعة الحائط المحلية */
export function nowLocal(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** تنقية دواء من أي مصدر (نموذج/نسخة احتياطية) إلى الشكل المعتمد أو null */
export function normalizeMed(m = {}) {
  const name = String(m.name || '').trim().slice(0, 120)
  if (!name || !m.id) return null
  const scheduleType = m.scheduleType === 'interval' ? 'interval' : 'times'
  const times = [...new Set((Array.isArray(m.times) ? m.times : []).filter(isTime))].sort()
  const intervalHours = Math.min(72, Math.max(1, Math.round(+m.intervalHours) || 8))
  const startDate = isISODate(m.startDate) ? m.startDate : ''
  if (!startDate) return null
  if (scheduleType === 'times' && !times.length) return null
  const endDate = isISODate(m.endDate) && m.endDate >= startDate ? m.endDate : null
  const stock = m.stock == null || m.stock === '' || !Number.isFinite(+m.stock)
    ? null : Math.max(0, Math.floor(+m.stock))
  return {
    id: String(m.id), name,
    dose: String(m.dose || '').trim().slice(0, 120),
    scheduleType, times, intervalHours,
    startTime: isTime(m.startTime) ? m.startTime : (times[0] || '08:00'),
    startDate, endDate,
    note: String(m.note || '').trim().slice(0, 300),
    stock,
    refillThreshold: Math.max(0, Math.floor(+m.refillThreshold) || DEFAULT_REFILL_THRESHOLD),
  }
}
export const normalizeMeds = (list) => (Array.isArray(list) ? list.map(normalizeMed).filter(Boolean) : [])
export const normalizeLogs = (list) => (Array.isArray(list) ? list : [])
  .filter((l) => l?.id && l?.medId && isDateTime(l.scheduledAt) && ['taken', 'missed', 'snoozed'].includes(l.status))

/** هل الدواء سارٍ في يوم معيّن؟ (بدأ ولم ينتهِ) */
export const isActiveOn = (med, iso) => !!med && isISODate(iso) && med.startDate <= iso && (!med.endDate || med.endDate >= iso)
export const isCurrent = (med, today) => isActiveOn(med, today)

const dose = (med, scheduledAt) => ({
  id: `${med.id}@${scheduledAt}`, medId: med.id, name: med.name, dose: med.dose,
  note: med.note, scheduledAt, date: dateOf(scheduledAt), time: timeOf(scheduledAt),
})

/**
 * جرعات دواء في يوم واحد.
 * - times: الأوقات المحددة ذلك اليوم.
 * - interval: من مرساة (تاريخ البدء + وقت البدء) كل N ساعة بلا انقطاع،
 *   فنأخذ ما يقع داخل اليوم المطلوب — بما يعبر منتصف الليل من اليوم السابق.
 */
export function dosesForDay(med, iso) {
  if (!isActiveOn(med, iso)) return []
  if (med.scheduleType === 'times') return med.times.map((t) => dose(med, `${iso}T${t}`))
  const step = med.intervalHours * 60
  const anchor = toMinutes(`${med.startDate}T${med.startTime}`)
  const dayStart = toMinutes(`${iso}T00:00`)
  const dayEnd = dayStart + 1440
  // أول جرعة >= بداية اليوم: k = ceil((dayStart-anchor)/step) ولا تسبق المرساة
  const k0 = Math.max(0, Math.ceil((dayStart - anchor) / step))
  const out = []
  for (let at = anchor + k0 * step; at < dayEnd; at += step) {
    const dt = fromMinutes(at)
    if (med.endDate && dateOf(dt) > med.endDate) break
    out.push(dose(med, dt))
  }
  return out
}

/** جرعات كل الأدوية بين يومين شاملين، مرتبة بالموعد ثم الاسم */
export function dosesBetween(meds, fromISO, toISO) {
  if (!isISODate(fromISO) || !isISODate(toISO) || fromISO > toISO) return []
  const out = []
  for (const med of normalizeMeds(meds)) {
    for (let d = fromISO; d <= toISO; d = addDays(d, 1)) out.push(...dosesForDay(med, d))
  }
  return out.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt) || a.name.localeCompare(b.name, 'ar'))
}
export const dosesOn = (meds, iso) => dosesBetween(meds, iso, iso)

const logMap = (logs) => new Map(normalizeLogs(logs).map((l) => [l.id, l]))
/** إلحاق حالة التأشير بكل جرعة */
export const withStatus = (doses, logs) => {
  const map = logMap(logs)
  return doses.map((d) => ({ ...d, log: map.get(d.id) || null, status: map.get(d.id)?.status || 'pending' }))
}

/**
 * الجرعة القادمة للويدجت: أبكر جرعة غير مؤشّرة (أُخذت/فاتت) من بداية اليوم
 * فصاعدًا — فتظهر المتأخرة اليوم بوصفها مستحقة لا تُنسى — والمؤجلة بموعد
 * تأجيلها. يبحث حتى ٦٠ يومًا أو نهاية الدواء أيهما أقرب.
 */
export function nextDose(meds, logs, now = nowLocal()) {
  const today = dateOf(now)
  const map = logMap(logs)
  const candidates = withStatus(dosesBetween(meds, today, addDays(today, 60)), logs)
    .filter((d) => d.status !== 'taken' && d.status !== 'missed')
    .map((d) => ({ ...d, dueAt: d.status === 'snoozed' && d.log?.snoozedUntil ? d.log.snoozedUntil : d.scheduledAt }))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  void map
  return candidates[0] || null
}

/** جرعات حان موعدها الآن (خلال آخر windowMinutes) وغير مؤشّرة — للتنبيه والتطبيق مفتوح */
export function dueForNotification(meds, logs, now = nowLocal(), windowMinutes = 15) {
  const today = dateOf(now)
  const from = addMinutes(now, -windowMinutes)
  return withStatus(dosesBetween(meds, addDays(today, -1), today), logs)
    .filter((d) => d.status !== 'taken' && d.status !== 'missed')
    .map((d) => ({ ...d, dueAt: d.status === 'snoozed' && d.log?.snoozedUntil ? d.log.snoozedUntil : d.scheduledAt }))
    .filter((d) => d.dueAt <= now && d.dueAt > from)
}

/**
 * تأشير جرعة مع ضبط المخزون: النقص عند الانتقال إلى «أُخذت» فقط (لا يتكرر
 * بضغطة ثانية)، ويعود +١ عند التراجع عنها إلى فاتت/تأجلت/حذف التأشير.
 * status=null يحذف التأشير. يعيد { medications, doseLogs } جديدين.
 */
export function applyDoseStatus(meds, logs, doseObj, status, now = nowLocal()) {
  const medications = normalizeMeds(meds)
  const doseLogs = normalizeLogs(logs)
  const prev = doseLogs.find((l) => l.id === doseObj.id)
  const wasTaken = prev?.status === 'taken'
  const isTaken = status === 'taken'
  const delta = isTaken && !wasTaken ? -1 : !isTaken && wasTaken ? 1 : 0
  const nextMeds = medications.map((m) => (m.id === doseObj.medId && m.stock != null && delta !== 0
    ? { ...m, stock: Math.max(0, m.stock + delta) } : m))
  const rest = doseLogs.filter((l) => l.id !== doseObj.id)
  if (!status) return { medications: nextMeds, doseLogs: rest }
  const entry = {
    id: doseObj.id, medId: doseObj.medId, scheduledAt: doseObj.scheduledAt,
    status, at: now,
    ...(status === 'snoozed' ? { snoozedUntil: addMinutes(now, SNOOZE_MINUTES) } : {}),
  }
  return { medications: nextMeds, doseLogs: [...rest, entry] }
}

/** جرعات اليوم الواحد المتوقعة تقريبًا (لتقدير أيام المخزون) */
export const dosesPerDay = (med) => (med.scheduleType === 'interval' ? 24 / med.intervalHours : med.times.length)

/** حالة المخزون: منخفض عند بلوغ حد إعادة الشراء أو دونه */
export function stockStatus(med) {
  if (!med || med.stock == null) return null
  const perDay = dosesPerDay(med)
  return {
    stock: med.stock,
    threshold: med.refillThreshold,
    low: med.stock <= med.refillThreshold,
    empty: med.stock === 0,
    daysLeft: perDay > 0 ? Math.floor(med.stock / perDay) : null,
  }
}
export const lowStockMeds = (meds, today) =>
  normalizeMeds(meds).filter((m) => isCurrent(m, today) && stockStatus(m)?.low)

/**
 * التزام آخر ٧ أيام شاملًا اليوم: الجرعات المستحقة حتى الآن فقط (لا تُحسب
 * جرعات اليوم القادمة ضد المستخدم). النسبة = أُخذت ÷ مستحقة.
 */
export function weeklyAdherence(meds, logs, now = nowLocal()) {
  const today = dateOf(now)
  const map = logMap(logs)
  const days = []
  let taken = 0, missed = 0, pending = 0
  for (let i = 6; i >= 0; i--) {
    const date = addDays(today, -i)
    const due = dosesOn(meds, date).filter((d) => d.scheduledAt <= now)
    const day = { date, due: due.length, taken: 0, missed: 0, pending: 0 }
    for (const d of due) {
      const s = map.get(d.id)?.status
      if (s === 'taken') day.taken += 1
      else if (s === 'missed') day.missed += 1
      else day.pending += 1 // غير مؤشّرة أو مؤجلة ولم تُؤخذ بعد
    }
    day.pct = day.due ? Math.round((day.taken / day.due) * 100) : null
    taken += day.taken; missed += day.missed; pending += day.pending
    days.push(day)
  }
  const due = taken + missed + pending
  return { days, taken, missed, pending, due, pct: due ? Math.round((taken / due) * 100) : null }
}

/** وصف الجدول بجملة واحدة */
export function scheduleLabel(med) {
  if (med.scheduleType === 'interval') return `كل ${med.intervalHours} ${med.intervalHours === 1 ? 'ساعة' : med.intervalHours === 2 ? 'ساعتين' : 'ساعات'} من ${med.startTime}`
  return `يوميًا ${med.times.join(' · ')}`
}
export const periodLabel = (med) => (med.endDate ? `من ${med.startDate} إلى ${med.endDate}` : `من ${med.startDate} · مستمر`)

/** الأدوية الحالية فقط (السارية اليوم) مرتبة بالاسم — لملخص الطبيب */
export const currentMeds = (meds, today) =>
  normalizeMeds(meds).filter((m) => isCurrent(m, today))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'))

/**
 * نص ملخص الطبيب للمشاركة/النسخ: الأدوية الحالية ومواعيدها فقط —
 * لا سجل التزام ولا مخزون ولا بيانات أخرى.
 */
export function doctorSummaryText(meds, today) {
  const list = currentMeds(meds, today)
  const lines = [`ملخص الأدوية الحالية — ${today}`, '']
  if (!list.length) lines.push('لا أدوية حالية مسجلة.')
  list.forEach((m, i) => {
    lines.push(`${i + 1}. ${m.name}${m.dose ? ` — ${m.dose}` : ''}`)
    lines.push(`   المواعيد: ${scheduleLabel(m)}`)
    lines.push(`   الفترة: ${periodLabel(m)}`)
    if (m.note) lines.push(`   ملاحظة: ${m.note}`)
  })
  lines.push('', 'منظم شخصي من تطبيق «رفيقي» — يُرجى التحقق مع الطبيب.')
  return lines.join('\n')
}
