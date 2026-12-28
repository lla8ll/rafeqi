import { createStore, get, update } from 'idb-keyval'
import { decodeNotes } from './notebook.ts'
import { parseBackup, MAX_BACKUP_BYTES } from './backup.mjs'
import { computeTotals } from './logic.mjs'
import { remaining } from '../debts/logic.js'

export function decode(kind, raw) {
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES) throw Error('size')
  if (kind === 'salary') return parseBackup(raw)
  if (kind !== 'notes') throw Error('source')
  return decodeNotes(raw.replace(/^\uFEFF/, '')).filter(n => n.deletedAt === null)
}

// Keep imported source files out of cloud sync. An atomic pointer selects an immutable
// revision. Identical imports are no-ops and a stale tab cannot overwrite another import.
let store
function db() { return store ||= createStore('rafeqi-local-imports-v1', 'sources') }
export async function readSource(key) {
  return await get(key, db()) || { revisions: [], active: -1, serial: 0 }
}
export async function commitSource(key, serial, change, merged) {
  await update(key, (old = { revisions: [], active: -1, serial: 0 }) => {
    if (old.serial !== serial) throw Error('conflict')
    const revisions = [...old.revisions]
    let active = change
    for (const raw of [change, merged]) {
      if (typeof raw !== 'string') continue
      decode(key.split(':')[0], raw)
      active = revisions.findIndex(r => r.raw === raw)
      if (active < 0) active = revisions.push({ raw, at: Date.now() }) - 1
    }
    if (!Number.isInteger(active) || active < -1 || active >= revisions.length) throw Error('revision')
    if (change === -1) return { serial: serial + 1, active: -1, revisions: [] }
    return { serial: serial + 1, active, revisions }
  }, db())
  return readSource(key)
}

export function notebook(local, imported) {
  const byText = new Map()
  // Group exact text only. Never coalesce audio attachments or distinct originals.
  const rows = []
  function add(text, source, audio = false, id) {
    const existing = !audio && byText.get(text)
    if (existing) { existing.sources.push(source); if (id) existing.ids.push(id); return }
    const row = { text, sources: [source], ids: id ? [id] : [] }
    rows.push(row)
    if (!audio) byText.set(text, row)
  }
  for (const n of imported) add(n.content, n.isPinned ? 'Notes ★' : 'Notes', false, n.id)
  for (const n of local) add([n.title, n.text].filter(Boolean).join('\n'), n.audioId ? 'أجندتي · صوت' : 'أجندتي', !!n.audioId)
  return rows
}

export function ledger(local, salary) {
  const rows = []
  function add(source, label, value, unit, date = '', payment) {
    rows.push({ text: [label, value + ' ' + unit, date].filter(Boolean).join(' · '), sources: [source], payment })
  }
  for (const t of local.transactions) add(t.type === 'income' ? 'دخل' : 'مصروف', t.note, t.amount, local.currency, t.date)
  for (const d of local.debts) add(d.direction === 'owedByMe' ? 'متبقٍ عليّ' : 'متبقٍ لي', d.person, remaining(d, local.payments).left, local.currency, d.dueDate)
  if (salary) {
    const unit = salary.settings.currency
    const totals = computeTotals(salary)
    add('Salary', 'الراتب', totals.salary, unit, salary.settings.salaryDate)
    add('Salary', 'المتبقي من الراتب', totals.remaining, unit)
    if (totals.dailyShare !== null) add('Salary', 'نصيب اليوم', totals.dailyShare, unit)
    for (const c of salary.commitments) add(c.paid ? 'التزام مدفوع' : 'التزام', c.name, c.amount, unit, '', ['commitments', c.id, c.paid])
    for (const d of salary.debts) {
      add('رصيد دين · Salary', d.name, d.remaining, unit)
      add(d.paid ? 'قسط مدفوع' : 'قسط', d.name, d.monthly, unit, '', ['debts', d.id, d.paid])
    }
    for (const e of salary.expenses) add('مصروف · Salary', e.name, e.amount, unit, e.date)
  }
  return rows
}

// Preserve unrecognised metadata and previous versions. Only the selected field changes.
export function revise(raw, field, id, content) {
  const data = JSON.parse(raw.replace(/^\uFEFF/, ''))
  const now = new Date().toISOString()
  if (field === 'notes') {
    const n = data.notes.find(x => x.id === id && !x.deletedAt)
    if (!n || !content.trim()) throw Error('note')
    n.content = content
    n.updatedAt = now
  } else {
    if (!['commitments', 'debts'].includes(field)) throw Error('field')
    const entry = data.state[field].find(x => x.id === id)
    entry.paid = !entry.paid
    data.exportedAt = now
  }
  return JSON.stringify(data)
}

// Same ID means the same note only within Notes. Never infer identity from a title.
export function mergeNotes(current, incoming) {
  decode('notes', current)
  decode('notes', incoming)
  const parse = text => JSON.parse(text.replace(/^\uFEFF/, ''))
  const base = parse(current)
  const byId = new Map(base.notes.map(n => [n.id, n]))
  for (const n of parse(incoming).notes) {
    const old = byId.get(n.id)
    const stamp = x => Math.max(Date.parse(x.updatedAt), x.deletedAt ? Date.parse(x.deletedAt) : 0)
    if (!old || stamp(n) > stamp(old)) byId.set(n.id, n)
  }
  return JSON.stringify({ ...base, version: 2, notes: [...byId.values()] })
}
