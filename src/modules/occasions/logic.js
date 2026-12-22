// منطق «مناسباتي» النقي — بلا React وبلا تخزين، قابل للاختبار مباشرة.
// المناسبة: { id, title, date:'YYYY-MM-DD' (ميلادي دائمًا), calendar:'greg'|'hijri',
//             yearly:boolean, category:'family'|'work'|'travel'|'memory',
//             note, gift, remindDays:number|null, source?, sourceId? }
// السنوية تتجدد تلقائيًا: الميلادية بنفس الشهر واليوم كل سنة (29 فبراير → 28 فبراير
// في السنوات غير الكبيسة)، والهجرية بنفس الشهر واليوم الهجريين (30 → آخر يوم في
// الشهر إن كان 29) عبر src/core/hijri.js (أم القرى). لا تسبق أول حدوث لها تاريخها الأصلي.
import { toHijri, fromHijri } from '../../core/hijri.js'
import { formatCount } from '../../core/plural.js'

export const CATEGORIES = [
  { id: 'family', label: 'عائلية' },
  { id: 'work', label: 'عمل' },
  { id: 'travel', label: 'سفر' },
  { id: 'memory', label: 'ذكرى' },
]
export const categoryOf = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0]

// ---------- تواريخ ISO محلية (منتصف النهار لتجنّب انزياح المنطقة الزمنية) ----------
export const parseISO = (iso) => new Date(`${iso}T12:00:00`)
export const toISO = (d) => {
  const x = new Date(d)
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset())
  return x.toISOString().slice(0, 10)
}
export const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d) }
/** أيام من a إلى b (موجبة إن كان b بعد a) */
export const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000)

const isISODate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseISO(s).getTime())

/** حدوث المناسبة السنوية الميلادية في سنة بعينها (29 فبراير يُقرب لـ28 في غير الكبيسة) */
export function gregOccurrenceInYear(date, year) {
  const [, m, d] = date.split('-').map(Number)
  const last = new Date(year, m, 0).getDate()
  return `${year}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
}

/** حدوث المناسبة السنوية الهجرية في سنة هجرية بعينها → ميلادي */
export function hijriOccurrenceInYear(date, hijriYear) {
  const h = toHijri(date)
  return fromHijri(hijriYear, h.m, h.d)
}

/**
 * أقرب حدوث قادم (اليوم أو بعده)؛ لغير السنوية يعيد تاريخها نفسه حتى لو مضى.
 * السنوية لا تُنتج حدوثًا قبل تاريخها الأصلي (أول حدوث هو التاريخ نفسه).
 */
export function nextOccurrence(occ, today) {
  if (!occ || !isISODate(occ.date)) return null
  if (!occ.yearly) return occ.date
  if (occ.date >= today) return occ.date
  if (occ.calendar === 'hijri') {
    const startYear = toHijri(today).y - 1
    for (let y = startYear; y <= startYear + 3; y++) {
      const cand = hijriOccurrenceInYear(occ.date, y)
      if (cand && cand >= today && cand >= occ.date) return cand
    }
    return null
  }
  const startYear = Number(today.slice(0, 4))
  for (let y = startYear; y <= startYear + 2; y++) {
    const cand = gregOccurrenceInYear(occ.date, y)
    if (cand >= today && cand >= occ.date) return cand
  }
  return null
}

/** أيام حتى أقرب حدوث (سالبة لغير السنوية الماضية) */
export function daysUntil(occ, today) {
  const next = nextOccurrence(occ, today)
  return next ? daysBetween(today, next) : null
}

/** صياغة العدّ التنازلي الطبيعية */
export function countdownLabel(days) {
  if (days == null || Number.isNaN(days)) return ''
  if (days === 0) return 'اليوم'
  if (days === 1) return 'غدًا'
  if (days === -1) return 'أمس'
  if (days > 1) return `بعد ${formatCount(days, 'day', { oblique: true })}`
  return `منذ ${formatCount(-days, 'day', { oblique: true })}`
}

/** إثراء مناسبة بأقرب حدوث وعدد الأيام */
export const annotate = (occ, today) => {
  const next = nextOccurrence(occ, today)
  return { ...occ, next, days: next ? daysBetween(today, next) : null }
}

/**
 * تقسيم وترتيب: القادمة (تشمل السنوية دائمًا لأنها تتجدد) بالأقرب أولًا،
 * والأرشيف لغير السنوية الماضية بالأحدث أولًا.
 */
export function splitOccasions(items, today) {
  const all = (items || []).filter((o) => o && isISODate(o.date)).map((o) => annotate(o, today))
  const upcoming = all.filter((o) => o.days != null && o.days >= 0)
    .sort((a, b) => a.days - b.days || String(a.title).localeCompare(String(b.title), 'ar'))
  const past = all.filter((o) => o.days != null && o.days < 0)
    .sort((a, b) => b.days - a.days || String(a.title).localeCompare(String(b.title), 'ar'))
  return { upcoming, past }
}

export const nearestOccasion = (items, today) => splitOccasions(items, today).upcoming[0] || null

/** تاريخ التذكير لأقرب حدوث، أو null إن لم يُضبط */
export function reminderDate(occ, today) {
  if (occ?.remindDays == null) return null
  const next = nextOccurrence(occ, today)
  if (!next) return null
  return addDays(next, -Math.max(0, Math.round(+occ.remindDays) || 0))
}

/**
 * تذكيرات مستحقة اليوم: داخل نافذة التذكير (من يوم التذكير حتى يوم المناسبة)
 * ولم يُرسل تذكير لهذا الحدوث بعد (reminded: { [id]: nextISO }) — حتى لا يفوت
 * التذكير إن لم يُفتح التطبيق في يومه، ولا يتكرر كل يوم.
 */
export function remindersDue(items, today, reminded = {}) {
  return splitOccasions(items, today).upcoming.filter((o) => {
    if (o.remindDays == null) return false
    const lead = Math.max(0, Math.round(+o.remindDays) || 0)
    return o.days <= lead && reminded[o.id] !== o.next
  })
}

/**
 * استيراد اختياري من سجل هدايا «حقوقي» (نسخ لمرة واحدة، دون مساس ببيانات حقوقي):
 * يعيد المناسبات الجديدة فقط، متجاوزًا ما سبق استيراده (sourceId) أو بلا تاريخ/شخص.
 */
export function importFromHuqooq(huqooqItems, existing = []) {
  const seen = new Set((existing || []).filter((o) => o?.source === 'huqooq').map((o) => o.sourceId))
  const out = []
  for (const h of huqooqItems || []) {
    if (!h || !h.id || seen.has(h.id) || !isISODate(h.date) || !String(h.person || '').trim()) continue
    const noteParts = [h.dir === 'received' ? 'هدية وصلتني (من حقوقي)' : 'هدية قدّمتها (من حقوقي)']
    if (+h.amount) noteParts.push(`القيمة ${+h.amount} ر.س`)
    out.push({
      title: `${String(h.occasion || 'مناسبة').trim()} — ${String(h.person).trim()}`,
      date: h.date,
      calendar: 'greg',
      yearly: false,
      category: 'family',
      note: noteParts.join(' · '),
      gift: String(h.what || '').trim(),
      remindDays: null,
      source: 'huqooq',
      sourceId: h.id,
    })
    seen.add(h.id)
  }
  return out
}
