// منطق «مشاهداتي» النقي — أفلام ومسلسلات بإضافة يدوية كاملة: لا قواعد بيانات
// خارجية ولا ملصقات محمية ولا اتصال بأي خدمة أفلام؛ صورة محلية اختيارية.
// عمل: { id, title, kind:'film'|'series', status:'want'|'watching'|'done'|'stopped',
//        rating? 0..5, review?, season?, episode?, tags:[], list?,
//        photoId?, addedAt, finishedAt? }

export const NS = 'watch'
export const ACCENT = '#6d28d9'
export const KINDS = [
  { id: 'film', label: 'فيلم' }, { id: 'series', label: 'مسلسل' },
]
export const STATUSES = [
  { id: 'want', label: 'أريد مشاهدته' }, { id: 'watching', label: 'أشاهد' },
  { id: 'done', label: 'أنهيت' }, { id: 'stopped', label: 'توقفت' },
]
export const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label || 'أريد مشاهدته'
export const kindLabel = (id) => KINDS.find((k) => k.id === id)?.label || 'فيلم'

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))

export function normalizeItem(it = {}) {
  const kind = it.kind === 'series' ? 'series' : 'film'
  return {
    ...it,
    title: String(it.title || '').trim().slice(0, 150),
    kind,
    status: STATUSES.some((s) => s.id === it.status) ? it.status : 'want',
    rating: Math.max(0, Math.min(5, Math.round(+it.rating || 0))),
    review: String(it.review || '').trim().slice(0, 1000),
    season: kind === 'series' ? Math.max(1, Math.round(+it.season) || 1) : null,
    episode: kind === 'series' ? Math.max(0, Math.round(+it.episode) || 0) : null,
    tags: Array.isArray(it.tags)
      ? [...new Set(it.tags.map((t) => String(t).trim().slice(0, 30)).filter(Boolean))].slice(0, 10) : [],
    list: String(it.list || '').trim().slice(0, 50),
    photoId: it.photoId || null,
    addedAt: isISODate(it.addedAt) ? it.addedAt : '',
    finishedAt: isISODate(it.finishedAt) ? it.finishedAt : '',
  }
}

// الحلقة التالية: تزيد الحلقة ولا تضيع؛ بدء موسم جديد يصفّر الحلقة
export function nextEpisode(item) {
  const it = normalizeItem(item)
  if (it.kind !== 'series') return it
  return { ...it, episode: it.episode + 1, status: it.status === 'want' ? 'watching' : it.status }
}
export function nextSeason(item) {
  const it = normalizeItem(item)
  if (it.kind !== 'series') return it
  return { ...it, season: it.season + 1, episode: 0, status: 'watching' }
}

export function searchItems(items, { query = '', status = 'all', kind = 'all', list = 'all', tag = '' } = {}) {
  const q = String(query).trim()
  const rank = { watching: 0, want: 1, done: 2, stopped: 3 }
  return (items || []).map(normalizeItem)
    .filter((i) => status === 'all' || i.status === status)
    .filter((i) => kind === 'all' || i.kind === kind)
    .filter((i) => list === 'all' || i.list === list)
    .filter((i) => !tag || i.tags.includes(tag))
    .filter((i) => !q || i.title.includes(q) || i.review.includes(q) || i.tags.some((t) => t.includes(q)))
    .sort((a, b) => rank[a.status] - rank[b.status]
      || (b.addedAt || '').localeCompare(a.addedAt || ''))
}

export const allLists = (items) =>
  [...new Set((items || []).map((i) => normalizeItem(i).list).filter(Boolean))].sort()
export const allTags = (items) =>
  [...new Set((items || []).flatMap((i) => normalizeItem(i).tags))].sort()

export function summary(items, today) {
  const list = (items || []).map(normalizeItem)
  const year = String(today || '').slice(0, 4)
  const finishedThisYear = list.filter((i) => i.status === 'done' && i.finishedAt.startsWith(year))
  const rated = list.filter((i) => i.rating > 0)
  return {
    total: list.length,
    want: list.filter((i) => i.status === 'want').length,
    watching: list.filter((i) => i.status === 'watching').length,
    done: list.filter((i) => i.status === 'done').length,
    finishedThisYear: finishedThisYear.length,
    avgRating: rated.length
      ? Math.round((rated.reduce((s, i) => s + i.rating, 0) / rated.length) * 10) / 10 : 0,
    currentlyWatching: list.filter((i) => i.status === 'watching'),
  }
}
