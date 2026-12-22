import { describe, it, expect } from 'vitest'
import {
  monthKey, shiftMonth, prevMonthKey, dueDateForPeriod, monthSummary, compareMonths,
  expenseByCategory, budgetStatus, budgetRows, recurringDue, recurringTransaction,
  filterTransactions, toCSV, donutSegments, DEFAULT_CATEGORIES,
} from './logic.js'

const tx = (o) => ({ id: Math.random().toString(36).slice(2), type: 'expense', amount: 0, categoryId: 'food', date: '2026-12-01', note: '', ...o })

describe('مفاتيح الأشهر', () => {
  it('monthKey وshiftMonth عبر حدود السنة', () => {
    expect(monthKey('2026-12-22')).toBe('2026-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(prevMonthKey('2026-12')).toBe('2026-11')
  })
})

describe('ملخص الشهر', () => {
  const txs = [
    tx({ type: 'income', amount: 5000, date: '2026-12-01' }),
    tx({ amount: 200.5, date: '2026-12-03' }),
    tx({ amount: 99.5, date: '2026-12-31' }),
    tx({ amount: 1000, date: '2026-11-15' }), // شهر آخر — لا يُحسب
    tx({ type: 'income', amount: 500, date: '2027-01-01' }),
  ]
  it('يجمع الدخل والمصروف والباقي لشهر واحد فقط', () => {
    expect(monthSummary(txs, '2026-12')).toEqual({ income: 5000, expense: 300, balance: 4700, count: 3 })
  })
  it('شهر فارغ يعطي أصفارًا', () => {
    expect(monthSummary(txs, '2026-10')).toEqual({ income: 0, expense: 0, balance: 0, count: 0 })
    expect(monthSummary([], '2026-12').balance).toBe(0)
  })
  it('باقٍ سالب عند تجاوز المصروف الدخل', () => {
    expect(monthSummary([tx({ amount: 50 })], '2026-12').balance).toBe(-50)
  })
})

describe('مقارنة الشهر الماضي', () => {
  it('فروق ونسب صحيحة', () => {
    const txs = [
      tx({ amount: 1500, date: '2026-12-05' }),
      tx({ amount: 1000, date: '2026-11-05' }),
      tx({ type: 'income', amount: 6000, date: '2026-12-01' }),
      tx({ type: 'income', amount: 5000, date: '2026-11-01' }),
    ]
    const c = compareMonths(txs, '2026-12')
    expect(c.expenseDelta).toBe(500)
    expect(c.expenseDeltaPct).toBe(50)
    expect(c.incomeDelta).toBe(1000)
    expect(c.incomeDeltaPct).toBe(20)
    expect(c.previous.expense).toBe(1000)
  })
  it('النسبة null إن لم يكن في الماضي شيء (لا قسمة على صفر)', () => {
    const c = compareMonths([tx({ amount: 100 })], '2026-12')
    expect(c.expenseDeltaPct).toBeNull()
    expect(c.expenseDelta).toBe(100)
  })
})

describe('تجميع التصنيفات', () => {
  it('يجمع المصروف فقط مرتّبًا مع الحصص', () => {
    const txs = [
      tx({ amount: 300, categoryId: 'food' }),
      tx({ amount: 100, categoryId: 'food', date: '2026-12-02' }),
      tx({ amount: 600, categoryId: 'housing' }),
      tx({ type: 'income', amount: 9999, categoryId: 'food' }), // دخل — لا يدخل
      tx({ amount: 50, categoryId: 'food', date: '2026-11-02' }), // شهر آخر
    ]
    const rows = expenseByCategory(txs, '2026-12')
    expect(rows.map((r) => r.categoryId)).toEqual(['housing', 'food'])
    expect(rows[1].total).toBe(400)
    expect(rows[0].share).toBeCloseTo(0.6)
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1)
  })
  it('فارغ بلا مصروفات', () => {
    expect(expenseByCategory([], '2026-12')).toEqual([])
  })
})

describe('حالة الميزانية 80/100', () => {
  it('أقل من 80٪ جيد، عند 80٪ تنبيه، عند 100٪ تجاوز', () => {
    expect(budgetStatus(799, 1000).level).toBe('ok')
    expect(budgetStatus(800, 1000).level).toBe('warn')
    expect(budgetStatus(999, 1000).level).toBe('warn')
    expect(budgetStatus(1000, 1000).level).toBe('over')
    expect(budgetStatus(1200, 1000)).toMatchObject({ level: 'over', pct: 120, remaining: -200 })
  })
  it('بلا ميزانية = none', () => {
    expect(budgetStatus(500, 0).level).toBe('none')
    expect(budgetStatus(500, undefined).level).toBe('none')
  })
  it('budgetRows تشمل تصنيفًا لم يُصرف عليه وترتّب بالأقرب للتجاوز', () => {
    const txs = [tx({ amount: 900, categoryId: 'food' }), tx({ amount: 100, categoryId: 'transport' })]
    const rows = budgetRows(txs, '2026-12', { food: 1000, transport: 1000, health: 500, fun: 0 })
    expect(rows.map((r) => r.categoryId)).toEqual(['food', 'transport', 'health'])
    expect(rows[0].level).toBe('warn')
    expect(rows[2]).toMatchObject({ spent: 0, level: 'ok', remaining: 500 })
  })
})

describe('المعاملات المتكررة', () => {
  const rec = { id: 'r1', type: 'expense', amount: 1500, categoryId: 'housing', note: 'إيجار', dayOfMonth: 31, startMonth: '2026-01', skipped: [], active: true }

  it('يوم 31 يُقصّ لآخر يوم في الشهر القصير', () => {
    expect(dueDateForPeriod(31, '2026-02')).toBe('2026-02-28')
    expect(dueDateForPeriod(31, '2024-02')).toBe('2024-02-29') // سنة كبيسة
    expect(dueDateForPeriod(31, '2026-04')).toBe('2026-04-30')
    expect(dueDateForPeriod(31, '2026-01')).toBe('2026-01-31')
    expect(dueDateForPeriod(1, '2026-02')).toBe('2026-02-01')
  })

  it('تولّد المستحق حتى اليوم فقط، لا المستقبل', () => {
    const due = recurringDue({ ...rec, dayOfMonth: 15, startMonth: '2026-10' }, '2026-12-14', [])
    expect(due.map((d) => d.period)).toEqual(['2026-10', '2026-11'])
    const due2 = recurringDue({ ...rec, dayOfMonth: 15, startMonth: '2026-10' }, '2026-12-15', [])
    expect(due2.map((d) => d.date)).toEqual(['2026-10-15', '2026-11-15', '2026-12-15'])
  })

  it('لا تكرار لفترة وُلّدت من قبل', () => {
    const existing = [recurringTransaction(rec, '2026-01', '2026-01-31')]
    const due = recurringDue(rec, '2026-03-31', existing)
    expect(due.map((d) => d.period)).toEqual(['2026-02', '2026-03'])
    expect(due[0].date).toBe('2026-02-28')
    // وبعد توليد الكل لا يبقى شيء
    const all = [...existing, ...due.map((d) => recurringTransaction(rec, d.period, d.date))]
    expect(recurringDue(rec, '2026-03-31', all)).toEqual([])
  })

  it('التخطي يمنع توليد ذلك الشهر فقط', () => {
    const due = recurringDue({ ...rec, skipped: ['2026-02'] }, '2026-03-31', [])
    expect(due.map((d) => d.period)).toEqual(['2026-01', '2026-03'])
  })

  it('لا توليد قبل شهر البداية ولا إن عُطّلت', () => {
    expect(recurringDue({ ...rec, startMonth: '2027-01' }, '2026-12-31', [])).toEqual([])
    expect(recurringDue({ ...rec, active: false }, '2026-12-31', [])).toEqual([])
  })

  it('معرّف المعاملة المولّدة حتمي (لمنع التكرار بالمزامنة)', () => {
    expect(recurringTransaction(rec, '2026-02', '2026-02-28').id).toBe('rec-r1-2026-02')
  })
})

describe('البحث والتصفية', () => {
  const txs = [
    tx({ id: 'a', amount: 50, categoryId: 'food', date: '2026-12-01', note: 'قهوة' }),
    tx({ id: 'b', amount: 500, categoryId: 'housing', date: '2026-12-05', note: 'إيجار' }),
    tx({ id: 'c', type: 'income', amount: 5000, categoryId: 'other', date: '2026-12-02', note: 'راتب' }),
    tx({ id: 'd', amount: 80, categoryId: 'food', date: '2026-11-20', note: 'مطعم' }),
  ]
  it('بالنص والتصنيف والنوع', () => {
    expect(filterTransactions(txs, { query: 'قهوة' }, DEFAULT_CATEGORIES).map((t) => t.id)).toEqual(['a'])
    expect(filterTransactions(txs, { query: 'طعام' }, DEFAULT_CATEGORIES).map((t) => t.id)).toEqual(['a', 'd'])
    expect(filterTransactions(txs, { categoryId: 'food' }).map((t) => t.id)).toEqual(['a', 'd'])
    expect(filterTransactions(txs, { type: 'income' }).map((t) => t.id)).toEqual(['c'])
  })
  it('بالتاريخ والمبلغ، والأحدث أولًا', () => {
    expect(filterTransactions(txs, { from: '2026-12-01', to: '2026-12-31' }).map((t) => t.id)).toEqual(['b', 'c', 'a'])
    expect(filterTransactions(txs, { min: 100, max: 1000 }).map((t) => t.id)).toEqual(['b'])
    expect(filterTransactions(txs, { min: '60' }).map((t) => t.id)).toEqual(['b', 'c', 'd'])
  })
})

describe('تصدير CSV', () => {
  it('ترويسة وصفوف مرتبة بالتاريخ مع BOM', () => {
    const csv = toCSV([
      tx({ amount: 50, date: '2026-12-02', note: 'قهوة' }),
      tx({ type: 'income', amount: 5000, categoryId: 'other', date: '2026-12-01', note: 'راتب' }),
    ], DEFAULT_CATEGORIES, 'SAR')
    expect(csv.startsWith('\uFEFF')).toBe(true)
    const lines = csv.trim().split('\r\n')
    expect(lines[0]).toBe('التاريخ,النوع,التصنيف,المبلغ,العملة,ملاحظة')
    expect(lines[1]).toBe('2026-12-01,دخل,أخرى,5000.00,SAR,راتب')
    expect(lines[2]).toBe('2026-12-02,مصروف,طعام,50.00,SAR,قهوة')
  })
  it('يهرب الفواصل وعلامات الاقتباس والأسطر في الملاحظة', () => {
    const csv = toCSV([tx({ amount: 10, note: 'قال "مرحبا", ثم\nذهب' })], DEFAULT_CATEGORIES)
    expect(csv).toContain('"قال ""مرحبا"", ثم\nذهب"')
  })
  it('تصنيف محذوف يظهر «أخرى»', () => {
    expect(toCSV([tx({ amount: 10, categoryId: 'gone' })], DEFAULT_CATEGORIES)).toContain('أخرى')
  })
})

describe('مقاطع الرسم الدائري', () => {
  it('بدايات ونهايات متصلة مجموعها 1', () => {
    const segs = donutSegments([{ categoryId: 'a', share: 0.6 }, { categoryId: 'b', share: 0.4 }])
    expect(segs[0]).toMatchObject({ start: 0, end: 0.6 })
    expect(segs[1].start).toBeCloseTo(0.6)
    expect(segs[1].end).toBeCloseTo(1)
  })
})
