// منطق «ديوني وأقساطي» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// التزام: { id, person, direction: 'owedToMe'|'owedByMe', principal,
//           date: 'YYYY-MM-DD', dueDate?, installments?: {count, amount, dueDay},
//           remindDays, note? }
// دفعة:   { id, debtId, amount, date, note?, financeTxId? }
// سجل شخصي خاص على الجهاز: لا مشاركة ولا إرسال لأي طرف، وليس وثيقة قانونية.

export const NS = 'debts'
export const ACCENT = '#7c2d12'

export const DIRECTIONS = [
  { id: 'owedToMe', label: 'لي عندهم' },
  { id: 'owedByMe', label: 'عليّ لهم' },
]
export const directionLabel = (id) => DIRECTIONS.find((d) => d.id === id)?.label || 'لي عندهم'

const round2 = (n) => Math.round((+n || 0) * 100) / 100
const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const parseISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return { y, m, d } }
const toISO = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export const daysInMonth = (y, m1) => new Date(y, m1, 0).getDate()

export function normalizeDebt(d = {}) {
  const inst = d.installments && +d.installments.count > 0
    ? {
        count: Math.max(1, Math.min(600, Math.round(+d.installments.count) || 1)),
        amount: round2(Math.abs(+d.installments.amount || 0)),
        dueDay: Math.max(1, Math.min(31, Math.round(+d.installments.dueDay) || 1)),
      }
    : null
  return {
    ...d,
    person: String(d.person || '').trim().slice(0, 80),
    direction: d.direction === 'owedByMe' ? 'owedByMe' : 'owedToMe',
    principal: round2(Math.abs(+d.principal || 0)),
    date: isISODate(d.date) ? d.date : '',
    dueDate: isISODate(d.dueDate) ? d.dueDate : '',
    installments: inst,
    remindDays: d.remindDays == null ? 3 : Math.max(0, Math.min(90, Math.round(+d.remindDays) || 0)),
    note: String(d.note || '').trim().slice(0, 300),
  }
}

export function normalizePayment(p = {}) {
  return {
    ...p,
    debtId: String(p.debtId || ''),
    amount: round2(Math.abs(+p.amount || 0)),
    date: isISODate(p.date) ? p.date : '',
    note: String(p.note || '').trim().slice(0, 200),
  }
}

export const paymentsOf = (payments, debtId) =>
  (payments || []).map(normalizePayment).filter((p) => p.debtId === debtId)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))

export const paidTotal = (payments, debtId) =>
  round2(paymentsOf(payments, debtId).reduce((s, p) => s + p.amount, 0))

// المتبقي لا ينزل تحت صفر؛ الزيادة عن الأصلي تُعرض كفائض منفصل
export function remaining(debt, payments) {
  const d = normalizeDebt(debt)
  const paid = paidTotal(payments, d.id)
  return { paid, left: round2(Math.max(0, d.principal - paid)), overpaid: round2(Math.max(0, paid - d.principal)) }
}

// جدول الأقساط: يبدأ من شهر تاريخ الالتزام، يوم الاستحقاق يُقصّ لآخر الشهر
// القصير، وآخر قسط يُعدَّل ليطابق المبلغ الأصلي تمامًا إن اختلف المجموع.
export function installmentSchedule(debt) {
  const d = normalizeDebt(debt)
  if (!d.installments || !d.date) return []
  const { count, amount, dueDay } = d.installments
  const { y, m } = parseISO(d.date)
  const rows = []
  let allocated = 0
  for (let i = 0; i < count; i++) {
    const total = (m - 1) + i
    const yy = y + Math.floor(total / 12)
    const mm = (total % 12) + 1
    const dd = Math.min(dueDay, daysInMonth(yy, mm))
    const amt = i === count - 1 ? round2(d.principal - allocated) : amount
    allocated = round2(allocated + amt)
    rows.push({ index: i + 1, date: toISO(yy, mm, dd), amount: amt })
  }
  return rows
}

// القسط القادم غير المغطى بالدفعات (الدفعات تغطي الأقساط بالترتيب)
export function nextInstallment(debt, payments) {
  const rows = installmentSchedule(debt)
  if (!rows.length) return null
  let paid = paidTotal(payments, normalizeDebt(debt).id)
  for (const r of rows) {
    if (paid + 0.005 >= r.amount) { paid = round2(paid - r.amount); continue }
    return { ...r, covered: round2(Math.max(0, paid)), leftInInstallment: round2(r.amount - Math.max(0, paid)) }
  }
  return null
}

export const daysBetweenISO = (a, b) => {
  if (!isISODate(a) || !isISODate(b)) return null
  const pa = parseISO(a); const pb = parseISO(b)
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000)
}

// أقرب موعد مستحق: قسط قادم أو موعد سداد واحد
export function nextDue(debt, payments) {
  const d = normalizeDebt(debt)
  const inst = nextInstallment(d, payments)
  if (inst) return { date: inst.date, amount: inst.leftInInstallment, installment: inst.index, count: d.installments.count }
  if (d.dueDate && remaining(d, payments).left > 0) return { date: d.dueDate, amount: remaining(d, payments).left, installment: null, count: null }
  return null
}

// الحالة: مسدد / متأخر / قائم (قريب ضمن نافذة التنبيه)
export function debtStatus(debt, payments, today) {
  const { left } = remaining(debt, payments)
  if (left <= 0) return 'settled'
  const due = nextDue(debt, payments)
  if (!due) return 'open'
  const days = daysBetweenISO(today, due.date)
  if (days == null) return 'open'
  if (days < 0) return 'overdue'
  if (days <= normalizeDebt(debt).remindDays) return 'dueSoon'
  return 'open'
}
export const STATUS_LABELS = { settled: 'مسدد', overdue: 'متأخر', dueSoon: 'قريب', open: 'قائم' }

export function summary(debts, payments, today) {
  let owedToMe = 0; let owedByMe = 0; let openCount = 0; let overdueCount = 0
  const dues = []
  for (const raw of debts || []) {
    const d = normalizeDebt(raw)
    const { left } = remaining(d, payments)
    if (left <= 0) continue
    openCount++
    if (d.direction === 'owedToMe') owedToMe = round2(owedToMe + left)
    else owedByMe = round2(owedByMe + left)
    const st = debtStatus(d, payments, today)
    if (st === 'overdue') overdueCount++
    const due = nextDue(d, payments)
    if (due) dues.push({ debt: d, ...due, daysLeft: daysBetweenISO(today, due.date), status: st })
  }
  dues.sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  return { owedToMe, owedByMe, net: round2(owedToMe - owedByMe), openCount, overdueCount, nextDue: dues[0] || null, dues }
}

// تنبيهات مستحقة اليوم: متأخر أو داخل نافذة التنبيه (مرة يوميًا لكل موعد)
export function dueAlerts(debts, payments, today) {
  return summary(debts, payments, today).dues
    .filter((x) => x.daysLeft != null && x.daysLeft <= x.debt.remindDays)
    .map((x) => ({ ...x, tag: `${x.debt.id}:${x.date}` }))
}

// معاملة «حساباتي» الاختيارية لدفعة: عليّ ⇒ مصروف، لي ⇒ دخل. معرّف ثابت
// لكل دفعة حتى لا تتكرر عند الضغط مرتين.
export const paymentTxId = (paymentId) => `debtpay-${paymentId}`
export function buildPaymentTx(debt, payment) {
  const d = normalizeDebt(debt)
  const p = normalizePayment(payment)
  return {
    id: paymentTxId(p.id),
    type: d.direction === 'owedByMe' ? 'expense' : 'income',
    amount: p.amount,
    categoryId: 'other',
    date: p.date,
    note: d.direction === 'owedByMe' ? `سداد دين: ${d.person}` : `تحصيل دين: ${d.person}`,
    debtId: d.id,
    debtPaymentId: p.id,
  }
}
