import { describe, it, expect } from 'vitest'
import { addTombstone, pruneTombstones, tombstoneIds, TOMBSTONE_MAX_AGE_MS } from './fileTombstones.js'

describe('fileTombstones', () => {
  it('يضيف شاهدًا دون تكرار', () => {
    const list = addTombstone(addTombstone([], 'a', 100), 'a', 200)
    expect(list).toEqual([{ id: 'a', at: 200 }])
  })
  it('يتحمل قائمة تالفة', () => {
    expect(addTombstone(null, 'a', 1)).toEqual([{ id: 'a', at: 1 }])
    expect(pruneTombstones('x')).toEqual([])
  })
  it('يُبقي الحديث ويحذف الأقدم من المهلة', () => {
    const now = Date.now()
    const list = [{ id: 'old', at: now - TOMBSTONE_MAX_AGE_MS - 1000 }, { id: 'new', at: now - 10 }]
    expect([...tombstoneIds(list)]).toEqual(['new'])
  })
})
