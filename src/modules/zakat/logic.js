// منطق «صدقاتي وزكاتي» النقي — حاسبة إرشادية بسعر ذهب يدخله المستخدم يدويًا،
// لا أسعار خارجية تُجلب، وليست فتوى: الفتوى لأهل العلم.
// مدخلات: { cash, savings, goldGrams, goldKarat, goldPrice24, silverGrams,
//           silverPrice, tradeGoods, debts, deductDebts, hawlDate }
// صدقة:   { id, amount, date, label?, intention? }

export const NS = 'zakat'
export const ACCENT = '#166534'
export const NISAB_GOLD_GRAMS = 85
export const ZAKAT_RATE = 0.025
export const KARATS = [24, 22, 21, 18]

const round2 = (n) => Math.round((+n || 0) * 100) / 100
const num = (n) => round2(Math.abs(+n || 0))
const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))

export function normalizeInputs(i = {}) {
  return {
    cash: num(i.cash), savings: num(i.savings),
    goldGrams: num(i.goldGrams),
    goldKarat: KARATS.includes(+i.goldKarat) ? +i.goldKarat : 24,
    goldPrice24: num(i.goldPrice24),
    silverGrams: num(i.silverGrams), silverPrice: num(i.silverPrice),
    tradeGoods: num(i.tradeGoods), debts: num(i.debts),
    deductDebts: i.deductDebts !== false,
    hawlDate: isISODate(i.hawlDate) ? i.hawlDate : '',
  }
}

// قيمة الذهب: الغرامات × (العيار/24) × سعر غرام عيار 24 اليدوي
export const goldValue = (i) => {
  const x = normalizeInputs(i)
  return round2(x.goldGrams * (x.goldKarat / 24) * x.goldPrice24)
}
export const silverValue = (i) => {
  const x = normalizeInputs(i)
  return round2(x.silverGrams * x.silverPrice)
}
// النصاب من سعر الذهب المدخل: 85 غرامًا عيار 24
export const nisab = (i) => round2(NISAB_GOLD_GRAMS * normalizeInputs(i).goldPrice24)

export function calculate(raw) {
  const i = normalizeInputs(raw)
  const lines = [
    { id: 'cash', label: 'نقد', amount: i.cash },
    { id: 'savings', label: 'مدخرات وحسابات', amount: i.savings },
    { id: 'gold', label: `ذهب (${i.goldGrams}غ عيار ${i.goldKarat})`, amount: goldValue(i) },
    { id: 'silver', label: `فضة (${i.silverGrams}غ)`, amount: silverValue(i) },
    { id: 'trade', label: 'عروض تجارة', amount: i.tradeGoods },
  ]
  const gross = round2(lines.reduce((s, l) => s + l.amount, 0))
  const deducted = i.deductDebts ? Math.min(i.debts, gross) : 0
  const zakatable = round2(gross - deducted)
  const threshold = nisab(i)
  const reached = threshold > 0 && zakatable >= threshold
  return {
    lines, gross, deducted, zakatable, nisab: threshold,
    reachedNisab: reached,
    zakat: reached ? round2(zakatable * ZAKAT_RATE) : 0,
    missingPrice: i.goldPrice24 <= 0,
  }
}

export function normalizeCharity(c = {}) {
  return {
    ...c,
    amount: num(c.amount),
    date: isISODate(c.date) ? c.date : '',
    label: String(c.label || '').trim().slice(0, 80),
    intention: String(c.intention || '').trim().slice(0, 200),
  }
}

export function charitySummary(logs, today) {
  const list = (logs || []).map(normalizeCharity).filter((c) => c.amount > 0)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const year = String(today || '').slice(0, 4)
  const thisYear = list.filter((c) => c.date.startsWith(year))
  return {
    list,
    total: round2(list.reduce((s, c) => s + c.amount, 0)),
    yearTotal: round2(thisYear.reduce((s, c) => s + c.amount, 0)),
    yearCount: thisYear.length,
    count: list.length,
  }
}

export const charityTxId = (id) => `charity-${id}`
export function buildCharityTx(c) {
  const x = normalizeCharity(c)
  return {
    id: charityTxId(x.id), type: 'expense', amount: x.amount, categoryId: 'other',
    date: x.date, note: x.label ? `صدقة: ${x.label}` : 'صدقة', charityId: x.id,
  }
}

// مناسبة حولان سنوية هجرية لتنبيه «مناسباتي» — معرّف مصدر ثابت لا يتكرر
export function buildHawlOccasion(hawlDate) {
  if (!isISODate(hawlDate)) return null
  return {
    title: 'حولان زكاة المال', date: hawlDate, calendar: 'hijri', yearly: true,
    category: 'memory', note: 'من قسم «صدقاتي وزكاتي» — راجع حسابك وحدّث سعر الذهب يدويًا.',
    gift: '', remindDays: 7, source: 'zakat', sourceId: 'hawl',
  }
}
