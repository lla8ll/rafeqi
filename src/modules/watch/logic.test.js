import { describe, it, expect } from 'vitest'
import { normalizeItem, nextEpisode, nextSeason, searchItems, summary, allLists, allTags } from './logic.js'

const item = (o = {}) => normalizeItem({ id: 'w1', title: 'مسلسل تجريبي', kind: 'series', addedAt: '2026-12-01', ...o })

describe('تتبع الحلقات لا يضيع', () => {
  it('الحلقة التالية تزيد وتبدأ المشاهدة', () => {
    const a = nextEpisode(item({ season: 2, episode: 5, status: 'want' }))
    expect(a).toMatchObject({ season: 2, episode: 6, status: 'watching' })
    expect(nextEpisode(a).episode).toBe(7)
  })
  it('موسم جديد يصفّر الحلقة', () => {
    expect(nextSeason(item({ season: 1, episode: 12 }))).toMatchObject({ season: 2, episode: 0 })
  })
  it('الفيلم بلا موسم وحلقة', () => {
    const f = normalizeItem({ title: 'فيلم', kind: 'film', season: 3, episode: 9 })
    expect(f.season).toBeNull()
    expect(nextEpisode(f).episode).toBeNull()
  })
})

describe('بحث وتصفية وملخص', () => {
  const list = [
    item({ id: 'a', title: 'دراما الشتاء', status: 'watching', tags: ['دراما'], list: 'سهرات' }),
    item({ id: 'b', title: 'فيلم صيف', kind: 'film', status: 'done', rating: 5, finishedAt: '2026-06-01', tags: ['كوميديا'] }),
    item({ id: 'c', title: 'وثائقي بحر', kind: 'film', status: 'want', rating: 0, list: 'سهرات' }),
    item({ id: 'd', title: 'فيلم قديم', kind: 'film', status: 'done', rating: 3, finishedAt: '2025-06-01' }),
  ]
  it('بحث وتصفية بالحالة والنوع والقائمة والوسم', () => {
    expect(searchItems(list, { query: 'شتاء' })).toHaveLength(1)
    expect(searchItems(list, { status: 'done' })).toHaveLength(2)
    expect(searchItems(list, { kind: 'series' })).toHaveLength(1)
    expect(searchItems(list, { list: 'سهرات' })).toHaveLength(2)
    expect(searchItems(list, { tag: 'كوميديا' })).toHaveLength(1)
    expect(searchItems(list)[0].id).toBe('a')
  })
  it('قوائم ووسوم مخصصة', () => {
    expect(allLists(list)).toEqual(['سهرات'])
    expect(allTags(list)).toEqual(['دراما', 'كوميديا'])
  })
  it('ملخص سنوي ومتوسط تقييم', () => {
    const s = summary(list, '2026-12-24')
    expect(s).toMatchObject({ total: 4, want: 1, watching: 1, done: 2, finishedThisYear: 1, avgRating: 4 })
  })
})
