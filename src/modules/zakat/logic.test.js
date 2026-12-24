import { describe, it, expect } from 'vitest'
import { calculate, goldValue, nisab, charitySummary, buildCharityTx, buildHawlOccasion } from './logic.js'

describe('حاسبة الزكاة', () => {
  it('النصاب 85 غرامًا بسعر عيار 24 المدخل', () => {
    expect(nisab({ goldPrice24: 300 })).toBe(25500)
  })
  it('قيمة الذهب تراعي العيار', () => {
    expect(goldValue({ goldGrams: 100, goldKarat: 21, goldPrice24: 240 })).toBe(21000)
    expect(goldValue({ goldGrams: 10, goldKarat: 24, goldPrice24: 300 })).toBe(3000)
  })
  it('مثال موثق: 100 ألف نقدًا وسعر ذهب 300 ⇒ الزكاة 2500', () => {
    const r = calculate({ cash: 100000, goldPrice24: 300 })
    expect(r.zakatable).toBe(100000)
    expect(r.reachedNisab).toBe(true)
    expect(r.zakat).toBe(2500)
  })
  it('دون النصاب لا زكاة', () => {
    const r = calculate({ cash: 20000, goldPrice24: 300 })
    expect(r.reachedNisab).toBe(false)
    expect(r.zakat).toBe(0)
  })
  it('عند النصاب تمامًا تجب', () => {
    expect(calculate({ cash: 25500, goldPrice24: 300 }).zakat).toBe(637.5)
  })
  it('خصم الديون اختياري ولا ينزل بالمجموع تحت صفر', () => {
    const base = { cash: 50000, debts: 10000, goldPrice24: 300 }
    expect(calculate(base).zakatable).toBe(40000)
    expect(calculate({ ...base, deductDebts: false }).zakatable).toBe(50000)
    expect(calculate({ cash: 1000, debts: 99999, goldPrice24: 300 }).zakatable).toBe(0)
  })
  it('يجمع البنود كلها بتفصيل', () => {
    const r = calculate({ cash: 10000, savings: 20000, goldGrams: 50, goldKarat: 24, goldPrice24: 300, silverGrams: 100, silverPrice: 4, tradeGoods: 5000 })
    expect(r.gross).toBe(50400)
    expect(r.lines).toHaveLength(5)
    expect(r.zakat).toBe(1260)
  })
  it('بلا سعر ذهب لا نصاب ولا نتيجة مضللة', () => {
    const r = calculate({ cash: 100000 })
    expect(r.missingPrice).toBe(true)
    expect(r.zakat).toBe(0)
  })
})

describe('سجل الصدقات', () => {
  const logs = [
    { id: 'a', amount: 100, date: '2026-01-05', label: 'جمعية' },
    { id: 'b', amount: 250, date: '2026-06-01' },
    { id: 'c', amount: 50, date: '2025-12-01' },
  ]
  it('ملخص سنوي وإجمالي', () => {
    const s = charitySummary(logs, '2026-12-24')
    expect(s.yearTotal).toBe(350)
    expect(s.total).toBe(400)
    expect(s.list[0].id).toBe('b')
  })
  it('معاملة حساباتي بمعرّف ثابت', () => {
    expect(buildCharityTx(logs[0]).id).toBe('charity-a')
    expect(buildCharityTx(logs[0]).type).toBe('expense')
  })
  it('مناسبة الحولان هجرية سنوية بمصدر ثابت', () => {
    const o = buildHawlOccasion('2026-03-01')
    expect(o).toMatchObject({ calendar: 'hijri', yearly: true, source: 'zakat', sourceId: 'hawl' })
    expect(buildHawlOccasion('')).toBeNull()
  })
})
