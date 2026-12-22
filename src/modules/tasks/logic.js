// منطق «مهامي» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// مهمة: { id, title, projectId, priority: 'high'|'normal'|'low',
//          due: 'YYYY-MM-DD'|'', status: 'todo'|'doing'|'done',
//          subtasks: [{ id, title, done }], note, archived,
//          completedAt?, goalId? (محجوز لربط «أهدافي» لاحقًا), sourceAgendaId? }
// مشروع/قائمة: { id, name }
// ملاحظة: «أجندتي» فيها مهام سريعة (عنوان واستحقاق وأولوية وإنجاز)؛
// «مهامي» للمشاريع والكانبان والخطوات الفرعية والتأجيل والأرشيف.
// الاستيراد من أجندتي نسخ اختياري بمعرّف حتمي — لا يمسّ بيانات أجندتي.

export const NS = 'tasks'
export const ACCENT = '#be185d'

export const PRIORITIES = [
  { id: 'high', label: 'عالية' },
  { id: 'normal', label: 'عادية' },
  { id: 'low', label: 'منخفضة' },
]
export const priorityLabel = (id) => PRIORITIES.find((p) => p.id === id)?.label || 'عادية'
const PRI_RANK = { high: 0, normal: 1, low: 2 }

export const STATUSES = [
  { id: 'todo', label: 'للتنفيذ' },
  { id: 'doing', label: 'جارية' },
  { id: 'done', label: 'منجزة' },
]
export const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label || 'للتنفيذ'

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const parseISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return { y, m, d } }
const toISO = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/** إضافة أيام لتاريخ ISO (حساب UTC حتى لا ينزاح بالمنطقة الزمنية) */
export function addDays(iso, n) {
  if (!isISODate(iso)) return ''
  const { y, m, d } = parseISO(iso)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}
export const daysUntilDue = (task, today) => {
  if (!isISODate(task?.due) || !isISODate(today)) return null
  const a = parseISO(today); const b = parseISO(task.due)
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000)
}

export function normalizeSubtasks(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  list.forEach((s, i) => {
    const title = String(s?.title || '').trim()
    if (!title) return
    let id = String(s?.id || `sub-${i}`)
    while (seen.has(id)) id = `${id}-x`
    seen.add(id)
    out.push({ id, title: title.slice(0, 200), done: !!s?.done })
  })
  return out
}

export function normalizeTask(t = {}) {
  const status = STATUSES.some((s) => s.id === t.status) ? t.status : 'todo'
  return {
    ...t,
    title: String(t.title || '').trim().slice(0, 300),
    projectId: t.projectId || null,
    priority: PRIORITIES.some((p) => p.id === t.priority) ? t.priority : 'normal',
    due: isISODate(t.due) ? t.due : '',
    status,
    subtasks: normalizeSubtasks(t.subtasks),
    note: String(t.note || '').trim().slice(0, 2000),
    archived: !!t.archived,
    completedAt: status === 'done' ? (t.completedAt || null) : null,
    goalId: t.goalId || null, // محجوز لربط «أهدافي» حين يُبنى قسمه
  }
}

export const normalizeProject = (p = {}) => ({
  ...p,
  name: String(p.name || '').trim().slice(0, 80),
})

/** فرز: المفتوحة قبل المنجزة، ثم الاستحقاق الأقرب (بلا تاريخ أخيرًا)،
 *  ثم الأولوية الأعلى، ثم الأقدم إنشاءً. المنجزة: الأحدث إنجازًا أولًا. */
export function compareTasks(a, b) {
  const x = normalizeTask(a); const y = normalizeTask(b)
  const doneRank = (t) => (t.status === 'done' ? 1 : 0)
  if (doneRank(x) !== doneRank(y)) return doneRank(x) - doneRank(y)
  if (x.status === 'done' && y.status === 'done') {
    return String(y.completedAt || '').localeCompare(String(x.completedAt || ''))
      || String(y.createdAt || '').localeCompare(String(x.createdAt || ''))
  }
  const dueRank = (t) => (t.due ? 0 : 1)
  return dueRank(x) - dueRank(y)
    || (x.due || '').localeCompare(y.due || '')
    || PRI_RANK[x.priority] - PRI_RANK[y.priority]
    || String(x.createdAt || '').localeCompare(String(y.createdAt || ''))
}
export const sortTasks = (tasks) => [...(tasks || [])].map(normalizeTask).sort(compareTasks)

/** تصنيف العرض الزمني: اليوم يشمل المتأخرة، والقادم بعد اليوم */
export function bucketOf(task, today) {
  const t = normalizeTask(task)
  if (t.archived) return 'archived'
  if (t.status === 'done') return 'done'
  if (!t.due) return 'nodate'
  return t.due <= today ? 'today' : 'upcoming'
}

const normSearch = (s) => String(s || '')
  .toLowerCase()
  .replace(/[ً-ٰٟ]/g, '') // تشكيل
  .replace(/ـ/g, '') // تطويل
  .trim()

export function matchesQuery(task, query, projectName = '') {
  const q = normSearch(query)
  if (!q) return true
  const t = normalizeTask(task)
  const hay = normSearch([t.title, t.note, projectName, ...t.subtasks.map((s) => s.title)].join(' '))
  return q.split(/\s+/).every((w) => hay.includes(w))
}

function filterTasks(tasks, { query = '', projectId = 'all', projects = [] } = {}) {
  const nameOf = (id) => projects.find((p) => p.id === id)?.name || ''
  return (tasks || []).map(normalizeTask).filter((t) =>
    (projectId === 'all' || (projectId === 'none' ? !t.projectId : t.projectId === projectId))
    && matchesQuery(t, query, nameOf(t.projectId)))
}

/** مهام عرض زمني: 'today' | 'upcoming' | 'nodate' | 'archive' */
export function viewTasks(tasks, view, today, opts = {}) {
  const list = filterTasks(tasks, opts)
  if (view === 'archive') return sortTasks(list.filter((t) => t.archived))
  return sortTasks(list.filter((t) => bucketOf(t, today) === view))
}

/** أعمدة الكانبان (دون المؤرشفة)، كل عمود مرتّب بفرز المهام نفسه */
export function kanbanColumns(tasks, opts = {}) {
  const list = filterTasks(tasks, opts).filter((t) => !t.archived)
  return Object.fromEntries(STATUSES.map((s) => [s.id, sortTasks(list.filter((t) => t.status === s.id))]))
}

/** نقل بين أعمدة الكانبان: الإنجاز يختم الوقت، والعودة للتنفيذ تمسحه وتفك الأرشفة */
export function moveTask(task, status, nowISO = new Date().toISOString()) {
  const t = normalizeTask(task)
  const next = STATUSES.some((s) => s.id === status) ? status : t.status
  return {
    ...t,
    status: next,
    archived: next === 'done' ? t.archived : false,
    completedAt: next === 'done' ? (t.completedAt || nowISO) : null,
  }
}

/** تأجيل بضغطة: 'tomorrow' = غدًا، 'nextWeek' = بعد أسبوع من اليوم */
export function snoozeTask(task, kind, today) {
  const t = normalizeTask(task)
  if (t.status === 'done' || t.archived) return t
  const due = kind === 'nextWeek' ? addDays(today, 7) : addDays(today, 1)
  return { ...t, due }
}

/** أرشفة منجزة فقط؛ والاستعادة تعيدها «للتنفيذ» بلا تاريخ إنجاز */
export const archiveTask = (task) => {
  const t = normalizeTask(task)
  return t.status === 'done' ? { ...t, archived: true } : t
}
export const restoreTask = (task) => ({ ...normalizeTask(task), archived: false, status: 'todo', completedAt: null })

export const subtaskProgress = (task) => {
  const subs = normalizeSubtasks(task?.subtasks)
  return { done: subs.filter((s) => s.done).length, total: subs.length }
}
export const toggleSubtask = (task, subId) => {
  const t = normalizeTask(task)
  return { ...t, subtasks: t.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)) }
}

/** مهمة من الإضافة السريعة: عنوان فقط يكفي، والباقي اختياري */
export function buildQuickTask(title, { today, due = 'today', priority = 'normal', projectId = null } = {}) {
  const clean = String(title || '').trim()
  if (!clean) return null
  const dueISO = due === 'today' ? today : due === 'tomorrow' ? addDays(today, 1)
    : due === 'nextWeek' ? addDays(today, 7) : isISODate(due) ? due : ''
  return normalizeTask({ title: clean, due: dueISO, priority, projectId, status: 'todo', subtasks: [], note: '' })
}

export function summary(tasks, today) {
  const list = (tasks || []).map(normalizeTask)
  const open = list.filter((t) => !t.archived && t.status !== 'done')
  return {
    today: open.filter((t) => t.due && t.due <= today).length,
    overdue: open.filter((t) => t.due && t.due < today).length,
    upcoming: open.filter((t) => t.due && t.due > today).length,
    nodate: open.filter((t) => !t.due).length,
    doing: open.filter((t) => t.status === 'doing').length,
    done: list.filter((t) => !t.archived && t.status === 'done').length,
    archived: list.filter((t) => t.archived).length,
  }
}

/** مهام اليوم للويدجت (تشمل المتأخرة)، مرتّبة ومقصوصة */
export const todayTasks = (tasks, today, limit = 3) => viewTasks(tasks, 'today', today).slice(0, limit)

/**
 * استيراد اختياري من «أجندتي» بالنسخ: المفتوحة فقط، بمعرّف حتمي
 * `agenda-<id>` وsourceAgendaId لمنع التكرار مهما تكرر الاستيراد.
 * لا يقرأ ولا يكتب بيانات أجندتي — يعيد مهام جديدة جاهزة للإضافة هنا فقط.
 */
export function importFromAgenda(agendaTasks, existingTasks) {
  const existing = new Set()
  for (const t of existingTasks || []) {
    if (t?.id) existing.add(String(t.id))
    if (t?.sourceAgendaId) existing.add(`agenda-${t.sourceAgendaId}`)
  }
  const out = []
  for (const a of agendaTasks || []) {
    if (!a?.id || a.done || !String(a.title || '').trim()) continue
    const id = `agenda-${a.id}`
    if (existing.has(id)) continue
    existing.add(id)
    out.push(normalizeTask({
      id,
      title: a.title,
      due: isISODate(a.due) ? a.due : '',
      priority: a.priority,
      status: 'todo',
      subtasks: [],
      note: '',
      sourceAgendaId: a.id,
      createdAt: a.createdAt || undefined,
    }))
  }
  return out
}
