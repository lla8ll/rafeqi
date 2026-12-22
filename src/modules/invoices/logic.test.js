import { describe, it, expect } from 'vitest'
import {
  calcTotals, lineTotalHalalas, effectiveStatus, formatNumber, allocateNumber,
  quoteToInvoice, filterDocs, summarize, financeIncomeTx, isRecordedInFinance, validateDoc,
} from './logic.js'

const doc = (over = {}) => ({
  id: 'd1', type: 'invoice', number: 'INV-0001', seq: 1, status: 'draft',
  client: { name: 'شركة النور' },
  items: [{ id: 'i1', description: 'تصميم', qty: 2, price: 500 }],
  discountType: 'none', discountValue: 0, vatRate: 15,
  issueDate: '2026-12-01', dueDate: '2026-12-15', ...over,
})

describe('calcTotals', () => {
  it('ضريبة 15٪ افتراضيًا على المجموع', () => {
    const t = calcTotals(doc())
    expect(t).toMatchObject({ subtotal: 1000, discount: 0, taxable: 1000, vat: 150, total: 1150 })
  })

  it('خصم نسبة قبل الضريبة', () => {
    const t = calcTotals(doc({ discountType: 'percent', discountValue: 10 }))
    // 1000 - 100 = 900 خاضع، ضريبة 135، إجمالي 1035
    expect(t).toMatchObject({ discount: 100, taxable: 900, vat: 135, total: 1035 })
  })

  it('خصم مبلغ قبل الضريبة ولا يتجاوز المجموع', () => {
    expect(calcTotals(doc({ discountType: 'amount', discountValue: 200 })))
      .toMatchObject({ discount: 200, taxable: 800, vat: 120, total: 920 })
    expect(calcTotals(doc({ discountType: 'amount', discountValue: 99999 })))
      .toMatchObject({ discount: 1000, taxable: 0, vat: 0, total: 0 })
  })

  it('بنود عشرية وتقريب هللات لكل بند', () => {
    // 2.5 × 33.33 = 83.325 ← 83.33 ؛ 0.5 × 10.01 = 5.005 ← 5.01 (نصف لأعلى)
    const t = calcTotals(doc({
      items: [
        { id: 'a', description: 'ساعات', qty: 2.5, price: 33.33 },
        { id: 'b', description: 'نصف', qty: 0.5, price: 10.01 },
      ],
      vatRate: 0,
    }))
    expect(t.subtotal).toBe(88.34)
    expect(t.total).toBe(88.34)
  })

  it('تقريب الضريبة للهللة', () => {
    // خاضع 88.34 × 15٪ = 13.251 ← 13.25
    const t = calcTotals(doc({ items: [{ id: 'a', description: 'x', qty: 1, price: 88.34 }] }))
    expect(t.vat).toBe(13.25)
    expect(t.total).toBe(101.59)
  })

  it('نسبة ضريبة قابلة للتعديل وصفر', () => {
    expect(calcTotals(doc({ vatRate: 5 })).vat).toBe(50)
    expect(calcTotals(doc({ vatRate: 0 })).total).toBe(1000)
    expect(calcTotals(doc({ vatRate: undefined })).vatRate).toBe(15)
  })

  it('lineTotalHalalas يتجاهل السالب', () => {
    expect(lineTotalHalalas({ qty: -2, price: 100 })).toBe(0)
    expect(lineTotalHalalas({ qty: 3, price: 0.1 })).toBe(30)
  })
})

describe('الترقيم المتسلسل', () => {
  it('تنسيق INV/QUO', () => {
    expect(formatNumber('invoice', 1)).toBe('INV-0001')
    expect(formatNumber('quote', 42)).toBe('QUO-0042')
    expect(formatNumber('invoice', 12345)).toBe('INV-12345')
  })

  it('لا يتكرر الرقم عند الحذف (العدّاد لا يتراجع)', () => {
    let counters = {}
    const a = allocateNumber(counters, 'invoice', []); counters = a.counters
    const b = allocateNumber(counters, 'invoice', []); counters = b.counters
    expect([a.number, b.number]).toEqual(['INV-0001', 'INV-0002'])
    // حُذفت INV-0002 من القائمة — التالي 0003 لا 0002
    const c = allocateNumber(counters, 'invoice', [{ type: 'invoice', seq: 1 }])
    expect(c.number).toBe('INV-0003')
  })

  it('عدّادان مستقلان للفواتير والعروض، واشتقاق من الموجود عند فقد العدّاد', () => {
    const docs = [{ type: 'invoice', seq: 7 }, { type: 'quote', seq: 3 }]
    expect(allocateNumber({}, 'invoice', docs).number).toBe('INV-0008')
    expect(allocateNumber({}, 'quote', docs).number).toBe('QUO-0004')
    expect(allocateNumber({ invoice: 2 }, 'invoice', docs).number).toBe('INV-0008')
  })
})

describe('الحالات', () => {
  const today = '2026-12-20'
  it('متأخرة تُحسب من الاستحقاق إن أُرسلت ولم تُدفع', () => {
    expect(effectiveStatus(doc({ status: 'sent' }), today)).toBe('overdue')
    expect(effectiveStatus(doc({ status: 'sent', dueDate: '2026-12-20' }), today)).toBe('sent')
    expect(effectiveStatus(doc({ status: 'sent', dueDate: '2026-12-31' }), today)).toBe('sent')
  })
  it('المسودة والمدفوعة لا تصيران متأخرة', () => {
    expect(effectiveStatus(doc({ status: 'draft' }), today)).toBe('draft')
    expect(effectiveStatus(doc({ status: 'paid' }), today)).toBe('paid')
  })
})

describe('تحويل عرض سعر لفاتورة', () => {
  it('مسودة برقم جديد ونفس البنود دون المساس بالأصل', () => {
    const q = doc({ id: 'q1', type: 'quote', number: 'QUO-0003', seq: 3, status: 'sent' })
    const inv = quoteToInvoice(q, { number: 'INV-0005', seq: 5, issueDate: '2026-12-20', dueDate: '2027-01-03' })
    expect(inv).toMatchObject({ type: 'invoice', number: 'INV-0005', seq: 5, status: 'draft', sourceQuoteId: 'q1', sourceQuoteNumber: 'QUO-0003' })
    expect(inv.items).toEqual(q.items)
    expect(inv.items).not.toBe(q.items)
    expect(q.type).toBe('quote')
  })
})

describe('بحث وتصفية وملخص', () => {
  const today = '2026-12-20'
  const docs = [
    doc({ id: 'a', status: 'sent' }),
    doc({ id: 'b', number: 'INV-0002', seq: 2, status: 'paid', client: { name: 'مكتب الأفق' }, issueDate: '2026-12-10' }),
    doc({ id: 'c', type: 'quote', number: 'QUO-0001', seq: 1, status: 'draft', client: { name: 'شركة النور' } }),
  ]
  it('تصفية بالنوع والحالة الفعلية', () => {
    expect(filterDocs(docs, { type: 'quote' }, today).map((d) => d.id)).toEqual(['c'])
    expect(filterDocs(docs, { status: 'overdue' }, today).map((d) => d.id)).toEqual(['a'])
    expect(filterDocs(docs, { status: 'paid' }, today).map((d) => d.id)).toEqual(['b'])
  })
  it('بحث برقم وعميل وبند', () => {
    expect(filterDocs(docs, { query: 'الأفق' }, today).map((d) => d.id)).toEqual(['b'])
    expect(filterDocs(docs, { query: 'inv-0001' }, today).map((d) => d.id)).toEqual(['a'])
    expect(filterDocs(docs, { query: 'تصميم' }, today)).toHaveLength(3)
  })
  it('ملخص مستحق/متأخر/مدفوع (العروض لا تُحسب)', () => {
    const s = summarize(docs, today)
    expect(s).toMatchObject({ outstanding: 1150, overdueTotal: 1150, overdueCount: 1, paidTotal: 1150, draftCount: 0 })
    expect(s.nextDue).toMatchObject({ number: 'INV-0001', dueDate: '2026-12-15' })
  })
})

describe('الربط بحساباتي', () => {
  it('معاملة دخل ببنية finance وعلامة invoiceId ومعرّف حتمي', () => {
    const tx = financeIncomeTx(doc({ status: 'paid', paidDate: '2026-12-18' }), '2026-12-18')
    expect(tx).toMatchObject({
      id: 'inv-d1', type: 'income', amount: 1150, categoryId: 'other',
      date: '2026-12-18', invoiceId: 'd1',
    })
    expect(tx.note).toContain('INV-0001')
    expect(isRecordedInFinance([tx], 'd1')).toBe(true)
    expect(isRecordedInFinance([tx], 'other')).toBe(false)
    expect(isRecordedInFinance([], 'd1')).toBe(false)
  })
})

describe('validateDoc', () => {
  it('يرفض بلا عميل أو بلا بنود أو كمية صفر أو استحقاق قبل الإصدار', () => {
    expect(validateDoc(doc({ client: { name: ' ' } }))).toContain('العميل')
    expect(validateDoc(doc({ items: [] }))).toContain('بندًا')
    expect(validateDoc(doc({ items: [{ description: 'x', qty: 0, price: 1 }] }))).toContain('كمية')
    expect(validateDoc(doc({ dueDate: '2026-11-01' }))).toContain('الاستحقاق')
    expect(validateDoc(doc())).toBe('')
  })
})
