import { describe, it, expect } from 'vitest'
import {
  normalizeItem, addMonthsISO, warrantyStatus, serviceStatus, advanceService,
  summary, buildServiceTx, logsOf,
} from './logic.js'

const item = (o = {}) => normalizeItem({ id: 'i1', name: 'مكيف المجلس', room: 'المجلس', ...o })

describe('تواريخ الصيانة والضمان', () => {
  it('إضافة أشهر تقصّ لآخر الشهر القصير', () => {
    expect(addMonthsISO('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonthsISO('2026-01-15', 6)).toBe('2026-07-15')
    expect(addMonthsISO('2026-12-15', 2)).toBe('2027-02-15')
  })
  it('حالات الضمان بحدودها', () => {
    const today = '2026-12-24'
    expect(warrantyStatus(item(), today).status).toBe('none')
    expect(warrantyStatus(item({ warrantyUntil: '2027-06-01' }), today).status).toBe('active')
    expect(warrantyStatus(item({ warrantyUntil: '2027-01-10' }), today).status).toBe('expiring')
    expect(warrantyStatus(item({ warrantyUntil: '2026-12-24' }), today).status).toBe('expiring')
    expect(warrantyStatus(item({ warrantyUntil: '2026-12-23' }), today).status).toBe('expired')
  })
  it('حالات الصيانة بحدودها', () => {
    const today = '2026-12-24'
    expect(serviceStatus(item(), today).status).toBe('none')
    expect(serviceStatus(item({ nextService: '2026-12-20' }), today).status).toBe('overdue')
    expect(serviceStatus(item({ nextService: '2027-01-05' }), today).status).toBe('dueSoon')
    expect(serviceStatus(item({ nextService: '2027-03-01' }), today).status).toBe('scheduled')
  })
  it('تنفيذ الصيانة يقدّم الموعد بالدورة', () => {
    expect(advanceService(item({ serviceEveryMonths: 6 }), '2026-12-24')).toBe('2027-06-24')
    expect(advanceService(item(), '2026-12-24')).toBe('')
  })
})

describe('الملخص والسجل', () => {
  it('يجمع التنبيهات وأقرب موعد وكلفة الصيانة', () => {
    const items = [
      item({ id: 'a', warrantyUntil: '2027-01-05', nextService: '2026-12-20' }),
      item({ id: 'b', name: 'سخان', warrantyUntil: '2026-01-01', nextService: '2027-02-01' }),
    ]
    const logs = [
      { id: 'l1', itemId: 'a', date: '2026-06-01', cost: 150 },
      { id: 'l2', itemId: 'b', date: '2026-07-01', cost: 200 },
    ]
    const s = summary(items, logs, '2026-12-24')
    expect(s).toMatchObject({ count: 2, expiring: 1, expired: 1, serviceOverdue: 1, totalServiceCost: 350 })
    expect(s.next).toMatchObject({ kind: 'service', date: '2026-12-20' })
    expect(logsOf(logs, 'a')).toHaveLength(1)
  })
  it('معاملة حساباتي بمعرّف ثابت', () => {
    const tx = buildServiceTx(item(), { id: 'l9', itemId: 'i1', date: '2026-12-24', cost: 300, note: 'فلاتر' })
    expect(tx).toMatchObject({ id: 'homecare-l9', type: 'expense', amount: 300 })
    expect(tx.note).toContain('مكيف المجلس')
  })
})
