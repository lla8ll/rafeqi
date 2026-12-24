import { describe, it, expect } from 'vitest'
import { normalizeGoal, progressOf, stepsCount, reviewDue, reviewsOf, summary, sortGoals } from './logic.js'

const goal = (o = {}) => normalizeGoal({ id: 'g1', title: 'حفظ جزء عمّ', createdAt: '2026-11-01', ...o })

describe('حساب التقدم', () => {
  it('نسبة يدوية مقصوصة 0..100', () => {
    expect(progressOf(goal({ measure: 'percent', percent: 40 }))).toBe(40)
    expect(progressOf(goal({ measure: 'percent', percent: 140 }))).toBe(100)
  })
  it('رقم مستهدف', () => {
    expect(progressOf(goal({ measure: 'number', current: 30, target: 60 }))).toBe(50)
    expect(progressOf(goal({ measure: 'number', current: 30, target: 0 }))).toBe(0)
  })
  it('خطوات الهدف ومهامه المرتبطة معًا', () => {
    const g = goal({ steps: [{ id: 's1', title: 'أ', done: true }, { id: 's2', title: 'ب', done: false }] })
    const tasks = [
      { id: 't1', goalId: 'g1', status: 'done' },
      { id: 't2', goalId: 'g1', status: 'todo' },
      { id: 't3', goalId: 'other', status: 'done' },
      { id: 't4', goalId: 'g1', status: 'done', archived: true },
    ]
    expect(stepsCount(g, tasks)).toEqual({ done: 2, total: 4 })
    expect(progressOf(g, tasks)).toBe(50)
  })
  it('بلا خطوات صفر والمحقق مئة', () => {
    expect(progressOf(goal())).toBe(0)
    expect(progressOf(goal({ status: 'achieved', measure: 'percent', percent: 10 }))).toBe(100)
  })
})

describe('المراجعة الشهرية والأرشفة', () => {
  const reviews = [{ id: 'r1', goalId: 'g1', date: '2026-11-20', progressed: 'تقدمت', stuck: '', next: 'أكمل' }]
  it('تستحق بعد 30 يومًا من آخر مراجعة', () => {
    expect(reviewDue(goal(), reviews, '2026-12-19')).toBe(false)
    expect(reviewDue(goal(), reviews, '2026-12-20')).toBe(true)
  })
  it('بلا مراجعة تُحسب من الإنشاء والمتوقف لا يستحق', () => {
    expect(reviewDue(goal(), [], '2026-12-01')).toBe(true)
    expect(reviewDue(goal({ status: 'paused' }), [], '2027-06-01')).toBe(false)
  })
  it('المراجعات تبقى بعد أرشفة الهدف', () => {
    const archived = goal({ status: 'archived' })
    expect(reviewsOf(reviews, archived.id)).toHaveLength(1)
  })
})

describe('الملخص والفرز', () => {
  it('نشطة ومحققة ومتوسط تقدم وأقرب مستهدف', () => {
    const goals = [
      goal({ id: 'a', measure: 'percent', percent: 50, targetDate: '2027-03-01' }),
      goal({ id: 'b', measure: 'percent', percent: 100, targetDate: '2027-01-01' }),
      goal({ id: 'c', status: 'achieved' }),
    ]
    const s = summary(goals, [], [], '2026-12-24')
    expect(s).toMatchObject({ activeCount: 2, achievedCount: 1, avgProgress: 75 })
    expect(s.nearest.id).toBe('b')
    expect(sortGoals(goals).map((g) => g.id)).toEqual(['b', 'a', 'c'])
  })
})
