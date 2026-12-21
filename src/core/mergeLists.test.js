import { describe, it, expect } from 'vitest'
import { mergeLists, recordDeletedItems } from './mergeLists.js'

const item = (id, title, updatedAt) => ({ id, title, createdAt: '2026-01-01T00:00:00Z', updatedAt })

describe('mergeLists', () => {
  it('تعديلان على عنصرين مختلفين يبقيان معًا', () => {
    const local = [item('a', 'محلي أ', '2026-01-02T00:00:00Z'), item('b', 'ب', '2026-01-01T00:00:00Z')]
    const remote = [item('a', 'أ', '2026-01-01T00:00:00Z'), item('b', 'بعيد ب', '2026-01-03T00:00:00Z')]
    const merged = mergeLists(local, remote)
    expect(merged.find((x) => x.id === 'a').title).toBe('محلي أ')
    expect(merged.find((x) => x.id === 'b').title).toBe('بعيد ب')
  })

  it('عنصر جديد من أي جهة يبقى، والمحذوف بشاهد لا يعود', () => {
    const local = [item('new-local', 'جديد', '2026-01-02T00:00:00Z')]
    const remote = [item('gone', 'محذوف', '2026-01-01T00:00:00Z'), item('new-remote', 'جديد بعيد', '2026-01-02T00:00:00Z')]
    const merged = mergeLists(local, remote, { tombstones: [{ id: 'gone', at: Date.parse('2026-01-03T00:00:00Z') }] })
    expect(merged.map((x) => x.id).sort()).toEqual(['new-local', 'new-remote'])
  })

  it('تعارض على العنصر نفسه: الأحدث يفوز والخاسر يُسجَّل', () => {
    const conflicts = []
    const merged = mergeLists(
      [item('a', 'محلي أحدث', '2026-01-05T00:00:00Z')],
      [item('a', 'بعيد أقدم', '2026-01-02T00:00:00Z')],
      { onConflict: (c) => conflicts.push(c) },
    )
    expect(merged[0].title).toBe('محلي أحدث')
    expect(conflicts[0].loser.title).toBe('بعيد أقدم')
  })
})

describe('recordDeletedItems', () => {
  it('يسجّل العناصر المحذوفة فقط', () => {
    const out = recordDeletedItems({}, 'rafeqi:agenda:tasks', [{ id: 'a' }, { id: 'b' }], [{ id: 'a' }], 123)
    expect(out['rafeqi:agenda:tasks']).toEqual([{ id: 'b', at: 123 }])
  })
})
