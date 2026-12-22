import { describe, it, expect } from 'vitest'
import {
  sleepHoursBetween, normalizeDayLog, normalizeDayLogs, upsertDayLog,
  removeDayLog, lastDays, periodStats, chartBars, fmtSleepHours, habitCompanions,
} from './sleepLogic.js'

const log = (date, extra = {}) => ({ date, sleepHours: 7, sleepQuality: 4, mood: 4, energy: 3, tags: [], note: '', ...extra })

describe('حساب ساعات النوم من وقتين', () => {
  it('يعبر منتصف الليل', () => {
    expect(sleepHoursBetween('23:30', '06:30')).toBe(7)
    expect(sleepHoursBetween('22:00', '05:45')).toBe(7.75)
    expect(sleepHoursBetween('01:00', '09:00')).toBe(8) // بعد منتصف الليل
  })
  it('المتساويان أو الناقص يعيد null', () => {
    expect(sleepHoursBetween('23:00', '23:00')).toBeNull()
    expect(sleepHoursBetween('', '07:00')).toBeNull()
    expect(sleepHoursBetween('25:00', '07:00')).toBeNull()
  })
})

describe('تنقية سجل اليوم', () => {
  it('يشتق الساعات من الوقتين ويقص المقاييس ١..٥', () => {
    const l = normalizeDayLog({ date: '2026-12-21', sleepStart: '23:00', sleepEnd: '06:00', mood: 9, energy: 0, sleepQuality: 3.6 })
    expect(l).toMatchObject({ sleepHours: 7, mood: null, energy: null, sleepQuality: 4 })
  })
  it('يرفض يومًا بلا أي قيمة وتاريخًا فاسدًا وساعات مستحيلة', () => {
    expect(normalizeDayLog({ date: '2026-12-21' })).toBeNull()
    expect(normalizeDayLog({ date: '21-12-2026', mood: 3 })).toBeNull()
    expect(normalizeDayLog({ date: '2026-12-21', sleepHours: 30, mood: 3 }).sleepHours).toBeNull()
  })
  it('وسوم منقاة دون تكرار', () => {
    expect(normalizeDayLog(log('2026-12-21', { tags: [' رياضة ', 'رياضة', ''] })).tags).toEqual(['رياضة'])
  })
  it('سجل واحد لكل يوم والأحدث أولًا، والحفظ يحدّث ولا يكرر', () => {
    const list = normalizeDayLogs([log('2026-12-20'), log('2026-12-21'), log('2026-12-20', { mood: 2 })])
    expect(list.map((l) => l.date)).toEqual(['2026-12-21', '2026-12-20'])
    expect(list[1].mood).toBe(2)
    const next = upsertDayLog(list, log('2026-12-21', { mood: 5 }))
    expect(next).toHaveLength(2)
    expect(next[0].mood).toBe(5)
    expect(removeDayLog(next, '2026-12-21').map((l) => l.date)).toEqual(['2026-12-20'])
  })
})

describe('متوسطات الفترة وأفضل/أسوأ يوم', () => {
  const logs = [
    log('2026-12-15', { sleepHours: 6, mood: 2, energy: 2, sleepQuality: 2 }),
    log('2026-12-17', { sleepHours: 8, mood: 5, energy: 5, sleepQuality: 5 }),
    log('2026-12-20', { sleepHours: null, mood: 4, energy: null, sleepQuality: null }),
    log('2026-12-01', { sleepHours: 10, mood: 5 }), // خارج الأسبوع
  ]
  it('الأسبوع يتجاهل الناقص وخارج الفترة', () => {
    const s = periodStats(logs, '2026-12-21', 7)
    expect(s.count).toBe(3)
    expect(s.avgSleep).toBe(7) // (6+8)/2 — اليوم بلا ساعات لا يدخل
    expect(s.avgMood).toBe(3.7)
    expect(s.avgEnergy).toBe(3.5)
    expect(s.bestDay.date).toBe('2026-12-17')
    expect(s.worstDay.date).toBe('2026-12-15')
  })
  it('الشهر يشمل الأقدم، وفترة فارغة بلا متوسطات', () => {
    expect(periodStats(logs, '2026-12-21', 30).count).toBe(4)
    const empty = periodStats([], '2026-12-21', 7)
    expect(empty).toMatchObject({ count: 0, avgSleep: null, avgMood: null, bestDay: null, worstDay: null })
  })
  it('يوم واحد: هو الأفضل ولا أسوأ', () => {
    const s = periodStats([log('2026-12-21')], '2026-12-21', 7)
    expect(s.bestDay.date).toBe('2026-12-21')
    expect(s.worstDay).toBeNull()
  })
})

describe('رسم الأعمدة مع أيام ناقصة', () => {
  it('الناقص null بارتفاع صفر، والمقياس ثابت', () => {
    const bars = chartBars([log('2026-12-21', { sleepHours: 6, mood: 5 })], '2026-12-21', 7, 'sleepHours')
    expect(bars).toHaveLength(7)
    expect(bars[0]).toMatchObject({ date: '2026-12-15', value: null, heightPct: 0 })
    expect(bars[6]).toMatchObject({ date: '2026-12-21', value: 6, heightPct: 50 }) // سقف ١٢
    expect(chartBars([log('2026-12-21')], '2026-12-21', 7, 'mood')[6].heightPct).toBe(80)
  })
  it('آخر الأيام يعبر حدود الشهر', () => {
    expect(lastDays('2026-01-02', 4)).toEqual(['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02'])
  })
})

describe('مصاحبة عاداتي الوصفية', () => {
  const habits = [{ id: 'h1', name: 'رياضة', goalType: 'once', startDate: '2026-12-01', archived: false }]
  const habitLogs = [
    { id: 'h1:2026-12-18', habitId: 'h1', date: '2026-12-18', value: 1 },
    { id: 'h1:2026-12-19', habitId: 'h1', date: '2026-12-19', value: 1 },
  ]
  const days = [
    log('2026-12-18', { sleepQuality: 5, mood: 5 }),
    log('2026-12-19', { sleepQuality: 4, mood: 4 }),
    log('2026-12-20', { sleepQuality: 2, mood: 2 }),
    log('2026-12-21', { sleepQuality: 3, mood: 3 }),
  ]
  it('متوسط أيام الإنجاز مقابل غيرها', () => {
    const [c] = habitCompanions(days, habits, habitLogs)
    expect(c).toMatchObject({
      name: 'رياضة', doneDays: 2, otherDays: 2,
      avgQualityDone: 4.5, avgQualityOther: 2.5, avgMoodDone: 4.5, avgMoodOther: 2.5,
    })
  })
  it('لا تظهر ببيانات قليلة أو عادة مؤرشفة', () => {
    expect(habitCompanions(days.slice(0, 3), habits, habitLogs)).toEqual([])
    expect(habitCompanions(days, [{ ...habits[0], archived: true }], habitLogs)).toEqual([])
    expect(habitCompanions(days, [], [])).toEqual([])
  })
})

describe('صياغة ساعات النوم', () => {
  it('ساعات ودقائق', () => {
    expect(fmtSleepHours(7)).toBe('7 ساعة')
    expect(fmtSleepHours(7.5)).toBe('7 ساعة و30 دقيقة')
    expect(fmtSleepHours(0.75)).toBe('45 دقيقة')
    expect(fmtSleepHours(null)).toBe('—')
  })
})
