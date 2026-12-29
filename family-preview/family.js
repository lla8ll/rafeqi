// منطق «عائلتي» النقي — ملفات أفراد العائلة وأفكار هداياهم. خصوصية مشددة:
// لا تظهر بيانات العائلة (أسماء/مقاسات/ملاحظات صحية) في أي ملخص عام أو
// ويدجت أو لوحة إدارة؛ الويدجت يعرض عدّادًا مجردًا فقط عند اقتراب مناسبة.
// فرد: { id, name, relation, birthDate?, sizes:{clothes?,shoes?}, notes? }
// هدية: { id, memberId, title, budget?, status:'idea'|'bought'|'given' }

export const NS = 'family'
export const ACCENT = '#be123c'
export const RELATIONS = ['زوجة', 'زوج', 'ابن', 'ابنة', 'أب', 'أم', 'أخ', 'أخت', 'جد', 'جدة', 'أخرى']
export const GIFT_STATUSES = [
  { id: 'idea', label: 'فكرة' }, { id: 'bought', label: 'اشتريتها' }, { id: 'given', label: 'أهديتها' },
]
export const giftStatusLabel = (id) => GIFT_STATUSES.find((s) => s.id === id)?.label || 'فكرة'

const round2 = (n) => Math.round((+n || 0) * 100) / 100
const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))

export function normalizeMember(m = {}) {
  return {
    ...m,
    name: String(m.name || '').trim().slice(0, 80),
    relation: String(m.relation || '').trim().slice(0, 40),
    birthDate: isISODate(m.birthDate) ? m.birthDate : '',
    sizes: {
      clothes: String(m.sizes?.clothes || '').trim().slice(0, 30),
      shoes: String(m.sizes?.shoes || '').trim().slice(0, 30),
    },
    notes: String(m.notes || '').trim().slice(0, 500),
  }
}
export function normalizeGift(g = {}) {
  return {
    ...g, memberId: String(g.memberId || ''),
    title: String(g.title || '').trim().slice(0, 120),
    budget: round2(Math.abs(+g.budget || 0)),
    status: GIFT_STATUSES.some((s) => s.id === g.status) ? g.status : 'idea',
  }
}

export const giftsOf = (gifts, memberId) =>
  (gifts || []).map(normalizeGift).filter((g) => g.memberId === memberId)

// أقرب عيد ميلاد قادم (سنوي ميلادي، 29 فبراير → 28 في غير الكبيسة)
export function nextBirthday(birthDate, today) {
  if (!isISODate(birthDate) || !isISODate(today)) return null
  const [, m, d] = birthDate.split('-').map(Number)
  const year = +today.slice(0, 4)
  const inYear = (y) => {
    const last = new Date(y, m, 0).getDate()
    return `${y}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
  }
  let date = inYear(year)
  if (date < today) date = inYear(year + 1)
  const pa = today.split('-').map(Number); const pb = date.split('-').map(Number)
  const daysLeft = Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000)
  const age = +date.slice(0, 4) - +birthDate.slice(0, 4)
  return { date, daysLeft, turningAge: age > 0 ? age : null }
}

export function upcomingBirthdays(members, today, withinDays = 30) {
  return (members || []).map(normalizeMember)
    .map((m) => ({ member: m, next: nextBirthday(m.birthDate, today) }))
    .filter((x) => x.next && x.next.daysLeft <= withinDays)
    .sort((a, b) => a.next.daysLeft - b.next.daysLeft)
}

export function searchMembers(members, query) {
  const q = String(query || '').trim()
  const list = (members || []).map(normalizeMember)
  if (!q) return list
  return list.filter((m) => m.name.includes(q) || m.relation.includes(q) || m.notes.includes(q))
}

// ملخص الويدجت: عدّادات مجردة فقط — بلا أسماء ولا مقاسات ولا ملاحظات
export function widgetSummary(members, gifts, today) {
  const upcoming = upcomingBirthdays(members, today, 14)
  const readyGifts = (gifts || []).map(normalizeGift).filter((g) => g.status === 'idea').length
  return {
    memberCount: (members || []).length,
    upcomingCount: upcoming.length,
    nearestDays: upcoming[0]?.next.daysLeft ?? null,
    readyGiftIdeas: readyGifts,
  }
}

// مناسبة عيد ميلاد سنوية لمناسباتي — مصدر ثابت لكل فرد لا يتكرر
export function buildBirthdayOccasion(member) {
  const m = normalizeMember(member)
  if (!m.birthDate || !m.id) return null
  return {
    title: `عيد ميلاد ${m.name}`, date: m.birthDate, calendar: 'greg', yearly: true,
    category: 'family', note: 'من قسم «عائلتي».', gift: '', remindDays: 7,
    source: 'family', sourceId: m.id,
  }
}
