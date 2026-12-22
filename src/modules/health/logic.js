// منطق «صحتي» النقي — قياسات وملف صحي ومواعيد طبية، بلا React ولا تخزين.
// منظم شخصي فقط: لا تشخيص ولا تفسير طبي؛ حدود التنبيه وصفية يحددها
// المستخدم بنفسه، والصياغة الوحيدة عند تجاوزها: «خارج النطاق الذي حددته».
//
// نموذج البيانات (rafeqi:health:* — أدويتي تبقى rafeqi:meds:* كما هي):
//   measurements: [{ id, type:'weight'|'bp'|'glucose'|'pulse',
//     at:'YYYY-MM-DDTHH:MM', value:number, value2:number|null (الانبساطي للضغط),
//     note }]
//   ranges: { [type]: { min:number|null, max:number|null,
//             min2/max2 للضغط الانبساطي } } — حدود وصفية اختيارية
//   profile: { bloodType, allergies, chronic, surgeries,
//              emergencyName, emergencyRelation, emergencyPhone }
//              خصوصية مشددة: لا يظهر في أي ويدجت أو ملخص عام أبدًا.
//   appointments: [{ id, kind:'visit'|'lab'|'vaccine', title, place,
//     date:'YYYY-MM-DD', time:'HH:MM'|'', note,
//     status:'upcoming'|'done'|'cancelled' }]

export const NS = 'health'
export const ACCENT = '#0e7490'
export const SOON_DAYS = 7

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''))
const isDateTime = (s) => /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''))
const num = (v) => (v == null || v === '' || !Number.isFinite(+v) ? null : +v)
const str = (v, n = 300) => String(v || '').trim().slice(0, n)

export const MEASURE_TYPES = {
  weight: { label: 'الوزن', unit: 'كغ', dual: false },
  bp: { label: 'ضغط الدم', unit: 'مم زئبق', dual: true, label1: 'انقباضي', label2: 'انبساطي' },
  glucose: { label: 'سكر الدم', unit: 'ملغ/دل', dual: false },
  pulse: { label: 'النبض', unit: 'نبضة/دقيقة', dual: false },
}
export const MEASURE_TYPE_IDS = Object.keys(MEASURE_TYPES)

export function normalizeMeasurement(m = {}) {
  if (!m.id || !MEASURE_TYPES[m.type] || !isDateTime(m.at)) return null
  const value = num(m.value)
  if (value == null || value <= 0) return null
  let value2 = null
  if (MEASURE_TYPES[m.type].dual) {
    value2 = num(m.value2)
    if (value2 == null || value2 <= 0) return null
  }
  return { id: String(m.id), type: m.type, at: m.at, value, value2, note: str(m.note) }
}
export const normalizeMeasurements = (list) =>
  (Array.isArray(list) ? list.map(normalizeMeasurement).filter(Boolean) : [])
    .sort((a, b) => b.at.localeCompare(a.at))

/** قياسات نوع واحد مرتبة من الأقدم للأحدث (للرسم) */
export const seriesOf = (list, type) =>
  normalizeMeasurements(list).filter((m) => m.type === type).reverse()

/** أحدث قياس من أي نوع (للويدجت) أو null */
export const latestMeasurement = (list) => normalizeMeasurements(list)[0] || null

export function measureLabel(m) {
  if (!m) return ''
  const t = MEASURE_TYPES[m.type]
  return t.dual ? `${t.label} ${m.value}/${m.value2} ${t.unit}` : `${t.label} ${m.value} ${t.unit}`
}

/** تنقية حدود التنبيه الوصفية — كل حد اختياري، وإن انعكس min/max يُصحَّح */
export function normalizeRanges(raw = {}) {
  const out = {}
  for (const type of MEASURE_TYPE_IDS) {
    const r = raw?.[type] || {}
    const pair = (a, b) => {
      let min = num(a); let max = num(b)
      if (min != null && max != null && min > max) [min, max] = [max, min]
      return { min, max }
    }
    const main = pair(r.min, r.max)
    const second = MEASURE_TYPES[type].dual ? pair(r.min2, r.max2) : { min: null, max: null }
    out[type] = { min: main.min, max: main.max, min2: second.min, max2: second.max }
  }
  return out
}

const outside = (v, min, max) => (min != null && v < min) || (max != null && v > max)
/**
 * هل القياس خارج النطاق الوصفي الذي حدده المستخدم؟ بلا أي تفسير طبي —
 * الواجهة تعرض فقط «خارج النطاق الذي حددته».
 */
export function isOutOfRange(m, ranges) {
  if (!m) return false
  const r = normalizeRanges(ranges)[m.type]
  if (!r) return false
  if (outside(m.value, r.min, r.max)) return true
  if (MEASURE_TYPES[m.type].dual && m.value2 != null && outside(m.value2, r.min2, r.max2)) return true
  return false
}
export const hasRange = (ranges, type) => {
  const r = normalizeRanges(ranges)[type]
  return !!r && [r.min, r.max, r.min2, r.max2].some((v) => v != null)
}

/**
 * نقاط رسم اتجاه SVG بسيط: يعيد { points:'x,y ...', points2, min, max }
 * داخل صندوق w×h بهامش pad. سلسلة واحدة أو خطان للضغط. قيمة واحدة أو
 * قيم متساوية لا تكسر الرسم (تُوسَّط عموديًا).
 */
export function trendPoints(series, w = 300, h = 80, pad = 8) {
  const list = Array.isArray(series) ? series : []
  if (!list.length) return { points: '', points2: '', min: null, max: null }
  const vals = list.flatMap((m) => (m.value2 != null ? [m.value, m.value2] : [m.value]))
  let min = Math.min(...vals); let max = Math.max(...vals)
  if (min === max) { min -= 1; max += 1 }
  const x = (i) => (list.length === 1 ? w / 2 : pad + (i * (w - pad * 2)) / (list.length - 1))
  const y = (v) => h - pad - ((v - min) / (max - min)) * (h - pad * 2)
  const line = (get) => list.map((m, i) => `${x(i).toFixed(1)},${y(get(m)).toFixed(1)}`).join(' ')
  return {
    points: line((m) => m.value),
    points2: list.some((m) => m.value2 != null) ? line((m) => m.value2 ?? m.value) : '',
    min, max,
  }
}

// ---------- ملفي الصحي ----------
export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'لا أعرف']
export function normalizeProfile(p = {}) {
  return {
    bloodType: BLOOD_TYPES.includes(p.bloodType) ? p.bloodType : '',
    allergies: str(p.allergies, 1000),
    chronic: str(p.chronic, 1000),
    surgeries: str(p.surgeries, 1000),
    emergencyName: str(p.emergencyName, 120),
    emergencyRelation: str(p.emergencyRelation, 80),
    emergencyPhone: str(p.emergencyPhone, 40),
  }
}
export const profileFilled = (p) => Object.values(normalizeProfile(p)).some(Boolean)

// ---------- مواعيدي الطبية ----------
export const APPT_KINDS = {
  visit: { label: 'مراجعة' },
  lab: { label: 'تحليل' },
  vaccine: { label: 'تطعيم' },
}
export const APPT_STATUSES = {
  upcoming: { label: 'قادم' },
  done: { label: 'تم' },
  cancelled: { label: 'أُلغي' },
}

export function normalizeAppointment(a = {}) {
  if (!a.id || !isISODate(a.date)) return null
  const title = str(a.title, 160)
  if (!title) return null
  return {
    id: String(a.id),
    kind: APPT_KINDS[a.kind] ? a.kind : 'visit',
    title,
    place: str(a.place, 160),
    date: a.date,
    time: isTime(a.time) ? a.time : '',
    note: str(a.note),
    status: APPT_STATUSES[a.status] ? a.status : 'upcoming',
  }
}
const apptKey = (a) => `${a.date}T${a.time || '23:59'}`
/** ترتيب: القادمة الأقرب أولًا، ثم المنتهية (تم/أُلغي) الأحدث أولًا */
export function sortAppointments(list) {
  const all = (Array.isArray(list) ? list.map(normalizeAppointment).filter(Boolean) : [])
  const up = all.filter((a) => a.status === 'upcoming').sort((x, y) => apptKey(x).localeCompare(apptKey(y)))
  const past = all.filter((a) => a.status !== 'upcoming').sort((x, y) => apptKey(y).localeCompare(apptKey(x)))
  return [...up, ...past]
}
export const normalizeAppointments = sortAppointments

const dayDiff = (fromISO, toISO) =>
  Math.round((Date.parse(`${toISO}T12:00:00Z`) - Date.parse(`${fromISO}T12:00:00Z`)) / 86400000)

/** أيام متبقية لموعد (سالب = فات) */
export const daysUntilAppt = (a, today) => (a && isISODate(today) ? dayDiff(today, a.date) : null)
/** تنبيه بصري: قادم خلال ٧ أيام (شاملًا اليوم) ولم يُلغَ/يتم */
export function isSoonAppt(a, today) {
  if (!a || a.status !== 'upcoming') return false
  const d = daysUntilAppt(a, today)
  return d != null && d >= 0 && d <= SOON_DAYS
}
/** أقرب موعد طبي قادم (للويدجت) — يشمل موعد اليوم، ويتجاوز الفائت */
export function nextAppointment(list, today) {
  return sortAppointments(list).find(
    (a) => a.status === 'upcoming' && isISODate(today) && a.date >= today,
  ) || null
}

/**
 * مهمة «أجندتي» المقابلة لموعد طبي (ربط اختياري): معرّف حتمي من معرّف
 * الموعد فلا تتكرر عند الحفظ مجددًا. شكل مهمة أجندتي: {id,title,due,priority,done}
 */
export const agendaTaskId = (apptId) => `health-appt-${apptId}`
export function agendaTaskFor(a) {
  const appt = normalizeAppointment(a)
  if (!appt) return null
  return {
    id: agendaTaskId(appt.id),
    title: `موعد طبي: ${appt.title}${appt.place ? ` — ${appt.place}` : ''}${appt.time ? ` (${appt.time})` : ''}`,
    due: appt.date,
    priority: 'high',
    done: appt.status === 'done',
    createdAt: new Date().toISOString(),
  }
}
/** دمج مهمة الموعد في قائمة أجندتي دون تكرار ودون مسّ بقية المهام */
export function upsertAgendaTask(tasks, appt) {
  const task = agendaTaskFor(appt)
  const list = Array.isArray(tasks) ? tasks : []
  if (!task) return list
  return list.some((t) => t.id === task.id)
    ? list.map((t) => (t.id === task.id ? { ...t, title: task.title, due: task.due, done: task.done } : t))
    : [...list, task]
}
