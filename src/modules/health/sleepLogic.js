// منطق «نومي ومزاجي» النقي — تسجيل يومي وصفي داخل «صحتي»، بلا React ولا تخزين.
// لا أحكام طبية ولا تشخيص ولا توصية: متوسطات ورسوم لما سجّله المستخدم فقط،
// ومصاحبة العادات وصفية حذرة لا تدّعي سببية أبدًا.
//
// نموذج البيانات (rafeqi:health:dayLogs — يدخل النسخة الاحتياطية والمزامنة
// الاختيارية ككل مفاتيح rafeqi:*، ويبدأ فارغًا):
//   dayLogs: [{ date:'YYYY-MM-DD', sleepHours:number|null,
//     sleepStart:'HH:MM'|'', sleepEnd:'HH:MM'|'',
//     sleepQuality:1..5|null, mood:1..5|null, energy:1..5|null,
//     tags:string[], note:string }] — سجل واحد لكل يوم.
import { isDoneValue, logsMap, valueOn, startOf } from '../habits/logic.js'

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''))
const num = (v) => (v == null || v === '' || !Number.isFinite(+v) ? null : +v)
const round = (v, d = 1) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d)

export const DAY_TAGS = [
  'قهوة متأخرة', 'رياضة', 'ضغط عمل', 'شاشة قبل النوم',
  'قيلولة', 'سفر', 'تعب/مرض', 'وجبة ثقيلة',
]
export const SCALE_LABELS = {
  sleepQuality: ['سيئة جدًا', 'سيئة', 'متوسطة', 'جيدة', 'ممتازة'],
  mood: ['منخفض جدًا', 'منخفض', 'عادي', 'جيد', 'رائع'],
  energy: ['منخفضة جدًا', 'منخفضة', 'متوسطة', 'عالية', 'عالية جدًا'],
}

/** ساعات النوم بين وقت نوم واستيقاظ، يعبر منتصف الليل (23:30→06:30 = 7).
 *  وقتان متساويان غامضان (صفر أم ٢٤؟) فيعيد null. */
export function sleepHoursBetween(start, end) {
  if (!isTime(start) || !isTime(end)) return null
  const mins = (t) => (+t.slice(0, 2)) * 60 + (+t.slice(3))
  let diff = mins(end) - mins(start)
  if (diff === 0) return null
  if (diff < 0) diff += 1440
  return round(diff / 60, 2)
}

const scale = (v) => {
  const n = num(v)
  return n != null && n >= 1 && n <= 5 ? Math.round(n) : null
}

export function normalizeDayLog(l = {}) {
  if (!isISODate(l.date)) return null
  const sleepStart = isTime(l.sleepStart) ? l.sleepStart : ''
  const sleepEnd = isTime(l.sleepEnd) ? l.sleepEnd : ''
  let sleepHours = num(l.sleepHours)
  if (sleepHours == null && sleepStart && sleepEnd) sleepHours = sleepHoursBetween(sleepStart, sleepEnd)
  if (sleepHours != null && (sleepHours <= 0 || sleepHours > 24)) sleepHours = null
  const out = {
    date: l.date,
    sleepHours: round(sleepHours, 2),
    sleepStart,
    sleepEnd,
    sleepQuality: scale(l.sleepQuality),
    mood: scale(l.mood),
    energy: scale(l.energy),
    tags: [...new Set((Array.isArray(l.tags) ? l.tags : [])
      .map((t) => String(t || '').trim().slice(0, 40)).filter(Boolean))].slice(0, 12),
    note: String(l.note || '').trim().slice(0, 500),
  }
  // يوم بلا أي قيمة مسجلة ليس سجلًا
  if (out.sleepHours == null && out.sleepQuality == null && out.mood == null
    && out.energy == null && !out.tags.length && !out.note) return null
  return out
}

/** تنقية + سجل واحد لكل يوم (الأخير يفوز) + ترتيب الأحدث أولًا */
export function normalizeDayLogs(list) {
  const byDate = new Map()
  for (const l of Array.isArray(list) ? list : []) {
    const n = normalizeDayLog(l)
    if (n) byDate.set(n.date, n)
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date))
}

/** حفظ يوم (إضافة أو تحديث اليوم نفسه) دون تكرار ودون مسّ بقية الأيام */
export function upsertDayLog(list, log) {
  const n = normalizeDayLog(log)
  const rest = normalizeDayLogs(list).filter((l) => !n || l.date !== n.date)
  return n ? normalizeDayLogs([n, ...rest]) : rest
}
export const removeDayLog = (list, date) =>
  normalizeDayLogs(list).filter((l) => l.date !== date)

// ---------- تواريخ ----------
export const addDaysISO = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
/** آخر n يوم منتهية بـ endISO، من الأقدم للأحدث (للرسوم) */
export const lastDays = (endISO, n) =>
  Array.from({ length: n }, (_, i) => addDaysISO(endISO, i - (n - 1)))

const avg = (vals) => (vals.length ? round(vals.reduce((a, b) => a + b, 0) / vals.length, 1) : null)
const pick = (logs, key) => logs.map((l) => l[key]).filter((v) => v != null)

/**
 * إحصاء فترة آخر `days` يوم منتهية بـ endISO: متوسطات تتجاهل الأيام
 * الناقصة والقيم الفارغة، وأعلى/أدنى يوم مزاجًا (ثم طاقة ثم جودة نوم).
 * وصف لما سُجّل فقط — لا حكم ولا توصية.
 */
export function periodStats(list, endISO, days) {
  const dates = new Set(lastDays(endISO, days))
  const logs = normalizeDayLogs(list).filter((l) => dates.has(l.date))
  const withMood = logs.filter((l) => l.mood != null)
  const rank = (l) => l.mood * 100 + (l.energy ?? 0) * 10 + (l.sleepQuality ?? 0)
  const sorted = [...withMood].sort((a, b) => rank(b) - rank(a) || b.date.localeCompare(a.date))
  return {
    days,
    count: logs.length,
    avgSleep: avg(pick(logs, 'sleepHours')),
    avgQuality: avg(pick(logs, 'sleepQuality')),
    avgMood: avg(pick(logs, 'mood')),
    avgEnergy: avg(pick(logs, 'energy')),
    bestDay: sorted[0] || null,
    worstDay: sorted.length > 1 ? sorted[sorted.length - 1] : null,
  }
}

/**
 * أعمدة رسم SVG لفترة: قيمة كل يوم أو null للناقص (يُرسم فراغًا باهتًا).
 * مقياس النوم حتى ١٢ ساعة على الأقل حتى لا يتضخم فرق صغير،
 * ومقاييس ١..٥ ثابتة السقف.
 */
export function chartBars(list, endISO, days, metric) {
  const byDate = new Map(normalizeDayLogs(list).map((l) => [l.date, l]))
  const values = lastDays(endISO, days).map((date) => ({
    date, value: byDate.get(date)?.[metric] ?? null,
  }))
  const present = values.map((v) => v.value).filter((v) => v != null)
  const max = metric === 'sleepHours'
    ? Math.max(12, ...present)
    : 5
  return values.map((v) => ({
    ...v,
    heightPct: v.value == null ? 0 : Math.max(4, Math.round((v.value / max) * 100)),
  }))
}

/** «7.5» ← «٧ ساعات ونصف» بصياغة بسيطة، وnull ← «—» */
export function fmtSleepHours(h) {
  if (h == null) return '—'
  const whole = Math.floor(h)
  const mins = Math.round((h - whole) * 60)
  if (!mins) return `${whole} ساعة`
  if (!whole) return `${mins} دقيقة`
  return `${whole} ساعة و${mins} دقيقة`
}

/**
 * مصاحبة وصفية مع «عاداتي»: متوسط جودة النوم والمزاج في أيام إنجاز كل
 * عادة مقابل أيام عدم إنجازها (من الأيام المسجلة هنا فقط، ومنذ بدء العادة).
 * تظهر فقط عند يومين على الأقل في كل جانب. مصاحبة لا سببية — الصياغة في
 * الواجهة تقول ذلك صراحة.
 */
export function habitCompanions(dayLogs, habits, habitLogs, minEach = 2) {
  const logs = normalizeDayLogs(dayLogs)
  const map = logsMap(habitLogs)
  const out = []
  for (const habit of Array.isArray(habits) ? habits : []) {
    if (!habit?.id || habit.archived) continue
    const start = startOf(habit)
    const done = []
    const other = []
    for (const l of logs) {
      if (l.date < start) continue
      if (l.sleepQuality == null && l.mood == null) continue
      ;(isDoneValue(habit, valueOn(map, habit.id, l.date)) ? done : other).push(l)
    }
    if (done.length < minEach || other.length < minEach) continue
    out.push({
      habitId: habit.id,
      name: String(habit.name || '').trim() || 'عادة',
      doneDays: done.length,
      otherDays: other.length,
      avgQualityDone: avg(pick(done, 'sleepQuality')),
      avgQualityOther: avg(pick(other, 'sleepQuality')),
      avgMoodDone: avg(pick(done, 'mood')),
      avgMoodOther: avg(pick(other, 'mood')),
    })
  }
  return out
}
