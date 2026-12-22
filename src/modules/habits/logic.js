// منطق «عاداتي» النقي — بلا React وبلا تخزين، قابل للاختبار مباشرة.
// العادة: { id, name, icon, color, days:[0..6] (0=الأحد), goalType:'once'|'count'|'minutes',
//           goalValue, reminder:'HH:MM'|'', archived, sort, startDate:'YYYY-MM-DD' }
// السجل:  { id:`${habitId}:${date}`, habitId, date:'YYYY-MM-DD', value }

export const DAY_LABELS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
export const DAY_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']

// ---------- تواريخ ISO محلية (منتصف النهار لتجنّب انزياح المنطقة الزمنية) ----------
export const parseISO = (iso) => new Date(`${iso}T12:00:00`)
export const toISO = (d) => {
  const x = new Date(d)
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset())
  return x.toISOString().slice(0, 10)
}
export const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d) }
export const weekdayOf = (iso) => parseISO(iso).getDay() // 0=الأحد
export const monthKeyOf = (iso) => iso.slice(0, 7)
export function shiftMonthKey(mk, n) {
  const [y, m] = mk.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export const daysInMonth = (mk) => {
  const [y, m] = mk.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}
/** بداية الأسبوع (الأحد) المحتوي على التاريخ */
export const weekStart = (iso) => addDays(iso, -weekdayOf(iso))

// ---------- أساسيات العادة ----------
export const startOf = (habit) => habit.startDate || (habit.createdAt || '').slice(0, 10) || '0000-01-01'
export const isTargetDay = (habit, iso) => {
  const days = Array.isArray(habit.days) && habit.days.length ? habit.days : [0, 1, 2, 3, 4, 5, 6]
  return days.includes(weekdayOf(iso))
}
export const goalOf = (habit) => (habit.goalType === 'once' || !habit.goalType ? 1 : Math.max(1, Math.round(+habit.goalValue) || 1))
export const isDoneValue = (habit, value) => (+value || 0) >= goalOf(habit)
/** خطوة الضغطة الواحدة: مرة=1، عدد=1، دقائق=5 */
export const stepOf = (habit) => (habit.goalType === 'minutes' ? 5 : 1)

/** قيمة الضغطة التالية: تزيد بالخطوة، وإن اكتمل الهدف تعود لصفر (إلغاء التأشير) */
export function tapValue(habit, current) {
  const cur = +current || 0
  if (isDoneValue(habit, cur)) return 0
  return Math.min(goalOf(habit), cur + stepOf(habit))
}

// ---------- السجلات ----------
export const logId = (habitId, date) => `${habitId}:${date}`
export function logsMap(logs) {
  const m = new Map()
  for (const l of logs || []) if (l && l.habitId && l.date) m.set(logId(l.habitId, l.date), +l.value || 0)
  return m
}
export const valueOn = (map, habitId, iso) => map.get(logId(habitId, iso)) || 0

/** يضع قيمة يوم (أو يحذف السجل إن صفر) ويعيد مصفوفة جديدة دون مساس ببقية السجلات */
export function setLog(logs, habitId, date, value) {
  const id = logId(habitId, date)
  const rest = (logs || []).filter((l) => l.id !== id)
  if (!(+value > 0)) return rest
  return [{ id, habitId, date, value: +value }, ...rest]
}

// ---------- حالة يوم واحد (للتقويم) ----------
// done منجز | partial جزئي | missed فائت | today اليوم ولم يكتمل بعد |
// future قادم | off غير مستهدف | before قبل بدء العادة
export function dayStatus(habit, map, iso, today) {
  if (iso < startOf(habit)) return 'before'
  const v = valueOn(map, habit.id, iso)
  if (isDoneValue(habit, v)) return 'done' // إنجاز في يوم غير مستهدف يظهر منجزًا أيضًا
  if (!isTargetDay(habit, iso)) return 'off'
  if (iso > today) return 'future'
  if (iso === today) return v > 0 ? 'partial' : 'today'
  return v > 0 ? 'partial' : 'missed'
}

// ---------- السلاسل ----------
// الأيام غير المستهدفة لا تكسر السلسلة، واليوم المستهدف غير المنجز بعد لا يكسر سلسلة الأمس.
export function currentStreak(habit, map, today) {
  const start = startOf(habit)
  let streak = 0
  let iso = today
  for (let i = 0; i < 3660 && iso >= start; i++) {
    if (isTargetDay(habit, iso)) {
      if (isDoneValue(habit, valueOn(map, habit.id, iso))) streak++
      else if (iso !== today) break // يوم مستهدف فائت يكسرها (عدا اليوم الجاري)
    }
    iso = addDays(iso, -1)
  }
  return streak
}

export function longestStreak(habit, map, today) {
  const start = startOf(habit)
  if (today < start) return 0
  let best = 0
  let run = 0
  for (let iso = start, i = 0; iso <= today && i < 3660; iso = addDays(iso, 1), i++) {
    if (!isTargetDay(habit, iso)) continue
    if (isDoneValue(habit, valueOn(map, habit.id, iso))) { run++; if (run > best) best = run }
    else if (iso !== today) run = 0 // اليوم الجاري غير المنجز لا يصفّر الجولة بعد
  }
  return best
}

// ---------- نسب الإنجاز ----------
/**
 * نسبة فترة [from,to]: المقام الأيام المستهدفة المنقضية منذ بدء العادة،
 * واليوم الجاري لا يدخل المقام إلا إن أُنجز (لم يفت بعد).
 * يعيد { done, total, pct } وpct=null إن لا أيام مستهدفة منقضية.
 */
export function completionRate(habit, map, from, to, today) {
  const start = startOf(habit)
  const lo = from > start ? from : start
  const hi = to < today ? to : today
  let done = 0
  let total = 0
  for (let iso = lo, i = 0; iso <= hi && i < 3660; iso = addDays(iso, 1), i++) {
    if (!isTargetDay(habit, iso)) continue
    const ok = isDoneValue(habit, valueOn(map, habit.id, iso))
    if (iso === today && !ok) continue
    total++
    if (ok) done++
  }
  return { done, total, pct: total ? Math.round((done / total) * 100) : null }
}

export function weekRate(habit, map, today) {
  const from = weekStart(today)
  return completionRate(habit, map, from, addDays(from, 6), today)
}
export function monthRate(habit, map, today) {
  const mk = monthKeyOf(today)
  return completionRate(habit, map, `${mk}-01`, `${mk}-${String(daysInMonth(mk)).padStart(2, '0')}`, today)
}

// ---------- تقويم شهري ----------
/** خلايا شهر mk: فراغات بداية الأسبوع ثم كل يوم بحالته */
export function calendarMonth(habit, map, mk, today) {
  const first = `${mk}-01`
  const cells = Array.from({ length: weekdayOf(first) }, () => null)
  for (let d = 1; d <= daysInMonth(mk); d++) {
    const iso = `${mk}-${String(d).padStart(2, '0')}`
    cells.push({ date: iso, day: d, status: dayStatus(habit, map, iso, today), value: valueOn(map, habit.id, iso) })
  }
  return cells
}

// ---------- ترتيب وأرشفة ----------
export const sortHabits = (habits) => [...(habits || [])].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')))

/** ينقل عادة خطوة داخل القائمة المعطاة ويعيد ترقيم sort — لا يمس السجلات أبدًا */
export function moveHabit(habits, id, dir) {
  const list = sortHabits(habits)
  const i = list.findIndex((h) => h.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return list
  ;[list[i], list[j]] = [list[j], list[i]]
  return list.map((h, idx) => ({ ...h, sort: idx }))
}

/** الأرشفة علم فقط: التاريخ والسجلات باقية كما هي، وتعود العادة بسلسلتها عند إلغائها */
export const archiveHabit = (habit, archived = true) => ({ ...habit, archived, archivedAt: archived ? new Date().toISOString() : null })

// ---------- تذكيرات ----------
/** عادات حان وقت تذكيرها اليوم ولم تُنجز بعد (تُستخدم مع notifyOnce) */
export function remindersDue(habits, map, today, hhmm) {
  return (habits || []).filter((h) =>
    !h.archived && h.reminder && h.reminder <= hhmm &&
    today >= startOf(h) && isTargetDay(h, today) &&
    !isDoneValue(h, valueOn(map, h.id, today)))
}
