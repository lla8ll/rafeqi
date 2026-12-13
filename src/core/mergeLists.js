// دمج قوائم على مستوى العنصر: تعديلان متزامنان على عنصرين مختلفين يبقيان معًا،
// وعلى العنصر نفسه يفوز الأحدث (updatedAt) ويُسجَّل الخاسر في سجل التعارضات.
export const itemTime = (x) => Date.parse(x?.updatedAt || x?.createdAt || '') || 0

export function mergeLists(local, remote, { tombstones = [], onConflict } = {}) {
  const dead = new Map((Array.isArray(tombstones) ? tombstones : []).filter((t) => t?.id).map((t) => [t.id, t.at || 0]))
  const alive = (x) => !(x && typeof x === 'object' && x.id != null && dead.has(x.id) && dead.get(x.id) >= itemTime(x))
  const byId = new Map()
  const extras = []
  for (const x of Array.isArray(remote) ? remote : []) {
    if (x && typeof x === 'object' && x.id != null) { if (alive(x)) byId.set(x.id, x) }
    else if (!extras.includes(x)) extras.push(x)
  }
  const localOnly = []
  for (const x of Array.isArray(local) ? local : []) {
    if (!alive(x)) continue
    if (!(x && typeof x === 'object' && x.id != null)) {
      if (!extras.includes(x)) extras.push(x)
      continue
    }
    const r = byId.get(x.id)
    if (!r) { localOnly.push(x); continue }
    if (JSON.stringify(r) === JSON.stringify(x)) continue
    const winner = itemTime(x) > itemTime(r) ? x : r
    const loser = winner === x ? r : x
    onConflict?.({ id: x.id, winner, loser })
    byId.set(x.id, winner)
  }
  return [...localOnly, ...byId.values(), ...extras]
}

// شواهد حذف عناصر القوائم: { [fullKey]: [{id, at}] }
export function recordDeletedItems(map, fullKey, oldList, newList, now = Date.now()) {
  const out = { ...(map && typeof map === 'object' ? map : {}) }
  const newIds = new Set((Array.isArray(newList) ? newList : []).filter((x) => x?.id != null).map((x) => x.id))
  const removed = (Array.isArray(oldList) ? oldList : []).filter((x) => x?.id != null && !newIds.has(x.id))
  if (!removed.length) return out
  const prev = Array.isArray(out[fullKey]) ? out[fullKey] : []
  const kept = prev.filter((t) => !removed.some((x) => x.id === t.id) && now - (t.at || 0) < 180 * 24 * 60 * 60 * 1000)
  out[fullKey] = [...kept, ...removed.map((x) => ({ id: x.id, at: now }))]
  return out
}
