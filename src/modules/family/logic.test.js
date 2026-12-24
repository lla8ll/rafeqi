import { describe, it, expect } from 'vitest'
import {
  normalizeMember, nextBirthday, upcomingBirthdays, searchMembers,
  widgetSummary, buildBirthdayOccasion, giftsOf,
} from './logic.js'

const member = (o = {}) => normalizeMember({ id: 'm1', name: 'سارة', relation: 'ابنة', birthDate: '2015-01-05', ...o })

describe('أعياد الميلاد', () => {
  it('الأقرب القادم مع العمر والعدّ', () => {
    expect(nextBirthday('2015-01-05', '2026-12-24')).toEqual({ date: '2027-01-05', daysLeft: 12, turningAge: 12 })
    expect(nextBirthday('2015-12-24', '2026-12-24').daysLeft).toBe(0)
  })
  it('29 فبراير يُقرب لـ28 في غير الكبيسة', () => {
    expect(nextBirthday('2016-02-29', '2027-01-01').date).toBe('2027-02-28')
    expect(nextBirthday('2016-02-29', '2028-01-01').date).toBe('2028-02-29')
  })
  it('القريبة فقط مرتبة', () => {
    const list = [member(), member({ id: 'm2', name: 'خالد', birthDate: '2010-06-01' })]
    const up = upcomingBirthdays(list, '2026-12-24', 30)
    expect(up).toHaveLength(1)
    expect(up[0].member.id).toBe('m1')
  })
})

describe('الخصوصية والبحث والهدايا', () => {
  it('ملخص الويدجت عدّادات مجردة بلا أسماء أو مقاسات أو ملاحظات', () => {
    const members = [member({ sizes: { clothes: 'M', shoes: '38' }, notes: 'حساسية مكسرات' })]
    const gifts = [{ id: 'g1', memberId: 'm1', title: 'كتاب', status: 'idea' }]
    const s = widgetSummary(members, gifts, '2026-12-24')
    expect(s).toEqual({ memberCount: 1, upcomingCount: 1, nearestDays: 12, readyGiftIdeas: 1 })
    const text = JSON.stringify(s)
    expect(text).not.toContain('سارة')
    expect(text).not.toContain('حساسية')
    expect(text).not.toContain('38')
  })
  it('بحث بالاسم والصلة', () => {
    const list = [member(), member({ id: 'm2', name: 'خالد', relation: 'ابن' })]
    expect(searchMembers(list, 'خالد')).toHaveLength(1)
    expect(searchMembers(list, 'ابنة')).toHaveLength(1)
    expect(searchMembers(list, '')).toHaveLength(2)
  })
  it('هدايا الفرد ومناسبة عيد ميلاده بمصدر ثابت', () => {
    const gifts = [
      { id: 'g1', memberId: 'm1', title: 'كتاب' },
      { id: 'g2', memberId: 'm2', title: 'لعبة' },
    ]
    expect(giftsOf(gifts, 'm1')).toHaveLength(1)
    expect(buildBirthdayOccasion(member())).toMatchObject({ yearly: true, source: 'family', sourceId: 'm1' })
    expect(buildBirthdayOccasion(member({ birthDate: '' }))).toBeNull()
  })
})
