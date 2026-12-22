import { describe, it, expect } from 'vitest'
import {
  GROUPS, groupItems, groupProgress, increment, mergeDone, isWirdDone,
  wirdStreak, bestWirdStreak, pruneProgress, addDays,
  normalizeTasbih, tasbihTap, tasbihResetToday, tasbihProgress, tasbihToday, clampFont,
} from './logic.js'
import { ADHKAR } from '../sakina/adhkar.js'

describe('مجموعات أذكاري من نصوص سكينة', () => {
  it('الصباح والمساء من sabah_masa مع when، وبعد الصلاة وقبل النوم موجودة', () => {
    const sabah = groupItems('sabah'), masa = groupItems('masa')
    expect(sabah.length).toBeGreaterThan(10)
    expect(masa.length).toBeGreaterThan(10)
    expect(sabah.every((a) => a.cat === 'sabah_masa' && (!a.when || a.when === 'both' || a.when === 'morning'))).toBe(true)
    expect(masa.some((a) => a.when === 'evening')).toBe(true)
    expect(masa.some((a) => a.when === 'morning')).toBe(false)
    expect(groupItems('prayer').length).toBeGreaterThan(0)
    expect(groupItems('sleep').length).toBeGreaterThan(0)
    // لا نصوص مكررة: كل عنصر هو نفسه عنصر سكينة
    expect(sabah[0]).toBe(ADHKAR.find((a) => a.id === sabah[0].id))
  })
  it('المختارة بترتيب المفضلة وتتجاهل المجهول والمكرر', () => {
    const [a, b] = ADHKAR
    expect(groupItems('favorites', [b.id, 'nope', a.id, b.id]).map((x) => x.id)).toEqual([b.id, a.id])
    expect(groupItems('favorites', [])).toEqual([])
  })
  it('كل مجموعة لها علم سكينة المقابل ما عدا المختارة', () => {
    expect(GROUPS.filter((g) => g.sakinaLog).map((g) => g.id)).toEqual(['sabah', 'masa', 'prayer', 'sleep'])
  })
})

describe('تقدم المجموعة والعدّ', () => {
  const items = [{ id: 'a', count: 3 }, { id: 'b', count: 1 }]
  it('يحسب المنجز والنسبة والإتمام مع تقييد العدّ بالهدف', () => {
    expect(groupProgress(items, {})).toMatchObject({ doneItems: 0, pct: 0, complete: false })
    expect(groupProgress(items, { a: 99, b: 0 })).toMatchObject({ doneItems: 1, doneCounts: 3, totalCounts: 4, pct: 75, complete: false })
    expect(groupProgress(items, { a: 3, b: 1 }).complete).toBe(true)
    expect(groupProgress([], {}).complete).toBe(false)
  })
  it('increment لا يتجاوز الهدف ولا يعدّل الأصل', () => {
    const c = { a: 3 }
    expect(increment(c, items[0])).toEqual({ a: 3 })
    expect(increment({}, items[1])).toEqual({ b: 1 })
    expect(c).toEqual({ a: 3 })
  })
})

describe('مشاركة سكينة وسلسلة الورد', () => {
  it('mergeDone يدمج علمي القسمين بنفس المعنى', () => {
    const merged = mergeDone(
      { '2026-12-20': { sabah: true, favorites: true } },
      { '2026-12-20': { masa: true, fasted: true }, '2026-12-21': { sleep: true } },
    )
    expect(merged['2026-12-20']).toEqual({ sabah: true, favorites: true, masa: true })
    expect(merged['2026-12-21']).toEqual({ sleep: true })
    expect(isWirdDone(merged['2026-12-20'])).toBe(true)
  })
  it('السلسلة الحالية: اليوم الناقص لا يكسرها، والفجوة تكسرها', () => {
    const done = {
      '2026-12-18': { sabah: true, masa: true },
      '2026-12-19': { sabah: true, masa: true },
      '2026-12-20': { sabah: true, masa: true },
      '2026-12-21': { sabah: true },
    }
    expect(wirdStreak(done, '2026-12-21')).toBe(3) // اليوم لم يكتمل بعد
    expect(wirdStreak(done, '2026-12-22')).toBe(0) // أمس ناقص
    expect(wirdStreak({ ...done, '2026-12-21': { sabah: true, masa: true } }, '2026-12-21')).toBe(4)
    expect(bestWirdStreak(done)).toBe(3)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('pruneProgress يحتفظ بآخر 14 يومًا ويوم جديد يبدأ فارغًا', () => {
    const p = { '2026-12-01': { sabah: { h75: 1 } }, '2026-12-21': { sabah: { h75: 1 } } }
    expect(Object.keys(pruneProgress(p, '2026-12-21'))).toEqual(['2026-12-21'])
    expect(pruneProgress(p, '2026-12-22')['2026-12-22']).toBeUndefined()
  })
})

describe('المسبحة والهدف اليومي', () => {
  it('العدّ يزيد اليوم والكلي، ويوم جديد من صفر، والهدف يُدرك', () => {
    let t = normalizeTasbih({ goal: 3 })
    t = tasbihTap(tasbihTap(t, '2026-12-21'), '2026-12-21')
    expect(tasbihToday(t, '2026-12-21')).toBe(2)
    expect(tasbihToday(t, '2026-12-22')).toBe(0)
    t = tasbihTap(t, '2026-12-21')
    expect(tasbihProgress(t, '2026-12-21')).toMatchObject({ count: 3, pct: 100, reached: true })
    expect(t.total).toBe(3)
    t = tasbihResetToday(t, '2026-12-21')
    expect(tasbihToday(t, '2026-12-21')).toBe(0)
    expect(t.total).toBe(0)
  })
  it('normalizeTasbih يصلح القيم التالفة وclampFont يقيّد الحجم', () => {
    expect(normalizeTasbih({ goal: -5, days: { bad: 3, '2026-12-21': 2.7 } })).toMatchObject({ goal: 100, days: { '2026-12-21': 2 } })
    expect(clampFont(9)).toBe(1.6)
    expect(clampFont(0.1)).toBe(0.9)
    expect(clampFont(1.25)).toBe(1.3)
  })
})
