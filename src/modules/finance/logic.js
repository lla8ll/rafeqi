// منطق «حساباتي» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// معاملة: { id, type: 'expense'|'income', amount, categoryId, date: 'YYYY-MM-DD', note, recurringId?, period? }
// متكررة: { id, type, amount, categoryId, note, dayOfMonth, startMonth: 'YYYY-MM', skipped: ['YYYY-MM'], active }

export const DEFAULT_CATEGORIES = [
  { id: 'food', label: 'طعام', icon: 'utensils', color: '#ea580c' },
  { id: 'transport', label: 'مواصلات', icon: 'car', color: '#0369a1' },
  { id: 'housing', label: 'سكن', icon: 'home', color: '#7c3aed' },
  { id: 'bills', label: 'فواتير', icon: 'receipt', color: '#b45309' },
  { id: 'shopping', label: 'تسوق', icon: 'bag', color: '#db2777' },
  { id: 'health', label: 'صحة', icon: 'health', color: '#059669' },
  { id: 'fun', label: 'ترفيه', icon: 'clapper', color: '#0891b2' },
  { id: 'other', label: 'أخرى', icon: 'shapes', color: '#64748b' },
]

export const CURRENCIES = [
  { code: 'SAR', label: 'ريال سعودي (SAR)' },
  { code: 'AED', label: 'درهم إماراتي (AED)' },
  { code: 'KWD', label: 'دينار كويتي (KWD)' },
  { code: 'QAR', label: 'ريال قطري (QAR)' },
  { code: 'BHD', label: 'دينار بحريني (BHD)' },
  { code: 'OMR', label: 'ريال عُماني (OMR)' },
  { code: 'EGP', label: 'جنيه مصري (EGP)' },
  { code: 'USD', label: 'دولار أمريكي (USD)' },
  { code: 'EUR', label: 'يورو (EUR)' },
]

const round2 = (n) => Math.round((+n || 0) * 100) / 100

/** 'YYYY-MM-DD' -> 'YYYY-MM' */
export const monthKey = (dateISO) => String(dateISO || '').slice(0, 7)

/** إزاحة شهر بمقدار n (سالب للماضي) عن مفتاح 'YYYY-MM' */
export function shiftMonth(month, n) {
  const [y, m] = String(month).split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  const yy = Math.floor(total / 12)
  const mm = (total % 12) + 1
  return `${yy}-${String(mm).padStart(2, '0')}`
}

export const prevMonthKey = (month) => shiftMonth(month, -1)

export const daysInMonth = (year, month1) => new Date(year, month1, 0).getDate()

/** تاريخ استحقاق متكررة في شهر معيّن، مع قصّ اليوم 31 إلى آخر يوم في الشهر القصير */
export function dueDateForPeriod(dayOfMonth, period) {
  const [y, m] = String(period).split('-').map(Number)
  const day = Math.min(Math.max(1, Math.round(+dayOfMonth) || 1), daysInMonth(y, m))
  return `${period}-${String(day).padStart(2, '0')}`
}

const inMonth = (t, month) => monthKey(t.date) === month
const amt = (t) => Math.abs(+t.amount || 0)

/** ملخص شهر: دخل، مصروف، باقٍ، عدد المعاملات */
export function monthSummary(txs = [], month) {
  let income = 0, expense = 0, count = 0
  for (const t of txs) {
    if (!inMonth(t, month)) continue
    count++
    if (t.type === 'income') income += amt(t)
    else expense += amt(t)
  }
  income = round2(income); expense = round2(expense)
  return { income, expense, balance: round2(income - expense), count }
}

/** مقارنة الشهر بالشهر الماضي (فروق ونسبة تغيّر المصروف والدخل؛ النسبة null إن كان الماضي صفرًا) */
export function compareMonths(txs = [], month) {
  const current = monthSummary(txs, month)
  const previous = monthSummary(txs, prevMonthKey(month))
  const pct = (cur, prev) => (prev > 0 ? round2(((cur - prev) / prev) * 100) : null)
  return {
    current,
    previous,
    expenseDelta: round2(current.expense - previous.expense),
    expenseDeltaPct: pct(current.expense, previous.expense),
    incomeDelta: round2(current.income - previous.income),
    incomeDeltaPct: pct(current.income, previous.income),
  }
}

/** المصروف حسب التصنيف في شهر، مرتّبًا تنازليًا مع حصة كل تصنيف من الإجمالي (0..1) */
export function expenseByCategory(txs = [], month) {
  const totals = new Map()
  let total = 0
  for (const t of txs) {
    if (!inMonth(t, month) || t.type === 'income') continue
    const key = t.categoryId || 'other'
    totals.set(key, round2((totals.get(key) || 0) + amt(t)))
    total += amt(t)
  }
  total = round2(total)
  return [...totals.entries()]
    .map(([categoryId, sum]) => ({ categoryId, total: sum, share: total > 0 ? sum / total : 0 }))
    .sort((a, b) => b.total - a.total)
}

/**
 * حالة ميزانية تصنيف: level = 'none' (بلا ميزانية) | 'ok' | 'warn' (≥80٪) | 'over' (≥100٪)
 */
export function budgetStatus(spent, budget) {
  const b = +budget || 0
  const s = round2(spent)
  if (b <= 0) return { level: 'none', spent: s, budget: 0, ratio: 0, pct: 0, remaining: null }
  const ratio = s / b
  return {
    level: ratio >= 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'ok',
    spent: s,
    budget: b,
    ratio,
    pct: Math.round(ratio * 100),
    remaining: round2(b - s),
  }
}

/** كل تصنيف له ميزانية مع حالته في الشهر (يشمل من لم يُصرف عليه بعد) */
export function budgetRows(txs = [], month, budgets = {}) {
  const spent = new Map(expenseByCategory(txs, month).map((r) => [r.categoryId, r.total]))
  return Object.entries(budgets || {})
    .filter(([, b]) => +b > 0)
    .map(([categoryId, b]) => ({ categoryId, ...budgetStatus(spent.get(categoryId) || 0, b) }))
    .sort((a, b) => b.ratio - a.ratio)
}

/**
 * فترات متكررة مستحقة حتى اليوم ولم تُولَّد بعد.
 * لا توليد قبل شهر البداية، ولا لشهر متخطًّى، ولا تكرار لفترة وُلّدت (recurringId+period).
 * يعيد [{ period, date }] مرتبة زمنيًا.
 */
export function recurringDue(rec, todayISO, txs = []) {
  if (!rec || rec.active === false || !rec.startMonth) return []
  const skipped = new Set(rec.skipped || [])
  const done = new Set(
    txs.filter((t) => t.recurringId === rec.id && t.period).map((t) => t.period),
  )
  const currentPeriod = monthKey(todayISO)
  const out = []
  let period = rec.startMonth
  // حد أمان: لا نولّد أكثر من 120 شهرًا دفعة واحدة
  for (let i = 0; i < 120 && period <= currentPeriod; i++) {
    const date = dueDateForPeriod(rec.dayOfMonth, period)
    if (date <= todayISO && !skipped.has(period) && !done.has(period)) out.push({ period, date })
    period = shiftMonth(period, 1)
  }
  return out
}

/** معاملة مولّدة من متكررة — معرّف حتمي حتى لا تتكرر عند المزامنة بين الأجهزة */
export function recurringTransaction(rec, period, date) {
  return {
    id: `rec-${rec.id}-${period}`,
    type: rec.type === 'income' ? 'income' : 'expense',
    amount: round2(rec.amount),
    categoryId: rec.categoryId || 'other',
    date,
    note: rec.note || '',
    recurringId: rec.id,
    period,
  }
}

/** بحث وتصفية: نص (ملاحظة/تصنيف)، نوع، تصنيف، من/إلى تاريخ، حدّا مبلغ. مرتّبة الأحدث أولًا */
export function filterTransactions(txs = [], f = {}, categories = []) {
  const labelOf = new Map(categories.map((c) => [c.id, c.label]))
  const q = String(f.query || '').trim().toLowerCase()
  return txs
    .filter((t) => {
      if (f.type && f.type !== 'all' && t.type !== f.type) return false
      if (f.categoryId && f.categoryId !== 'all' && t.categoryId !== f.categoryId) return false
      if (f.from && t.date < f.from) return false
      if (f.to && t.date > f.to) return false
      if (f.min != null && f.min !== '' && amt(t) < +f.min) return false
      if (f.max != null && f.max !== '' && amt(t) > +f.max) return false
      if (q) {
        const hay = `${t.note || ''} ${labelOf.get(t.categoryId) || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : String(b.id).localeCompare(String(a.id))))
}

const csvCell = (v) => {
  const s = String(v ?? '')
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** تصدير CSV (مع BOM حتى يقرأ Excel العربية صح) مرتّبًا بالتاريخ تصاعديًا */
export function toCSV(txs = [], categories = [], currency = 'SAR') {
  const labelOf = new Map(categories.map((c) => [c.id, c.label]))
  const rows = [...txs].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const lines = [['التاريخ', 'النوع', 'التصنيف', 'المبلغ', 'العملة', 'ملاحظة'].join(',')]
  for (const t of rows) {
    lines.push([
      t.date,
      t.type === 'income' ? 'دخل' : 'مصروف',
      labelOf.get(t.categoryId) || 'أخرى',
      round2(amt(t)).toFixed(2),
      currency,
      t.note || '',
    ].map(csvCell).join(','))
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

/** مقاطع رسم دائري: بداية/نهاية كل مقطع ككسر من الدائرة (0..1) */
export function donutSegments(rows = []) {
  let acc = 0
  return rows.map((r) => {
    const start = acc
    acc += r.share || 0
    return { ...r, start, end: acc }
  })
}
