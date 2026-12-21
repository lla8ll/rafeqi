// شواهد حذف الملفات: قائمة {id, at} تُحفظ في rafeqi:core:deletedFiles فتتزامن
// عبر جدول records نفسه، وتمنع عودة صورة/صوت محذوف من جهاز آخر.
export const TOMBSTONE_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000

export function addTombstone(list, id, now = Date.now()) {
  const items = Array.isArray(list) ? list.filter((x) => x?.id && x.id !== id) : []
  return [...items, { id, at: now }]
}

export function pruneTombstones(list, now = Date.now()) {
  if (!Array.isArray(list)) return []
  return list.filter((x) => x?.id && now - (x.at || 0) < TOMBSTONE_MAX_AGE_MS)
}

export const tombstoneIds = (list) => new Set(pruneTombstones(list).map((x) => x.id))
