// منطق «قراءاتي» النقي — بلا React وبلا تخزين وبلا شبكة، قابل للاختبار مباشرة.
// الكتاب: { id, title, author, coverId|null, totalPages|null, currentPage,
//           status:'reading'|'finished'|'want'|'paused',
//           startedAt:'YYYY-MM-DD'|'', finishedAt:'YYYY-MM-DD'|'',
//           rating:0..5, review, createdAt, updatedAt }
// الاقتباس: { id, bookId, text, page|null, createdAt, updatedAt }
// الهدف السنوي: { year, target } | null
// الغلاف صورة محلية في IndexedDB (coverId) — لا رفع لخادم، ويدخل النسخة
// الاحتياطية مضغوطًا عبر طبقة التخزين العامة مثل صور بقية الأقسام.

export const STATUSES = [
  { id: 'reading', label: 'أقرأه' },
  { id: 'finished', label: 'أنهيته' },
  { id: 'want', label: 'أريد قراءته' },
  { id: 'paused', label: 'توقفت' },
]
export const statusOf = (id) => STATUSES.find((s) => s.id === id) || STATUSES[2]

const cleanText = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const cleanMultiline = (v, max) => String(v ?? '').trim().slice(0, max)

/** عدد صحيح غير سالب من مدخل حر، أو null إن لم يكن رقمًا صالحًا */
export function toPageCount(v) {
  if (v === '' || v == null) return null
  const n = Math.floor(Number(v))
  return Number.isFinite(n) && n > 0 ? Math.min(n, 100000) : null
}

const validDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '')

/** يقصّ الصفحة الحالية إلى [0, totalPages] إن عُرف المجموع، وإلا لا تقل عن صفر */
export function clampPage(page, totalPages) {
  const n = Math.floor(Number(page))
  const cur = Number.isFinite(n) && n > 0 ? n : 0
  const total = toPageCount(totalPages)
  return total ? Math.min(cur, total) : cur
}

/**
 * ينظّف كتابًا خامًا (من نموذج) ويطبّق قواعد الحالة:
 * - «أنهيته»: الصفحة الحالية = المجموع (100٪) وتاريخ الإنهاء يُضبط إن غاب.
 * - غير المنتهي: لا تاريخ إنهاء (حتى يُضبط جديدًا عند إنهاء لاحق).
 * - «أقرأه» بلا تاريخ بدء: يُضبط تاريخ اليوم إن مُرّر.
 * يعيد null إن غاب العنوان.
 */
export function normalizeBook(raw, today = '') {
  if (!raw || typeof raw !== 'object') return null
  const title = cleanText(raw.title, 300)
  if (!title) return null
  const status = STATUSES.some((s) => s.id === raw.status) ? raw.status : 'want'
  const totalPages = toPageCount(raw.totalPages)
  let currentPage = clampPage(raw.currentPage, totalPages)
  let startedAt = validDate(raw.startedAt)
  let finishedAt = validDate(raw.finishedAt)
  if (status === 'finished') {
    if (totalPages) currentPage = totalPages
    if (!finishedAt) finishedAt = validDate(today)
    if (!startedAt) startedAt = finishedAt
  } else {
    finishedAt = ''
    if (status === 'reading' && !startedAt) startedAt = validDate(today)
    if (status === 'want') currentPage = clampPage(raw.currentPage, totalPages)
  }
  const ratingRaw = Math.floor(Number(raw.rating))
  return {
    title,
    author: cleanText(raw.author, 200),
    coverId: raw.coverId || null,
    totalPages,
    currentPage,
    status,
    startedAt,
    finishedAt,
    rating: Number.isFinite(ratingRaw) ? Math.min(5, Math.max(0, ratingRaw)) : 0,
    review: cleanMultiline(raw.review, 2000),
  }
}

/**
 * تقدم القراءة: { current, total, percent, remaining }
 * percent عدد صحيح 0..100، أو null إن لم يُعرف مجموع الصفحات (لا نسبة مخترعة).
 * المنتهي دائمًا 100٪ حتى لو غاب المجموع.
 */
export function progressOf(book) {
  const total = toPageCount(book?.totalPages)
  const current = clampPage(book?.currentPage, total)
  if (book?.status === 'finished') {
    return { current: total || current, total, percent: 100, remaining: total ? 0 : null }
  }
  if (!total) return { current, total: null, percent: null, remaining: null }
  return {
    current,
    total,
    percent: Math.round((current / total) * 100),
    remaining: Math.max(0, total - current),
  }
}

/** يحدّث الصفحة الحالية مع القصّ؛ لا يغيّر الحالة وحده (الإنهاء فعل صريح) */
export function applyProgress(book, page) {
  return { ...book, currentPage: clampPage(page, book?.totalPages) }
}

/** إنهاء صريح: حالة «أنهيته» + 100٪ + تاريخ إنهاء (اليوم إن لم يوجد) */
export function finishBook(book, today) {
  return { ...book, ...normalizeBook({ ...book, status: 'finished' }, today) }
}

/** انتقال حالة صريح مع تواريخه (بدء/استئناف/إيقاف/إعادة للرغبة) */
export function applyStatus(book, status, today) {
  return { ...book, ...normalizeBook({ ...book, status }, today) }
}

// ---------- بحث وتصفية وترتيب ----------

const normSearch = (s) => String(s || '')
  .toLowerCase()
  .replace(/[ً-ٰٟ]/g, '') // تشكيل
  .replace(/ـ/g, '') // تطويل
  .replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')

const STATUS_ORDER = { reading: 0, want: 1, paused: 2, finished: 3 }

/** ترتيب العرض: الجاري أولًا ثم الرغبة والمتوقف والمنتهي، والأحدث تحديثًا أولًا داخل كل حالة */
export function sortBooks(books) {
  return [...(books || [])].sort((a, b) => {
    const d = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)
    if (d) return d
    return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
  })
}

export function filterBooks(books, { query = '', status = 'all' } = {}) {
  const q = normSearch(query.trim())
  return sortBooks((books || []).filter((b) => {
    if (!b || !b.title) return false
    if (status !== 'all' && b.status !== status) return false
    if (!q) return true
    const hay = normSearch([b.title, b.author, b.review].join(' '))
    return q.split(/\s+/).every((w) => hay.includes(w))
  }))
}

export function summarizeBooks(books) {
  const list = (books || []).filter((b) => b && b.title)
  return {
    total: list.length,
    reading: list.filter((b) => b.status === 'reading').length,
    finished: list.filter((b) => b.status === 'finished').length,
    want: list.filter((b) => b.status === 'want').length,
    paused: list.filter((b) => b.status === 'paused').length,
  }
}

/** الكتاب الحالي للويدجت: أحدث كتاب «أقرأه» تحديثًا، أو null */
export function currentBook(books) {
  return sortBooks((books || []).filter((b) => b?.status === 'reading'))[0] || null
}

// ---------- اقتباسات ----------

export function normalizeQuote(raw) {
  if (!raw || typeof raw !== 'object') return null
  const text = cleanMultiline(raw.text, 4000)
  if (!text || !raw.bookId) return null
  return { bookId: raw.bookId, text, page: toPageCount(raw.page) }
}

/** بحث في الاقتباسات بالنص وعنوان الكتاب ومؤلفه ورقم الصفحة */
export function filterQuotes(quotes, books, query = '') {
  const byId = new Map((books || []).map((b) => [b.id, b]))
  const q = normSearch(query.trim())
  return (quotes || [])
    .filter((qt) => qt && qt.text && byId.has(qt.bookId))
    .filter((qt) => {
      if (!q) return true
      const b = byId.get(qt.bookId)
      const hay = normSearch([qt.text, b?.title, b?.author, qt.page ? String(qt.page) : ''].join(' '))
      return q.split(/\s+/).every((w) => hay.includes(w))
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}

/** نص النسخ بضغطة: الاقتباس ومصدره ورقم صفحته */
export function quoteCopyText(quote, book) {
  const parts = [`«${String(quote?.text || '').trim()}»`]
  const source = [book?.title, book?.author].filter(Boolean).join(' — ')
  if (source) parts.push(source)
  if (quote?.page) parts.push(`ص ${quote.page}`)
  return parts.join('\n')
}

// ---------- الهدف السنوي والملخص ----------

export function normalizeGoal(raw) {
  const year = Math.floor(Number(raw?.year))
  const target = Math.floor(Number(raw?.target))
  if (!Number.isFinite(year) || year < 2000 || year > 2100) return null
  if (!Number.isFinite(target) || target <= 0) return null
  return { year, target: Math.min(target, 10000) }
}

/**
 * ملخص سنة: كم كتابًا أُنهي فيها (بتاريخ الإنهاء) وصفحاتها تقريبيًا
 * (مجموع صفحات المنتهية، أو الصفحة الحالية عند غياب المجموع).
 */
export function yearSummary(books, year) {
  const finished = (books || []).filter(
    (b) => b?.status === 'finished' && validDate(b.finishedAt).startsWith(`${year}-`),
  )
  const pages = finished.reduce(
    (sum, b) => sum + (toPageCount(b.totalPages) || clampPage(b.currentPage, null)),
    0,
  )
  const rated = finished.filter((b) => b.rating > 0)
  return {
    year,
    finishedCount: finished.length,
    pagesRead: pages,
    avgRating: rated.length
      ? Math.round((rated.reduce((s, b) => s + b.rating, 0) / rated.length) * 10) / 10
      : null,
  }
}

/** تقدم الهدف السنوي: { year, target, done, percent, remaining } أو null بلا هدف لتلك السنة */
export function goalProgress(books, goal, year) {
  const g = normalizeGoal(goal)
  if (!g || g.year !== year) return null
  const done = yearSummary(books, year).finishedCount
  return {
    year,
    target: g.target,
    done,
    percent: Math.min(100, Math.round((done / g.target) * 100)),
    remaining: Math.max(0, g.target - done),
  }
}
