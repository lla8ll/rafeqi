import { describe, it, expect } from 'vitest'
import {
  TEMPLATES, instantiateTemplate, duplicateList, readiness, listToText, groupItems, summary,
} from './logic.js'

let n = 0
const uid = () => `id-${++n}`

describe('القوالب والنسخ', () => {
  it('خمسة قوالب جاهزة بعناصر ومجموعات', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(['travel', 'umrah', 'work', 'car', 'visit'])
    for (const t of TEMPLATES) expect(t.items.length).toBeGreaterThan(5)
  })
  it('نسخ القالب يعطي عناصر جديدة غير مؤشرة ولا يعدل الأصل', () => {
    const a = instantiateTemplate('travel', uid)
    const b = instantiateTemplate('travel', uid)
    expect(a.list.id).not.toBe(b.list.id)
    expect(a.items.every((i) => !i.done && i.listId === a.list.id)).toBe(true)
    a.items[0].done = true
    expect(b.items[0].done).toBe(false)
    expect(instantiateTemplate('nope', uid)).toBeNull()
  })
  it('نسخ قائمة يصفّر التأشير ويحتفظ بالعناصر', () => {
    const list = { id: 'L1', title: 'رحلة الرياض', templateId: 'travel' }
    const items = [
      { id: 'i1', listId: 'L1', label: 'جواز', group: 'وثائق', done: true },
      { id: 'i2', listId: 'L1', label: 'شاحن', group: 'إلكترونيات', done: true },
      { id: 'i3', listId: 'XX', label: 'غيرها', group: 'أخرى', done: false },
    ]
    const copy = duplicateList(list, items, uid)
    expect(copy.items).toHaveLength(2)
    expect(copy.items.every((i) => !i.done)).toBe(true)
    expect(items[0].done).toBe(true)
  })
})

describe('الجاهزية والنص', () => {
  const list = { id: 'L1', title: 'عمرة', date: '2027-01-10' }
  const items = [
    { id: 'i1', listId: 'L1', label: 'إحرام', group: 'ملابس', done: true },
    { id: 'i2', listId: 'L1', label: 'تصريح', group: 'وثائق', done: false },
    { id: 'i3', listId: 'L1', label: 'شاحن', group: 'إلكترونيات', done: true },
  ]
  it('نسبة الجاهزية صحيحة', () => {
    expect(readiness(items, 'L1')).toEqual({ done: 2, total: 3, pct: 67, complete: false })
    expect(readiness([], 'L1')).toEqual({ done: 0, total: 0, pct: 0, complete: false })
    expect(readiness(items.map((i) => ({ ...i, done: true })), 'L1').complete).toBe(true)
  })
  it('تجميع بالمجموعات ونص مشاركة', () => {
    expect(groupItems(items).map((g) => g.group)).toEqual(['وثائق', 'ملابس', 'إلكترونيات'])
    const text = listToText(list, items)
    expect(text).toContain('قائمة تجهيز: عمرة')
    expect(text).toContain('☑ إحرام')
    expect(text).toContain('☐ تصريح')
  })
  it('ملخص القوائم النشطة وأقربها', () => {
    const s = summary([list, { id: 'L2', title: 'دوام' }], items)
    expect(s).toMatchObject({ count: 2, activeCount: 2 })
    expect(s.nearest.id).toBe('L1')
  })
})
