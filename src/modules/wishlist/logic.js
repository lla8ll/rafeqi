// منطق «أمنياتي» النقي — مشتريات مؤجلة مدروسة: سعر متوقع وأولوية وسبب وقاعدة
// انتظار اختيارية، وعند الشراء تحويل لمصروف في حساباتي وأرشفة، أو إلغاء بسبب.
// لا جلب أسعار من متاجر خارجية أبدًا؛ الرابط يُحفظ كما كتبه المستخدم فقط.
// أمنية: { id, title, price?, url?, priority, reason?, addedAt, waitDays?,
//          status:'waiting'|'bought'|'cancelled', boughtAt?, cancelReason? }

export const NS = 'wishlist'
export const ACCENT = '#a21caf'
export const PRIORITIES = [
  { id: 'high', label: 'عالية' }, { id: 'mid', label: 'متوسطة' }, { id: 'low', label: 'منخفضة' },
]
export const priorityLabel = (id) => PRIORITIES.find((p) => p.id === id)?.label || 'متوسطة'
const PRIORITY_RANK = { high: 0, mid: 1, low: 2 }

const round2 = (n) => Math.round((+n || 0) * 100) / 100
const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const parseISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return { y, m, d } }
const toISO = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export const daysBetweenISO = (a, b) => {
  if (!isISODate(a) || !isISODate(b)) return null
  const pa = parseISO(a); const pb = parseISO(b)
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000)
}
export function addDaysISO(iso, days) {
  if (!isISODate(iso)) return ''
  const { y, m, d } = parseISO(iso)
  const dt = new Date(Date.UTC(y, m - 1, d + Math.round(days)))
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}
// رابط آمن: http/https فقط، وإلا يُحذف
export const safeUrl = (u) => {
  const s = String(u || '').trim().slice(0, 500)
  return /^https?:\/\/[^\s]+$/i.test(s) ? s : ''
}

export function normalizeWish(w = {}) {
  return {
    ...w,
    title: String(w.title || '').trim().slice(0, 120),
    price: round2(Math.abs(+w.price || 0)),
    url: safeUrl(w.url),
    priority: PRIORITY_RANK[w.priority] != null ? w.priority : 'mid',
    reason: String(w.reason || '').trim().slice(0, 300),
    addedAt: isISODate(w.addedAt) ? w.addedAt : '',
    waitDays: +w.waitDays > 0 ? Math.max(1, Math.min(3650, Math.round(+w.waitDays))) : null,
    status: ['bought', 'cancelled'].includes(w.status) ? w.status : 'waiting',
    boughtAt: isISODate(w.boughtAt) ? w.boughtAt : '',
    cancelReason: String(w.cancelReason || '').trim().slice(0, 300),
  }
}

// نضج الأمنية: بلا قاعدة انتظار ناضجة فورًا؛ معها تنضج بعد انقضاء المدة
export function maturity(wish, today) {
  const w = normalizeWish(wish)
  if (!w.waitDays || !w.addedAt) return { mature: true, waitUntil: '', daysLeft: 0 }
  const waitUntil = addDaysISO(w.addedAt, w.waitDays)
  const daysLeft = daysBetweenISO(today, waitUntil)
  return { mature: daysLeft <= 0, waitUntil, daysLeft: Math.max(0, daysLeft) }
}

export function summary(wishes, today) {
  const list = (wishes || []).map(normalizeWish)
  const waiting = list.filter((w) => w.status === 'waiting')
  const mature = waiting.filter((w) => maturity(w, today).mature)
  return {
    waitingCount: waiting.length,
    waitingTotal: round2(waiting.reduce((s, w) => s + w.price, 0)),
    matureCount: mature.length,
    matureTotal: round2(mature.reduce((s, w) => s + w.price, 0)),
    boughtCount: list.filter((w) => w.status === 'bought').length,
    cancelledCount: list.filter((w) => w.status === 'cancelled').length,
  }
}

export function sortWishes(wishes, today) {
  const rank = { waiting: 0, bought: 1, cancelled: 2 }
  return (wishes || []).map(normalizeWish).sort((a, b) =>
    rank[a.status] - rank[b.status]
    || (maturity(b, today).mature - maturity(a, today).mature)
    || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    || (a.addedAt || '').localeCompare(b.addedAt || ''))
}

export const wishTxId = (id) => `wish-${id}`
export function buildWishTx(wish, boughtDate, actualPrice) {
  const w = normalizeWish(wish)
  return {
    id: wishTxId(w.id), type: 'expense',
    amount: round2(Math.abs(+actualPrice || 0)) || w.price,
    categoryId: 'other', date: isISODate(boughtDate) ? boughtDate : w.boughtAt,
    note: `شراء أمنية: ${w.title}`, wishId: w.id,
  }
}
