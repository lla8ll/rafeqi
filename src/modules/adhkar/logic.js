// منطق «أذكاري» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// النصوص لا تُنسخ هنا: تُستورد من «سكينة» (src/modules/sakina/adhkar.js)
// وهي حرفيًا من «حصن المسلم» مع حاشية المصدر/التخريج لكل ذكر.
// مشاركة التقدم مع سكينة: سكينة تحفظ إتمام المجموعة فقط في
// rafeqi:sakina:log[التاريخ][sabah|masa|sleep|prayer] (عدّها داخل الجلسة
// لا يُحفظ أصلًا)، فنكتب العلم نفسه عند إتمام المجموعة هنا، ونقرأه عند
// العرض وحساب السلسلة — المعنى واحد («أنجزت المجموعة اليوم») فلا كسر.
// العدّ التفصيلي لكل ذكر والمسبحة والمختارة في rafeqi:adhkar:*.
import { ADHKAR } from '../sakina/adhkar.js'

export const NS = 'adhkar'
export const ACCENT = '#0f766e'

export const GROUPS = [
  { id: 'sabah', label: 'الصباح', src: 'sabah_masa', when: 'morning', sakinaLog: 'sabah' },
  { id: 'masa', label: 'المساء', src: 'sabah_masa', when: 'evening', sakinaLog: 'masa' },
  { id: 'prayer', label: 'بعد الصلاة', src: 'prayer', sakinaLog: 'prayer' },
  { id: 'sleep', label: 'قبل النوم', src: 'sleep', sakinaLog: 'sleep' },
  { id: 'favorites', label: 'مختارة', src: null, sakinaLog: null },
]
export const groupOf = (id) => GROUPS.find((g) => g.id === id) || GROUPS[0]

/** أذكار مجموعة: من نصوص سكينة نفسها؛ «مختارة» من معرّفات المفضلة بترتيب اختيارها */
export function groupItems(groupId, favorites = []) {
  const g = groupOf(groupId)
  if (g.id === 'favorites') {
    const byId = new Map(ADHKAR.map((a) => [a.id, a]))
    return [...new Set(favorites)].map((id) => byId.get(id)).filter(Boolean)
  }
  return ADHKAR.filter((a) => a.cat === g.src && (!a.when || a.when === 'both' || a.when === g.when))
}

const clampCount = (n, goal) => Math.max(0, Math.min(goal, Math.floor(+n) || 0))

/** تقدم مجموعة من عدّاداتها { itemId: n }: أذكار منجزة/كلية وعدّات ونسبة */
export function groupProgress(items, counts = {}) {
  let doneItems = 0, doneCounts = 0, totalCounts = 0
  for (const it of items) {
    const goal = Math.max(1, it.count || 1)
    const n = clampCount(counts[it.id], goal)
    totalCounts += goal
    doneCounts += n
    if (n >= goal) doneItems += 1
  }
  return {
    doneItems, totalItems: items.length, doneCounts, totalCounts,
    pct: totalCounts ? Math.round((doneCounts / totalCounts) * 100) : 0,
    complete: items.length > 0 && doneItems === items.length,
  }
}

/** عدّة واحدة (لا تتجاوز الهدف) — يعيد عدّادات جديدة */
export function increment(counts = {}, item) {
  const goal = Math.max(1, item?.count || 1)
  return { ...counts, [item.id]: clampCount((counts[item.id] || 0) + 1, goal) }
}
export const resetCounts = () => ({})

/** دمج إتمام «أذكاري» مع سجل سكينة: { تاريخ: { sabah, masa, sleep, prayer, favorites } } */
export function mergeDone(adhkarDone = {}, sakinaLog = {}) {
  const out = {}
  const put = (date, key) => { if (date && key) { out[date] = { ...(out[date] || {}), [key]: true } } }
  for (const [date, day] of Object.entries(adhkarDone || {}))
    for (const g of GROUPS) if (day?.[g.id]) put(date, g.id)
  for (const [date, day] of Object.entries(sakinaLog || {}))
    for (const g of GROUPS) if (g.sakinaLog && day?.[g.sakinaLog]) put(date, g.id)
  return out
}

/** الورد اليومي = الصباح والمساء معًا */
export const isWirdDone = (day = {}) => !!(day.sabah && day.masa)

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
export function addDays(iso, n) {
  if (!isISODate(iso)) return ''
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return dt.toISOString().slice(0, 10)
}

/** سلسلة أيام إتمام الورد الحالية: اليوم غير المكتمل لا يكسرها (تبدأ من أمس) */
export function wirdStreak(doneMap = {}, today) {
  if (!isISODate(today)) return 0
  let cursor = isWirdDone(doneMap[today]) ? today : addDays(today, -1)
  let streak = 0
  while (isWirdDone(doneMap[cursor])) { streak += 1; cursor = addDays(cursor, -1) }
  return streak
}

/** أطول سلسلة ورد في السجل كله */
export function bestWirdStreak(doneMap = {}) {
  const dates = Object.keys(doneMap).filter((d) => isISODate(d) && isWirdDone(doneMap[d])).sort()
  let best = 0, run = 0, prev = ''
  for (const d of dates) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** تنقية تقدم العدّادات: نحتفظ بآخر keepDays يومًا فقط (الإتمام يبقى في done) */
export function pruneProgress(progress = {}, today, keepDays = 14) {
  if (!isISODate(today)) return progress || {}
  const floor = addDays(today, -(keepDays - 1))
  return Object.fromEntries(Object.entries(progress || {}).filter(([d]) => isISODate(d) && d >= floor && d <= today))
}

// ——— المسبحة الحرة ———
export const TASBIH_PHRASES = ['سُبْحَانَ اللَّهِ', 'الْحَمْدُ لِلَّهِ', 'اللَّهُ أَكْبَرُ', 'لَا إِلَهَ إِلَّا اللَّهُ', 'أَسْتَغْفِرُ اللَّهَ', 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ']
export const TASBIH_GOALS = [33, 100, 300, 1000]
export const DEFAULT_TASBIH = { phrase: TASBIH_PHRASES[0], goal: 100, days: {}, total: 0 }

export function normalizeTasbih(t = {}) {
  const days = {}
  for (const [d, n] of Object.entries(t.days || {})) if (isISODate(d) && +n > 0) days[d] = Math.floor(+n)
  return {
    phrase: String(t.phrase || DEFAULT_TASBIH.phrase).slice(0, 120) || DEFAULT_TASBIH.phrase,
    goal: +t.goal > 0 ? Math.min(100000, Math.floor(+t.goal)) : DEFAULT_TASBIH.goal,
    days,
    total: Math.max(0, Math.floor(+t.total) || 0),
  }
}
export const tasbihToday = (t, today) => normalizeTasbih(t).days[today] || 0
/** عدّة مسبحة: تزيد اليوم والمجموع الكلي؛ يوم جديد يبدأ عدّه من صفر تلقائيًا */
export function tasbihTap(t, today) {
  const s = normalizeTasbih(t)
  if (!isISODate(today)) return s
  return { ...s, days: { ...s.days, [today]: (s.days[today] || 0) + 1 }, total: s.total + 1 }
}
export function tasbihResetToday(t, today) {
  const s = normalizeTasbih(t)
  const n = s.days[today] || 0
  const days = { ...s.days }
  delete days[today]
  return { ...s, days, total: Math.max(0, s.total - n) }
}
export function tasbihProgress(t, today) {
  const s = normalizeTasbih(t)
  const n = s.days[today] || 0
  return { count: n, goal: s.goal, pct: Math.min(100, Math.round((n / s.goal) * 100)), reached: n >= s.goal }
}

// ——— حجم خط الأذكار ———
export const FONT_MIN = 0.9
export const FONT_MAX = 1.6
export const clampFont = (v) => Math.round(Math.max(FONT_MIN, Math.min(FONT_MAX, +v || 1)) * 10) / 10
