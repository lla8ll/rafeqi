import { describe, it, expect } from 'vitest'
import {
  normalizePrefs, phaseDurationSec, nextPhase, remainingSec, progressFraction,
  formatClock, minutesLabel, addDays, weekStartISO, normalizeSession,
  buildSession, focusStats, lastDaysMinutes, recentSessions,
  BREATHING_PATTERNS, breathingPattern, breathingCycleSec,
  breathingPhaseAt, breathingScale,
} from './logic.js'

describe('تفضيلات المؤقّت', () => {
  it('افتراضيات بومودورو ٢٥/٥/١٥ وأربع جولات', () => {
    expect(normalizePrefs()).toMatchObject({ focusMin: 25, shortMin: 5, longMin: 15, rounds: 4 })
    expect(phaseDurationSec({}, 'focus')).toBe(1500)
    expect(phaseDurationSec({}, 'short')).toBe(300)
    expect(phaseDurationSec({}, 'long')).toBe(900)
  })
  it('تُقصّ القيم الشاذة لحدود آمنة وتُقرَّب', () => {
    expect(normalizePrefs({ focusMin: 0, shortMin: 999, rounds: 2.6 })).toMatchObject({ focusMin: 1, shortMin: 60, rounds: 3 })
    expect(normalizePrefs({ focusMin: 'abc' }).focusMin).toBe(25)
    expect(normalizePrefs({ sound: false, vibrate: false, autoStart: true }))
      .toMatchObject({ sound: false, vibrate: false, autoStart: true })
  })
})

describe('دورة البومودورو', () => {
  const prefs = { rounds: 4 }
  it('تركيز ← قصيرة ← تركيز بالجولة التالية', () => {
    expect(nextPhase({ phase: 'focus', round: 1 }, prefs)).toEqual({ phase: 'short', round: 1, cycleComplete: false })
    expect(nextPhase({ phase: 'short', round: 1 }, prefs)).toEqual({ phase: 'focus', round: 2, cycleComplete: false })
  })
  it('بعد آخر جولة تركيز تأتي الطويلة ثم دورة جديدة', () => {
    expect(nextPhase({ phase: 'focus', round: 4 }, prefs)).toEqual({ phase: 'long', round: 4, cycleComplete: true })
    expect(nextPhase({ phase: 'long', round: 4 }, prefs)).toEqual({ phase: 'focus', round: 1, cycleComplete: false })
  })
  it('جولة واحدة: التركيز يتبعه طويلة مباشرة', () => {
    expect(nextPhase({ phase: 'focus', round: 1 }, { rounds: 1 }).phase).toBe('long')
  })
  it('دورة كاملة من أربع جولات بالتسلسل', () => {
    let s = { phase: 'focus', round: 1 }
    const seq = [s.phase]
    for (let i = 0; i < 8; i++) { s = nextPhase(s, prefs); seq.push(`${s.phase}${s.round}`) }
    expect(seq).toEqual(['focus', 'short1', 'focus2', 'short2', 'focus3', 'short3', 'focus4', 'long4', 'focus1'])
  })
})

describe('دقة المؤقّت بلحظة الانتهاء', () => {
  it('المتبقي يُحسب من الساعة لا من عدّ النبضات (تصغير التبويب)', () => {
    const endsAt = 1_000_000 + 25 * 60 * 1000
    expect(remainingSec(endsAt, 1_000_000)).toBe(1500)
    // غاب التبويب ١٠ دقائق دون أي نبضة: المتبقي صحيح فورًا
    expect(remainingSec(endsAt, 1_000_000 + 10 * 60 * 1000)).toBe(900)
    expect(remainingSec(endsAt, endsAt + 5000)).toBe(0)
    expect(remainingSec(NaN, 0)).toBe(0)
  })
  it('التقرب لأعلى حتى لا يظهر صفر قبل الانتهاء فعليًا', () => {
    expect(remainingSec(1000, 1)).toBe(1)
    expect(remainingSec(1000, 1000)).toBe(0)
  })
  it('نسبة التقدم محصورة بين ٠ و١', () => {
    expect(progressFraction(1500, 1500)).toBe(0)
    expect(progressFraction(1500, 750)).toBe(0.5)
    expect(progressFraction(1500, 0)).toBe(1)
    expect(progressFraction(0, 0)).toBe(0)
  })
  it('تنسيق العدّاد', () => {
    expect(formatClock(1500)).toBe('25:00')
    expect(formatClock(61)).toBe('01:01')
    expect(formatClock(3661)).toBe('1:01:01')
    expect(formatClock(-5)).toBe('00:00')
  })
  it('وصف الدقائق عربيًا', () => {
    expect(minutesLabel(1)).toBe('دقيقة واحدة')
    expect(minutesLabel(2)).toBe('دقيقتان')
    expect(minutesLabel(5)).toBe('5 دقائق')
    expect(minutesLabel(25)).toBe('25 دقيقة')
  })
})

describe('الجلسات والإحصاء', () => {
  const today = '2026-12-22' // ثلاثاء؛ بداية الأسبوع الأحد ٢٠
  const sessions = [
    buildSession({ startedAt: '2026-12-22T09:00:00', date: today, plannedMin: 25, actualSec: 1500, taskId: 't1', taskTitle: 'مهمة' }),
    buildSession({ startedAt: '2026-12-22T10:00:00', date: today, plannedMin: 25, actualSec: 600, completed: true }), // أُنهيت مبكرًا وسُجلت فعليًا
    buildSession({ startedAt: '2026-12-21T09:00:00', date: '2026-12-21', plannedMin: 25, actualSec: 1500 }),
    buildSession({ startedAt: '2026-12-20T09:00:00', date: '2026-12-20', plannedMin: 50, actualSec: 3000 }),
    buildSession({ startedAt: '2026-12-19T09:00:00', date: '2026-12-19', plannedMin: 25, actualSec: 1500 }), // أسبوع سابق
    buildSession({ startedAt: '2026-12-22T11:00:00', date: today, plannedMin: 5, actualSec: 300, kind: 'short' }), // استراحة لا تُحسب تركيزًا
    buildSession({ startedAt: '2026-12-22T12:00:00', date: today, plannedMin: 4, actualSec: 240, kind: 'breathing' }),
  ]
  it('بداية الأسبوع الأحد', () => {
    expect(weekStartISO(today)).toBe('2026-12-20')
    expect(weekStartISO('2026-12-20')).toBe('2026-12-20')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('إحصاء اليوم والأسبوع والمجموع بالدقائق الفعلية', () => {
    const s = focusStats(sessions, today)
    expect(s.today).toEqual({ count: 2, minutes: 35 }) // ٢٥ + ١٠ فعلية
    expect(s.week).toEqual({ count: 4, minutes: 110 }) // + ٢٥ + ٥٠، دون ١٩
    expect(s.total).toEqual({ count: 5, minutes: 135 })
    expect(s.breathingToday).toBe(1)
  })
  it('سلسلة أيام التركيز حتى اليوم', () => {
    expect(focusStats(sessions, today).streak).toBe(4) // ٢٢،٢١،٢٠،١٩
    expect(focusStats(sessions, '2026-12-23').streak).toBe(4) // أمس آخر يوم: لا تنكسر بعد
    expect(focusStats(sessions, '2026-12-25').streak).toBe(0)
    expect(focusStats([], today).streak).toBe(0)
  })
  it('آخر سبعة أيام للرسم مع أيام فارغة', () => {
    const days = lastDaysMinutes(sessions, today, 7)
    expect(days.map((d) => d.date)).toEqual([
      '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19',
      '2026-12-20', '2026-12-21', '2026-12-22',
    ])
    expect(days.map((d) => d.minutes)).toEqual([0, 0, 0, 25, 50, 25, 35])
  })
  it('تطبيع جلسة قديمة بلا actualSec وربط مهمة وهدف محجوز', () => {
    const s = normalizeSession({ startedAt: '2026-12-22T09:00:00', minutes: 25, taskId: 'x' })
    expect(s).toMatchObject({ date: '2026-12-22', actualSec: 1500, kind: 'focus', taskId: 'x', goalId: null, completed: true })
  })
  it('الأحدث أولًا', () => {
    expect(recentSessions(sessions, 2).map((s) => s.kind)).toEqual(['breathing', 'short'])
  })
})

describe('تمارين التنفس', () => {
  it('الأنماط الأربعة ومدد دوراتها', () => {
    expect(BREATHING_PATTERNS.map((p) => p.id)).toEqual(['box', 'triangle', 'calm478', 'coherent'])
    expect(breathingCycleSec(breathingPattern('box'))).toBe(16)
    expect(breathingCycleSec(breathingPattern('calm478'))).toBe(19)
    expect(breathingPattern('غير-موجود').id).toBe('box')
  })
  it('موضع المربع ٤-٤-٤-٤ عبر الخطوات والدورات', () => {
    const box = breathingPattern('box')
    expect(breathingPhaseAt(box, 0)).toMatchObject({ step: { id: 'in' }, cycle: 1, completedCycles: 0 })
    expect(breathingPhaseAt(box, 5).step.id).toBe('hold1')
    expect(breathingPhaseAt(box, 9).step.id).toBe('out')
    expect(breathingPhaseAt(box, 13).step.id).toBe('hold2')
    expect(breathingPhaseAt(box, 16)).toMatchObject({ step: { id: 'in' }, cycle: 2, completedCycles: 1 })
    expect(breathingPhaseAt(box, 34)).toMatchObject({ step: { id: 'in' }, cycle: 3, completedCycles: 2 })
    expect(breathingPhaseAt(box, 2).stepRemaining).toBe(2)
  })
  it('حجم الدائرة: تكبر بالشهيق وتثبت بالحبس وتصغر بالزفير', () => {
    const box = breathingPattern('box')
    expect(breathingScale(box, 0)).toBe(0)
    expect(breathingScale(box, 2)).toBe(0.5)
    expect(breathingScale(box, 6)).toBe(1) // حبس بعد شهيق
    expect(breathingScale(box, 10)).toBe(0.5) // منتصف الزفير
    expect(breathingScale(box, 14)).toBe(0) // حبس بعد زفير
  })
})
