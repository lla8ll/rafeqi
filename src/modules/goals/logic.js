// منطق «أهدافي» النقي — هدف أكبر من عادة وأطول من مهمة: سبب شخصي وتاريخ
// مستهدف ومقياس تقدم (نسبة يدوية أو خطوات أو رقم مستهدف)، خطوات خاصة ومهام
// مرتبطة من «مهامي» عبر goalId وعادات مرتبطة، ومراجعة شهرية قصيرة لا تُفقد
// عند الأرشفة لأنها مجموعة مستقلة.
// هدف: { id, title, why?, targetDate?, measure:'percent'|'steps'|'number',
//        percent?, current?, target?, unit?, steps:[{id,title,done}],
//        habitIds:[], status:'active'|'paused'|'achieved'|'archived',
//        createdAt, achievedAt? }
// مراجعة: { id, goalId, date, progressed, stuck, next }

export const NS = 'goals'
export const ACCENT = '#0f766e'
export const MEASURES = [
  { id: 'steps', label: 'خطوات منجزة' },
  { id: 'percent', label: 'نسبة يدوية' },
  { id: 'number', label: 'رقم مستهدف' },
]
export const STATUSES = [
  { id: 'active', label: 'نشط' }, { id: 'paused', label: 'متوقف' },
  { id: 'achieved', label: 'محقق' }, { id: 'archived', label: 'مؤرشف' },
]
export const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label || 'نشط'

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const clampPct = (n) => Math.max(0, Math.min(100, Math.round(+n || 0)))

export function normalizeSteps(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set(); const out = []
  list.forEach((s, i) => {
    const title = String(s?.title || '').trim()
    if (!title) return
    let id = String(s?.id || `step-${i}`)
    while (seen.has(id)) id = `${id}-x`
    seen.add(id)
    out.push({ id, title: title.slice(0, 200), done: !!s?.done })
  })
  return out
}

export function normalizeGoal(g = {}) {
  return {
    ...g,
    title: String(g.title || '').trim().slice(0, 120),
    why: String(g.why || '').trim().slice(0, 500),
    targetDate: isISODate(g.targetDate) ? g.targetDate : '',
    measure: MEASURES.some((m) => m.id === g.measure) ? g.measure : 'steps',
    percent: clampPct(g.percent),
    current: Math.max(0, +g.current || 0),
    target: Math.max(0, +g.target || 0),
    unit: String(g.unit || '').trim().slice(0, 30),
    steps: normalizeSteps(g.steps),
    habitIds: Array.isArray(g.habitIds) ? [...new Set(g.habitIds.map(String))] : [],
    status: STATUSES.some((s) => s.id === g.status) ? g.status : 'active',
    createdAt: isISODate(g.createdAt) ? g.createdAt : '',
    achievedAt: isISODate(g.achievedAt) ? g.achievedAt : '',
  }
}

export function normalizeReview(r = {}) {
  return {
    ...r, goalId: String(r.goalId || ''),
    date: isISODate(r.date) ? r.date : '',
    progressed: String(r.progressed || '').trim().slice(0, 500),
    stuck: String(r.stuck || '').trim().slice(0, 500),
    next: String(r.next || '').trim().slice(0, 500),
  }
}

// المهام المرتبطة بهدف من مجموعة «مهامي» (goalId)
export const linkedTasks = (tasks, goalId) =>
  (tasks || []).filter((t) => t && t.goalId === goalId && !t.archived)

// التقدم 0..100 بحسب المقياس؛ الخطوات تجمع خطوات الهدف ومهامه المرتبطة
export function progressOf(goal, tasks = []) {
  const g = normalizeGoal(goal)
  if (g.status === 'achieved') return 100
  if (g.measure === 'percent') return g.percent
  if (g.measure === 'number') {
    if (!(g.target > 0)) return 0
    return clampPct((g.current / g.target) * 100)
  }
  const linked = linkedTasks(tasks, g.id)
  const total = g.steps.length + linked.length
  if (!total) return 0
  const done = g.steps.filter((s) => s.done).length
    + linked.filter((t) => t.status === 'done').length
  return clampPct((done / total) * 100)
}

export function stepsCount(goal, tasks = []) {
  const g = normalizeGoal(goal)
  const linked = linkedTasks(tasks, g.id)
  return {
    done: g.steps.filter((s) => s.done).length + linked.filter((t) => t.status === 'done').length,
    total: g.steps.length + linked.length,
  }
}

export const reviewsOf = (reviews, goalId) =>
  (reviews || []).map(normalizeReview).filter((r) => r.goalId === goalId)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))

const daysBetween = (a, b) => {
  if (!isISODate(a) || !isISODate(b)) return null
  const pa = a.split('-').map(Number); const pb = b.split('-').map(Number)
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000)
}

// مراجعة شهرية مستحقة: هدف نشط بلا مراجعة منذ 30 يومًا (أو منذ إنشائه)
export function reviewDue(goal, reviews, today) {
  const g = normalizeGoal(goal)
  if (g.status !== 'active') return false
  const last = reviewsOf(reviews, g.id)[0]
  const since = last?.date || g.createdAt
  if (!since) return false
  const d = daysBetween(since, today)
  return d != null && d >= 30
}

export function daysToTarget(goal, today) {
  const g = normalizeGoal(goal)
  if (!g.targetDate) return null
  return daysBetween(today, g.targetDate)
}

export function summary(goals, tasks, reviews, today) {
  const list = (goals || []).map(normalizeGoal)
  const active = list.filter((g) => g.status === 'active')
  return {
    activeCount: active.length,
    achievedCount: list.filter((g) => g.status === 'achieved').length,
    avgProgress: active.length
      ? Math.round(active.reduce((s, g) => s + progressOf(g, tasks), 0) / active.length) : 0,
    reviewDueCount: active.filter((g) => reviewDue(g, reviews, today)).length,
    nearest: active.filter((g) => g.targetDate)
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate))[0] || null,
  }
}

export function sortGoals(goals) {
  const rank = { active: 0, paused: 1, achieved: 2, archived: 3 }
  return (goals || []).map(normalizeGoal).sort((a, b) =>
    rank[a.status] - rank[b.status]
    || (a.targetDate || '9999').localeCompare(b.targetDate || '9999')
    || (a.createdAt || '').localeCompare(b.createdAt || ''))
}
