// منطق «فواتيري» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// مستند: { id, type:'invoice'|'quote', number, seq, status:'draft'|'sent'|'paid',
//          client:{name,phone,email,address}, items:[{id,description,qty,price}],
//          discountType:'none'|'percent'|'amount', discountValue, vatRate,
//          issueDate, dueDate, paidDate?, notes, sourceQuoteId?, financeTxId? }
// المبالغ بالريال في البيانات، والحساب داخليًا بالهللات (أعداد صحيحة) لتفادي أخطاء الكسور.

export const TYPES = [
  { id: 'invoice', label: 'فاتورة', prefix: 'INV' },
  { id: 'quote', label: 'عرض سعر', prefix: 'QUO' },
]
export const typeOf = (id) => TYPES.find((t) => t.id === id) || TYPES[0]

export const STATUSES = [
  { id: 'draft', label: 'مسودة' },
  { id: 'sent', label: 'مُرسلة' },
  { id: 'paid', label: 'مدفوعة' },
  { id: 'overdue', label: 'متأخرة' },
]
export const statusLabel = (id) => (STATUSES.find((s) => s.id === id) || STATUSES[0]).label

/** تقريب نصف لأعلى إلى هللات صحيحة من مبلغ بالريال */
export const toHalalas = (riyals) => Math.round((+riyals || 0) * 100 + 1e-9)
export const fromHalalas = (h) => Math.round(h) / 100

/** إجمالي بند بالهللات: كمية عشرية × سعر، مقربًا لأقرب هللة */
export function lineTotalHalalas(item) {
  const qty = Math.max(0, +item?.qty || 0)
  const price = Math.max(0, +item?.price || 0)
  return Math.round(qty * price * 100 + 1e-9)
}

/**
 * حسابات المستند: المجموع الفرعي، الخصم (قبل الضريبة)، الخاضع للضريبة،
 * ضريبة القيمة المضافة، والإجمالي — كلها بالريال مقربة للهللة.
 */
export function calcTotals(doc) {
  const items = Array.isArray(doc?.items) ? doc.items : []
  const subtotalH = items.reduce((s, it) => s + lineTotalHalalas(it), 0)
  let discountH = 0
  const dv = Math.max(0, +doc?.discountValue || 0)
  if (doc?.discountType === 'percent') discountH = Math.round((subtotalH * Math.min(dv, 100)) / 100 + 1e-9)
  else if (doc?.discountType === 'amount') discountH = Math.min(toHalalas(dv), subtotalH)
  const taxableH = subtotalH - discountH
  const vatRate = Math.min(100, Math.max(0, doc?.vatRate == null ? 15 : +doc.vatRate || 0))
  const vatH = Math.round((taxableH * vatRate) / 100 + 1e-9)
  const totalH = taxableH + vatH
  return {
    subtotal: fromHalalas(subtotalH),
    discount: fromHalalas(discountH),
    taxable: fromHalalas(taxableH),
    vatRate,
    vat: fromHalalas(vatH),
    total: fromHalalas(totalH),
  }
}

/** الحالة الفعلية: «متأخرة» تُحسب من تاريخ الاستحقاق إن أُرسلت ولم تُدفع */
export function effectiveStatus(doc, todayISO) {
  if (!doc) return 'draft'
  if (doc.status === 'paid') return 'paid'
  if (doc.status === 'sent' && doc.dueDate && todayISO && doc.dueDate < todayISO) return 'overdue'
  return doc.status === 'sent' ? 'sent' : 'draft'
}

/** تنسيق الرقم المتسلسل: INV-0001 / QUO-0001 (يكبر بعد 9999 دون قصّ) */
export const formatNumber = (type, seq) => `${typeOf(type).prefix}-${String(Math.max(1, Math.round(+seq) || 1)).padStart(4, '0')}`

/**
 * تخصيص الرقم التالي من عدّادات محفوظة { invoice, quote }.
 * العدّاد لا يتراجع عند حذف مستند فلا يتكرر الرقم أبدًا، وإن فُقد العدّاد
 * يُشتق من أعلى seq موجود حتى لا يصطدم بمستند قائم.
 * يعيد { number, seq, counters } — على المستدعي حفظ counters.
 */
export function allocateNumber(counters = {}, type, docs = []) {
  const key = typeOf(type).id
  const fromDocs = docs.filter((d) => d.type === key).reduce((m, d) => Math.max(m, +d.seq || 0), 0)
  const seq = Math.max(+counters?.[key] || 0, fromDocs) + 1
  return { number: formatNumber(key, seq), seq, counters: { ...counters, [key]: seq } }
}

/** تحويل عرض سعر إلى فاتورة مسودة جديدة (الرقم يُخصَّص خارجيًا) دون المساس بالأصل */
export function quoteToInvoice(quote, { number, seq, issueDate, dueDate }) {
  return {
    type: 'invoice',
    number,
    seq,
    status: 'draft',
    client: { ...(quote.client || {}) },
    items: (quote.items || []).map((it) => ({ ...it })),
    discountType: quote.discountType || 'none',
    discountValue: +quote.discountValue || 0,
    vatRate: quote.vatRate == null ? 15 : +quote.vatRate,
    issueDate,
    dueDate,
    notes: quote.notes || '',
    sourceQuoteId: quote.id,
    sourceQuoteNumber: quote.number || '',
  }
}

/** بحث (رقم/عميل/بند) وتصفية بالنوع والحالة الفعلية، الأحدث إصدارًا أولًا */
export function filterDocs(docs = [], f = {}, todayISO) {
  const q = String(f.query || '').trim().toLowerCase()
  return docs
    .filter((d) => {
      if (f.type && f.type !== 'all' && d.type !== f.type) return false
      if (f.status && f.status !== 'all' && effectiveStatus(d, todayISO) !== f.status) return false
      if (q) {
        const hay = [d.number, d.client?.name, d.client?.phone, d.client?.email,
          ...(d.items || []).map((i) => i.description)].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    .sort((a, b) => String(b.issueDate || '').localeCompare(String(a.issueDate || ''))
      || (+b.seq || 0) - (+a.seq || 0))
}

/** ملخص للرئيسية والقائمة: مستحق (مُرسلة+متأخرة)، متأخر، مسودات، مدفوع */
export function summarize(docs = [], todayISO) {
  let outstanding = 0, overdueTotal = 0, overdueCount = 0, draftCount = 0, paidTotal = 0, sentCount = 0
  let nextDue = null
  for (const d of docs) {
    if (d.type !== 'invoice') continue
    const st = effectiveStatus(d, todayISO)
    const total = calcTotals(d).total
    if (st === 'draft') draftCount++
    else if (st === 'paid') paidTotal += total
    else {
      outstanding += total
      sentCount++
      if (st === 'overdue') { overdueTotal += total; overdueCount++ }
      if (d.dueDate && (!nextDue || d.dueDate < nextDue.dueDate)) nextDue = { id: d.id, number: d.number, dueDate: d.dueDate, clientName: d.client?.name || '' }
    }
  }
  const r = (n) => fromHalalas(toHalalas(n))
  return { outstanding: r(outstanding), overdueTotal: r(overdueTotal), overdueCount, draftCount, paidTotal: r(paidTotal), sentCount, nextDue }
}

/** هل سُجّلت هذه الفاتورة دخلًا في «حساباتي» من قبل؟ (علامة invoiceId) */
export const isRecordedInFinance = (txs = [], invoiceId) => txs.some((t) => t.invoiceId === invoiceId)

/**
 * معاملة دخل لـ«حساباتي» (rafeqi:finance:transactions) بنفس بنيتها:
 * { id, type:'income', amount, categoryId, date, note } + علامة invoiceId.
 * المعرّف حتمي من معرّف الفاتورة حتى لا تتكرر عند المزامنة بين الأجهزة.
 */
export function financeIncomeTx(doc, dateISO) {
  return {
    id: `inv-${doc.id}`,
    type: 'income',
    amount: calcTotals(doc).total,
    categoryId: 'other',
    date: dateISO || doc.paidDate || doc.issueDate,
    note: `فاتورة ${doc.number}${doc.client?.name ? ` — ${doc.client.name}` : ''}`,
    invoiceId: doc.id,
  }
}

/** التحقق قبل الحفظ — يعيد رسالة خطأ عربية أو '' */
export function validateDoc(doc) {
  if (!String(doc?.client?.name || '').trim()) return 'اكتب اسم العميل'
  const items = (doc.items || []).filter((i) => String(i.description || '').trim())
  if (!items.length) return 'أضف بندًا واحدًا على الأقل بوصف'
  if (items.some((i) => !(+i.qty > 0))) return 'كمية كل بند يجب أن تكون أكبر من صفر'
  if (items.some((i) => +i.price < 0)) return 'سعر البند لا يكون سالبًا'
  if (!doc.issueDate) return 'حدّد تاريخ الإصدار'
  if (doc.dueDate && doc.dueDate < doc.issueDate) return 'تاريخ الاستحقاق قبل تاريخ الإصدار'
  return ''
}

export const emptyIssuer = () => ({ name: '', phone: '', email: '', taxNumber: '', address: '', logoId: null })
