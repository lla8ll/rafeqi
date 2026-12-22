// منطق «تركيزي» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// بومودورو قابل للتعديل (تركيز/استراحة قصيرة/طويلة وعدد جولات) وتمارين
// تنفس موقوتة. المؤقّت مبني على لحظة انتهاء (endsAt) لا على عدّ نبضات،
// فيبقى دقيقًا عند تصغير التبويب قدر ما يسمح المتصفح: عند العودة يُحسب
// المتبقي من الساعة مباشرة. لا ملفات صوت خارجية — التنبيه يُولَّد محليًا
// في الواجهة (WebAudio) مع اهتزاز الجهاز حيث يدعمه.
//
// جلسة: { id, startedAt (ISO), date: 'YYYY-MM-DD' (محلي عند البدء),
//          minutes (المخططة), actualSec (الفعلي), kind: 'focus'|'short'|
//          'long'|'breathing', taskId?, taskTitle?, goalId? (محجوز
//          لربط «أهدافي» حين يُبنى قسمه), completed }
// تفضيلات: { focusMin, shortMin, longMin, rounds, sound, vibrate, autoStart }

export const NS = 'focus'
export const ACCENT = '#b45309'

export const PHASES = [
  { id: 'focus', label: 'تركيز' },
  { id: 'short', label: 'استراحة قصيرة' },
  { id: 'long', label: 'استراحة طويلة' },
]
export const phaseLabel = (id) => PHASES.find((p) => p.id === id)?.label || 'تركيز'

export const DEFAULT_PREFS = {
  focusMin: 25, shortMin: 5, longMin: 15, rounds: 4,
  sound: true, vibrate: true, autoStart: false,
}

const clampInt = (v, min, max, fallback) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

export function normalizePrefs(p = {}) {
  return {
    focusMin: clampInt(p.focusMin, 1, 180, DEFAULT_PREFS.focusMin),
    shortMin: clampInt(p.shortMin, 1, 60, DEFAULT_PREFS.shortMin),
    longMin: clampInt(p.longMin, 1, 90, DEFAULT_PREFS.longMin),
    rounds: clampInt(p.rounds, 1, 12, DEFAULT_PREFS.rounds),
    sound: p.sound !== false,
    vibrate: p.vibrate !== false,
    autoStart: !!p.autoStart,
  }
}

/** مدة مرحلة بالثواني حسب التفضيلات */
export function phaseDurationSec(prefs, phase) {
  const p = normalizePrefs(prefs)
  const min = phase === 'short' ? p.shortMin : phase === 'long' ? p.longMin : p.focusMin
  return min * 60
}

/**
 * المرحلة التالية في دورة البومودورو:
 * تركيز ← استراحة قصيرة (ثم جولة تركيز تالية)، وبعد آخر جولة تركيز
 * ← استراحة طويلة ثم دورة جديدة من الجولة الأولى.
 * يعيد { phase, round, cycleComplete } حيث round رقم جولة التركيز
 * الحالية/القادمة (1..rounds).
 */
export function nextPhase({ phase, round } = {}, prefs) {
  const p = normalizePrefs(prefs)
  const r = clampInt(round, 1, p.rounds, 1)
  if (phase === 'focus') {
    return r >= p.rounds
      ? { phase: 'long', round: r, cycleComplete: true }
      : { phase: 'short', round: r, cycleComplete: false }
  }
  if (phase === 'short') return { phase: 'focus', round: Math.min(p.rounds, r + 1), cycleComplete: false }
  return { phase: 'focus', round: 1, cycleComplete: false } // بعد الطويلة: دورة جديدة
}

/** المتبقي بالثواني من لحظة الانتهاء — قلب دقة المؤقّت عند تصغير التبويب */
export function remainingSec(endsAtMs, nowMs) {
  if (!Number.isFinite(endsAtMs) || !Number.isFinite(nowMs)) return 0
  return Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000))
}

/** نسبة التقدم 0..1 من الكلي والمتبقي */
export function progressFraction(totalSec, remainSec) {
  if (!totalSec || totalSec <= 0) return 0
  return Math.min(1, Math.max(0, 1 - remainSec / totalSec))
}

/** تنسيق عدّاد: mm:ss، وبساعات h:mm:ss عند الحاجة */
export function formatClock(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`
}

/** وصف دقائق عربي مبسط: «٢٥ دقيقة» بصيغة سليمة تقريبًا */
export function minutesLabel(min) {
  const n = Math.round(Number(min) || 0)
  if (n <= 0) return 'أقل من دقيقة'
  if (n === 1) return 'دقيقة واحدة'
  if (n === 2) return 'دقيقتان'
  if (n >= 3 && n <= 10) return `${n} دقائق`
  return `${n} دقيقة`
}

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const parseISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return { y, m, d } }
const toISO = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

export function addDays(iso, n) {
  if (!isISODate(iso)) return ''
  const { y, m, d } = parseISO(iso)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

/** بداية أسبوع التاريخ (الأحد) — أسبوع السعودية */
export function weekStartISO(today) {
  if (!isISODate(today)) return ''
  const { y, m, d } = parseISO(today)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 = الأحد
  return addDays(today, -dow)
}

const KINDS = ['focus', 'short', 'long', 'breathing']

export function normalizeSession(s = {}) {
  const actualSec = Math.max(0, Math.round(Number(s.actualSec) || 0))
  const minutes = Math.max(0, Math.round(Number(s.minutes) || 0))
  return {
    ...s,
    startedAt: s.startedAt || null,
    date: isISODate(s.date) ? s.date : (isISODate(String(s.startedAt || '').slice(0, 10)) ? String(s.startedAt).slice(0, 10) : ''),
    minutes: minutes || Math.round(actualSec / 60),
    actualSec: actualSec || minutes * 60,
    kind: KINDS.includes(s.kind) ? s.kind : 'focus',
    taskId: s.taskId || null,
    taskTitle: String(s.taskTitle || '').trim().slice(0, 300),
    goalId: s.goalId || null, // محجوز لربط «أهدافي» حين يُبنى قسمه
    completed: s.completed !== false,
  }
}

/** بناء جلسة جاهزة للتسجيل عند انتهاء مرحلة أو إنهائها يدويًا */
export function buildSession({ startedAt, date, plannedMin, actualSec, kind = 'focus', taskId = null, taskTitle = '', completed = true } = {}) {
  return normalizeSession({
    startedAt: startedAt || new Date().toISOString(),
    date,
    minutes: plannedMin,
    actualSec,
    kind, taskId, taskTitle, completed,
  })
}

const isCountedFocus = (s) => s.kind === 'focus' && s.completed && s.actualSec > 0

/**
 * إحصاء جلسات التركيز المنجزة: اليوم، والأسبوع الحالي (من الأحد)،
 * والمجموع الكلي، وسلسلة أيام متتالية فيها جلسة تركيز حتى اليوم/أمس.
 */
export function focusStats(sessions, today) {
  const list = (sessions || []).map(normalizeSession).filter(isCountedFocus)
  const weekStart = weekStartISO(today)
  const sum = (arr) => ({
    count: arr.length,
    minutes: Math.round(arr.reduce((a, s) => a + s.actualSec, 0) / 60),
  })
  const days = new Set(list.map((s) => s.date).filter(Boolean))
  let streak = 0
  let cursor = days.has(today) ? today : addDays(today, -1)
  while (cursor && days.has(cursor)) { streak += 1; cursor = addDays(cursor, -1) }
  return {
    today: sum(list.filter((s) => s.date === today)),
    week: sum(list.filter((s) => s.date >= weekStart && s.date <= today)),
    total: sum(list),
    streak,
    breathingToday: (sessions || []).map(normalizeSession)
      .filter((s) => s.kind === 'breathing' && s.date === today).length,
  }
}

/** دقائق التركيز لكل يوم في آخر N أيام (الأقدم أولًا) — للرسم */
export function lastDaysMinutes(sessions, today, n = 7) {
  const list = (sessions || []).map(normalizeSession).filter(isCountedFocus)
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - (n - 1))
    const day = list.filter((s) => s.date === date)
    return {
      date,
      count: day.length,
      minutes: Math.round(day.reduce((a, s) => a + s.actualSec, 0) / 60),
    }
  })
}

/** أحدث الجلسات مرتّبة تنازليًا بوقت البدء */
export const recentSessions = (sessions, limit = 20) =>
  [...(sessions || [])].map(normalizeSession)
    .sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')))
    .slice(0, limit)

// ---------- تمارين التنفس ----------
export const BREATHING_PATTERNS = [
  {
    id: 'box', label: 'المربع ٤-٤-٤-٤', hint: 'شهيق وحبس وزفير وحبس — تهدئة وتركيز',
    steps: [
      { id: 'in', label: 'شهيق', sec: 4 },
      { id: 'hold1', label: 'احبس النفس', sec: 4 },
      { id: 'out', label: 'زفير', sec: 4 },
      { id: 'hold2', label: 'احبس النفس', sec: 4 },
    ],
  },
  {
    id: 'triangle', label: 'المثلث ٤-٤-٤', hint: 'شهيق وحبس وزفير بإيقاع متساوٍ',
    steps: [
      { id: 'in', label: 'شهيق', sec: 4 },
      { id: 'hold1', label: 'احبس النفس', sec: 4 },
      { id: 'out', label: 'زفير', sec: 4 },
    ],
  },
  {
    id: 'calm478', label: 'الهدوء ٤-٧-٨', hint: 'زفير طويل يساعد على الاسترخاء قبل النوم',
    steps: [
      { id: 'in', label: 'شهيق', sec: 4 },
      { id: 'hold1', label: 'احبس النفس', sec: 7 },
      { id: 'out', label: 'زفير ببطء', sec: 8 },
    ],
  },
  {
    id: 'coherent', label: 'المتوازن ٥-٥', hint: 'شهيق وزفير متساويان دون حبس',
    steps: [
      { id: 'in', label: 'شهيق', sec: 5 },
      { id: 'out', label: 'زفير', sec: 5 },
    ],
  },
]
export const breathingPattern = (id) => BREATHING_PATTERNS.find((p) => p.id === id) || BREATHING_PATTERNS[0]
export const breathingCycleSec = (pattern) => pattern.steps.reduce((a, s) => a + s.sec, 0)

/**
 * موضع تمرين التنفس عند زمن منقضٍ: الخطوة الحالية وتقدمها داخلها
 * ورقم الدورة (تبدأ من 1) والدورات المكتملة.
 */
export function breathingPhaseAt(pattern, elapsedSec) {
  const cycle = breathingCycleSec(pattern)
  const t = Math.max(0, Number(elapsedSec) || 0)
  const completedCycles = Math.floor(t / cycle)
  let within = t - completedCycles * cycle
  for (let i = 0; i < pattern.steps.length; i++) {
    const step = pattern.steps[i]
    if (within < step.sec) {
      return {
        stepIndex: i,
        step,
        stepElapsed: within,
        stepRemaining: Math.ceil(step.sec - within),
        stepFraction: step.sec ? within / step.sec : 0,
        cycle: completedCycles + 1,
        completedCycles,
      }
    }
    within -= step.sec
  }
  // حدّ الدورة بالضبط: بداية الدورة التالية
  const step = pattern.steps[0]
  return { stepIndex: 0, step, stepElapsed: 0, stepRemaining: step.sec, stepFraction: 0, cycle: completedCycles + 1, completedCycles }
}

/** حجم دائرة التنفس 0..1: تكبر مع الشهيق وتصغر مع الزفير وتثبت مع الحبس */
export function breathingScale(pattern, elapsedSec) {
  const { step, stepFraction } = breathingPhaseAt(pattern, elapsedSec)
  if (step.id === 'in') return stepFraction
  if (step.id === 'out') return 1 - stepFraction
  // حبس: بعد الشهيق ممتلئة، وبعد الزفير فارغة
  const idx = pattern.steps.findIndex((s) => s.id === step.id)
  const prev = pattern.steps[(idx - 1 + pattern.steps.length) % pattern.steps.length]
  return prev.id === 'in' ? 1 : 0
}
