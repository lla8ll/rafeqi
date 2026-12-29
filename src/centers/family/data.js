import { nextBirthday } from '../../modules/family/logic.js'
export const id = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('')
export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export const date = (s) => new Date(s + 'T12:00:00')
export function shift(s, n) {
  let a = date(s)
  a.setDate(a.getDate() + n)
  return day(a)
}
export const fmt = (s, opts = { day: 'numeric', month: 'long' }) =>
  s && isFinite(date(s)) ? date(s).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', opts) : 'دون تاريخ'
export const money = (x) => Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ر.س'
export function agenda(rows, t) {
  return rows
    .flatMap((r) => {
      if (r.k === 'people') {
        const b = nextBirthday(r.birthDate, t)
        return b ? [{ ...r, date: b.date, title: 'ميلاد ' + r.title }] : []
      }
      if (
        !r.date ||
        !['calendar', 'school', 'tasks', 'health', 'docs', 'money'].includes(r.k) ||
        r.done ||
        (r.k === 'money' && r.type !== 'التزام')
      )
        return []
      return [{ ...r, title: r.k === 'docs' ? 'انتهاء ' + r.title : r.title }]
    })
    .sort((a, b) => (a.date + (a.time || '23:59')).localeCompare(b.date + (b.time || '23:59')))
}
export const kinds = [
  'people',
  'tasks',
  'calendar',
  'shop',
  'money',
  'health',
  'school',
  'docs',
  'memories',
  'emergency',
  'gifts',
]
export function unpack(payload) {
  const read = (k) => JSON.parse(payload.data['rafeqi:family:' + k] || '[]')
  const out = payload.data['rafeqi:family:previewV1']
    ? read('previewV1')
    : [
        ...read('activities'),
        ...read('members').map((r) => ({
          ...r,
          k: 'people',
          title: r.name,
          note: r.notes || '',
          clothes: r.sizes?.clothes || '',
          shoes: r.sizes?.shoes || '',
        })),
        ...read('gifts').map((r) => ({ ...r, k: 'gifts', member: r.memberId })),
      ]
  if (
    !Array.isArray(out) ||
    out.some(
      (r) =>
        !r ||
        !kinds.includes(r.k) ||
        !r.id ||
        !r.title ||
        typeof r.title !== 'string' ||
        typeof r.id !== 'string' ||
        Object.entries(r).some(
          ([k, v]) =>
            v != null &&
            !['sizes', 'parents'].includes(k) &&
            !['string', 'number', 'boolean'].includes(typeof v),
        ) ||
        (r.parents && (!Array.isArray(r.parents) || r.parents.some((x) => typeof x !== 'string'))) ||
        (r.birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(r.birthDate)) ||
        (r.photo && !/^data:image\/(jpeg|png|webp);base64,/.test(r.photo)),
    )
  )
    throw Error('تعذرت قراءة بنية النسخة')
  if (new Set(out.map((r) => r.id)).size !== out.length) throw Error('تعارض معرّفات داخل الملف')
  return out
}
export function merge(old, incoming) {
  let same = 0,
    conflicts = 0
  const by = new Map(old.map((r) => [r.id, r]))
  const blocked = new Set(
    incoming
      .filter((r) => r.k === 'people' && by.has(r.id) && by.get(r.id).title !== r.title)
      .map((r) => r.id),
  )
  const fresh = incoming.filter((r) => {
    if (blocked.has(r.member) || r.parents?.some((p) => blocked.has(p))) {
      conflicts++
      return false
    }
    const prev = by.get(r.id)
    if (!prev) return true
    if (JSON.stringify(prev) === JSON.stringify(r)) same++
    else conflicts++
    return false
  })
  return { fresh, same, conflicts }
}
export function validParents(rows, r) {
  const visited = new Set(),
    q = [...(r.parents || [])]
  while (q.length) {
    const p = q.pop()
    if (p === r.id) return false
    if (visited.has(p)) continue
    visited.add(p)
    q.push(...(rows.find((x) => x.id === p)?.parents || []))
  }
  return true
}
