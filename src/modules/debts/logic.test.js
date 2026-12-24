import { describe, it, expect } from 'vitest'
import {
  normalizeDebt, remaining, installmentSchedule, nextInstallment, nextDue,
  debtStatus, summary, dueAlerts, buildPaymentTx, paymentTxId,
} from './logic.js'

const debt = (o = {}) => normalizeDebt({
  id: 'd1', person: 'أبو فهد', direction: 'owedByMe', principal: 1200,
  date: '2026-01-10', remindDays: 3, ...o,
})
const pay = (amount, date = '2026-01-15', debtId = 'd1') => ({ id: `p${amount}-${date}`, debtId, amount, date })

describe('المتبقي والدفعات الجزئية', () => {
  it('يخصم الدفعات من الأصلي', () => {
    expect(remaining(debt(), [pay(300), pay(200)])).toEqual({ paid: 500, left: 700, overpaid: 0 })
  })
  it('لا ينزل المتبقي تحت صفر والفائض منفصل', () => {
    expect(remaining(debt(), [pay(1500)])).toEqual({ paid: 1500, left: 0, overpaid: 300 })
  })
  it('يتجاهل دفعات التزامات أخرى', () => {
    expect(remaining(debt(), [pay(300, '2026-01-15', 'other')]).left).toBe(1200)
  })
})

describe('جدول الأقساط', () => {
  it('أقساط شهرية بيوم استحقاق ثابت وآخر قسط يطابق الأصلي', () => {
    const d = debt({ principal: 1000, installments: { count: 3, amount: 333.33, dueDay: 15 } })
    const rows = installmentSchedule(d)
    expect(rows.map((r) => r.date)).toEqual(['2026-01-15', '2026-02-15', '2026-03-15'])
    expect(rows.map((r) => r.amount)).toEqual([333.33, 333.33, 333.34])
    expect(rows.reduce((s, r) => s + r.amount, 0)).toBeCloseTo(1000)
  })
  it('يقصّ يوم 31 لآخر الشهر القصير ثم يعود', () => {
    const d = debt({ date: '2026-01-05', installments: { count: 3, amount: 400, dueDay: 31 } })
    expect(installmentSchedule(d).map((r) => r.date)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31'])
  })
  it('يعبر نهاية السنة', () => {
    const d = debt({ date: '2026-11-10', installments: { count: 3, amount: 400, dueDay: 10 } })
    expect(installmentSchedule(d).map((r) => r.date)).toEqual(['2026-11-10', '2026-12-10', '2027-01-10'])
  })
  it('القسط القادم بعد تغطية جزئية', () => {
    const d = debt({ installments: { count: 4, amount: 300, dueDay: 15 } })
    expect(nextInstallment(d, [])).toMatchObject({ index: 1, date: '2026-01-15', leftInInstallment: 300 })
    expect(nextInstallment(d, [pay(300)])).toMatchObject({ index: 2, date: '2026-02-15' })
    expect(nextInstallment(d, [pay(450)])).toMatchObject({ index: 2, covered: 150, leftInInstallment: 150 })
    expect(nextInstallment(d, [pay(1200)])).toBeNull()
  })
})

describe('الحالة والتنبيه', () => {
  const d = debt({ dueDate: '2026-02-01' })
  it('قائم ثم قريب ثم متأخر ثم مسدد', () => {
    expect(debtStatus(d, [], '2026-01-20')).toBe('open')
    expect(debtStatus(d, [], '2026-01-30')).toBe('dueSoon')
    expect(debtStatus(d, [], '2026-02-02')).toBe('overdue')
    expect(debtStatus(d, [pay(1200)], '2026-02-02')).toBe('settled')
  })
  it('أقرب موعد من الأقساط قبل موعد السداد الواحد', () => {
    const di = debt({ dueDate: '2026-06-01', installments: { count: 4, amount: 300, dueDay: 15 } })
    expect(nextDue(di, [])).toMatchObject({ date: '2026-01-15', amount: 300, installment: 1, count: 4 })
  })
  it('تنبيهات داخل النافذة فقط وبوسم ثابت لكل موعد', () => {
    expect(dueAlerts([d], [], '2026-01-20')).toEqual([])
    const a = dueAlerts([d], [], '2026-01-31')
    expect(a).toHaveLength(1)
    expect(a[0].tag).toBe('d1:2026-02-01')
    expect(a[0].daysLeft).toBe(1)
  })
})

describe('الملخص والربط بحساباتي', () => {
  it('إجمالي ما لك وما عليك والصافي دون المسدد', () => {
    const debts = [
      debt({ id: 'a', direction: 'owedToMe', principal: 500 }),
      debt({ id: 'b', direction: 'owedByMe', principal: 1200 }),
      debt({ id: 'c', direction: 'owedByMe', principal: 100 }),
    ]
    const pays = [pay(200, '2026-01-15', 'b'), pay(100, '2026-01-15', 'c')]
    const s = summary(debts, pays, '2026-01-20')
    expect(s).toMatchObject({ owedToMe: 500, owedByMe: 1000, net: -500, openCount: 2 })
  })
  it('دفعة عليّ مصروف ودفعة لي دخل، بمعرّف ثابت لا يتكرر', () => {
    const p = { id: 'px', debtId: 'd1', amount: 300, date: '2026-01-15' }
    const tx = buildPaymentTx(debt(), p)
    expect(tx).toMatchObject({ id: paymentTxId('px'), type: 'expense', amount: 300, date: '2026-01-15' })
    expect(buildPaymentTx(debt({ direction: 'owedToMe' }), p).type).toBe('income')
    expect(buildPaymentTx(debt(), p).id).toBe(tx.id)
  })
})
