import { describe, it, expect } from 'vitest'
import {
  normalizeSub, paymentMethodError, cycleLabel, monthlyEquivalent, yearlyEquivalent,
  advanceRenewal, daysUntil, dueState, upcoming, summary, dueAlerts,
  renewalTxId, buildRenewalTx, applyRenewal,
} from './logic.js'

const sub = (o = {}) => normalizeSub({
  id: 'a', service: 'نتفليكس', amount: 45, cycleUnit: 'month', cycleCount: 1,
  nextRenewal: '2026-01-15', status: 'active', remindDays: 3, ...o,
})

describe('الكلفة المكافئة', () => {
  it('شهري كما هو، وسنوي ÷١٢، وربع سنوي ÷٣', () => {
    expect(monthlyEquivalent(sub())).toBe(45)
    expect(monthlyEquivalent(sub({ amount: 240, cycleCount: 12 }))).toBe(20)
    expect(monthlyEquivalent(sub({ amount: 90, cycleCount: 3 }))).toBe(30)
    expect(yearlyEquivalent(sub({ amount: 240, cycleCount: 12 }))).toBe(240)
  })
  it('دورة مخصصة بالأيام على متوسط الشهر', () => {
    // كل ٣٠ يومًا بمبلغ 30 ≈ شهريًا 30.44
    expect(monthlyEquivalent(sub({ amount: 30, cycleUnit: 'day', cycleCount: 30 }))).toBe(30.44)
    expect(monthlyEquivalent(sub({ amount: 70, cycleUnit: 'day', cycleCount: 7 }))).toBe(304.38)
  })
  it('الملخص للنشطة فقط ويستبعد الموقوف والملغي', () => {
    const list = [sub(), sub({ id: 'b', amount: 240, cycleCount: 12 }),
      sub({ id: 'c', amount: 100, status: 'paused' }), sub({ id: 'd', amount: 100, status: 'cancelled' })]
    const s = summary(list, '2026-01-01')
    expect(s.monthly).toBe(65)
    expect(s.yearly).toBe(780)
    expect(s.activeCount).toBe(2)
    expect(s.pausedCount).toBe(1)
    expect(s.cancelledCount).toBe(1)
  })
})

describe('تقديم تاريخ التجديد', () => {
  it('شهري عادي وعبر نهاية السنة', () => {
    expect(advanceRenewal(sub())).toBe('2026-02-15')
    expect(advanceRenewal(sub({ nextRenewal: '2026-12-15' }))).toBe('2027-01-15')
    expect(advanceRenewal(sub({ nextRenewal: '2026-11-30', cycleCount: 3, anchorDay: 30 }))).toBe('2027-02-28')
  })
  it('نهاية الشهر: ٣١ يناير ← ٢٨ فبراير ← يعود ٣١ مارس بيوم الارتكاز', () => {
    const jan = sub({ nextRenewal: '2026-01-31', anchorDay: 31 })
    const feb = advanceRenewal(jan)
    expect(feb).toBe('2026-02-28')
    expect(advanceRenewal({ ...jan, nextRenewal: feb })).toBe('2026-03-31')
  })
  it('سنة كبيسة: ٢٩ فبراير سنويًا ← ٢٨ ثم يعود ٢٩ في الكبيسة التالية', () => {
    const leap = sub({ nextRenewal: '2024-02-29', cycleCount: 12, anchorDay: 29 })
    expect(advanceRenewal(leap)).toBe('2025-02-28')
    expect(advanceRenewal({ ...leap, nextRenewal: '2027-02-28' })).toBe('2028-02-29')
    expect(advanceRenewal(sub({ nextRenewal: '2028-01-31', anchorDay: 31 }))).toBe('2028-02-29')
  })
  it('دورة بالأيام تعبر الشهر والسنة', () => {
    expect(advanceRenewal(sub({ cycleUnit: 'day', cycleCount: 30, nextRenewal: '2026-01-20' }))).toBe('2026-02-19')
    expect(advanceRenewal(sub({ cycleUnit: 'day', cycleCount: 7, nextRenewal: '2026-12-28' }))).toBe('2027-01-04')
  })
})

describe('الحالة والتنبيه', () => {
  it('أيام متبقية وحالات الاستحقاق', () => {
    expect(daysUntil(sub(), '2026-01-12')).toBe(3)
    expect(dueState(sub(), '2026-01-12')).toBe('soon')
    expect(dueState(sub(), '2026-01-11')).toBe('ok')
    expect(dueState(sub(), '2026-01-15')).toBe('today')
    expect(dueState(sub(), '2026-01-16')).toBe('overdue')
    expect(dueState(sub({ status: 'paused' }), '2026-01-16')).toBe('inactive')
  })
  it('أقرب التجديدات نشطة ومرتبة فقط', () => {
    const list = [sub({ id: 'x', nextRenewal: '2026-03-01' }), sub({ id: 'y', nextRenewal: '2026-01-20' }),
      sub({ id: 'z', nextRenewal: '2026-01-10', status: 'cancelled' })]
    expect(upcoming(list, '2026-01-01').map((s) => s.id)).toEqual(['y', 'x'])
  })
  it('تنبيهات داخل النافذة أو متأخرة، بوسم حتمي لكل دورة', () => {
    const list = [sub(), sub({ id: 'b', nextRenewal: '2026-02-01' }), sub({ id: 'c', nextRenewal: '2026-01-01', status: 'paused' })]
    const alerts = dueAlerts(list, '2026-01-13')
    expect(alerts.map((a) => a.tag)).toEqual(['sub-a-2026-01-15'])
    expect(dueAlerts(list, '2026-01-20')[0].daysLeft).toBe(-5)
  })
})

describe('وسيلة الدفع الوصفية — لا أرقام حساسة', () => {
  it('يقبل الوصف وآخر أربعة أرقام', () => {
    expect(paymentMethodError('بطاقة الراجحي')).toBeNull()
    expect(paymentMethodError('Apple Pay')).toBeNull()
    expect(paymentMethodError('تنتهي 1234')).toBeNull()
    expect(paymentMethodError('')).toBeNull()
  })
  it('يمنع رقم بطاقة أو آيبان بكل الصيغ', () => {
    expect(paymentMethodError('4111111111111111')).toBeTruthy()
    expect(paymentMethodError('4111 1111 1111 1111')).toBeTruthy()
    expect(paymentMethodError('4111-1111-1111')).toBeTruthy()
    expect(paymentMethodError('SA0380000000608010167519')).toBeTruthy()
    expect(paymentMethodError('٤١١١١١١١١١١١١١١١')).toBeTruthy()
  })
})

describe('التجديد والتسجيل في حساباتي', () => {
  it('معاملة مصروف بمعرّف حتمي وعلامة subscriptionId', () => {
    const tx = buildRenewalTx(sub({ categoryId: 'fun' }))
    expect(tx).toMatchObject({
      id: 'sub-a-2026-01-15', type: 'expense', amount: 45, categoryId: 'fun',
      date: '2026-01-15', subscriptionId: 'a', period: '2026-01-15',
    })
    expect(renewalTxId('a', '2026-01-15')).toBe(tx.id)
  })
  it('تأكيد التجديد يسجل مرة ويقدّم التاريخ، والتكرار لا يضاعف المصروف', () => {
    const first = applyRenewal(sub(), [])
    expect(first.tx.id).toBe('sub-a-2026-01-15')
    expect(first.alreadyRecorded).toBe(false)
    expect(first.nextSub.nextRenewal).toBe('2026-02-15')
    // نفس الدورة مرة أخرى (ضغطة مزدوجة/استعادة): لا معاملة جديدة لكن التاريخ يتقدم
    const again = applyRenewal(sub(), [first.tx])
    expect(again.tx).toBeNull()
    expect(again.alreadyRecorded).toBe(true)
    expect(again.nextSub.nextRenewal).toBe('2026-02-15')
    // الدورة التالية معاملة جديدة بمعرّف مختلف
    const next = applyRenewal(first.nextSub, [first.tx])
    expect(next.tx.id).toBe('sub-a-2026-02-15')
  })
  it('وصف الدورة', () => {
    expect(cycleLabel(sub())).toBe('شهري')
    expect(cycleLabel(sub({ cycleCount: 12 }))).toBe('سنوي')
    expect(cycleLabel(sub({ cycleUnit: 'day', cycleCount: 45 }))).toBe('كل 45 يومًا')
  })
})
