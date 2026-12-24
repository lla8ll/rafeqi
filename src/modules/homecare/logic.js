// منطق «بيتي وصيانتي» النقي — أجهزة وأثاث البيت: مكان وشراء وضمان وصيانة
// دورية وسجل صيانة، وأرقام خدمة موثوقة. كلها على الجهاز دون مشاركة خارجية.
// عنصر: { id, name, room, boughtAt?, price?, warrantyUntil?, photoId?,
//         serviceEveryMonths?, nextService?, note? }
// سجل:  { id, itemId, date, cost?, note? }   جهة: { id, name, phone, note? }

export const NS = 'homecare'
export const ACCENT = '#9a3412'
export const ROOMS = ['المطبخ', 'المجلس', 'غرفة النوم', 'الحمام', 'السطح', 'المدخل', 'أخرى']

const round2 = (n) => Math.round((+n || 0) * 100) / 100
const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const parseISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return { y, m, d } }
const toISO = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export const daysInMonth = (y, m1) => new Date(y, m1, 0).getDate()
export const daysBetweenISO = (a, b) => {
  if (!isISODate(a) || !isISODate(b)) return null
  const pa = parseISO(a); const pb = parseISO(b)
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000)
}
// إضافة أشهر مع قصّ اليوم لآخر الشهر القصير (31 يناير + شهر = 28/29 فبراير)
export function addMonthsISO(iso, months) {
  if (!isISODate(iso)) return ''
  const { y, m, d } = parseISO(iso)
  const total = (m - 1) + Math.round(months)
  const yy = y + Math.floor(total / 12)
  const mm = ((total % 12) + 12) % 12 + 1
  return toISO(yy, mm, Math.min(d, daysInMonth(yy, mm)))
}

export function normalizeItem(it = {}) {
  return {
    ...it,
    name: String(it.name || '').trim().slice(0, 80),
    room: String(it.room || '').trim().slice(0, 40),
    boughtAt: isISODate(it.boughtAt) ? it.boughtAt : '',
    price: round2(Math.abs(+it.price || 0)),
    warrantyUntil: isISODate(it.warrantyUntil) ? it.warrantyUntil : '',
    photoId: it.photoId || null,
    serviceEveryMonths: +it.serviceEveryMonths > 0
      ? Math.max(1, Math.min(120, Math.round(+it.serviceEveryMonths))) : null,
    nextService: isISODate(it.nextService) ? it.nextService : '',
    note: String(it.note || '').trim().slice(0, 300),
  }
}
export function normalizeLog(l = {}) {
  return {
    ...l, itemId: String(l.itemId || ''),
    date: isISODate(l.date) ? l.date : '',
    cost: round2(Math.abs(+l.cost || 0)),
    note: String(l.note || '').trim().slice(0, 200),
  }
}
export function normalizeContact(c = {}) {
  return {
    ...c,
    name: String(c.name || '').trim().slice(0, 80),
    phone: String(c.phone || '').trim().slice(0, 30),
    note: String(c.note || '').trim().slice(0, 200),
  }
}

// حالة الضمان: لا ضمان / سارٍ / ينتهي قريبًا (≤30 يومًا) / منتهٍ
export function warrantyStatus(item, today) {
  const it = normalizeItem(item)
  if (!it.warrantyUntil) return { status: 'none', daysLeft: null }
  const daysLeft = daysBetweenISO(today, it.warrantyUntil)
  if (daysLeft < 0) return { status: 'expired', daysLeft }
  if (daysLeft <= 30) return { status: 'expiring', daysLeft }
  return { status: 'active', daysLeft }
}
export const WARRANTY_LABELS = { none: 'بلا ضمان مسجل', active: 'الضمان سارٍ', expiring: 'الضمان ينتهي قريبًا', expired: 'انتهى الضمان' }

// حالة الصيانة القادمة: لا موعد / متأخرة / قريبة (≤14 يومًا) / مجدولة
export function serviceStatus(item, today) {
  const it = normalizeItem(item)
  if (!it.nextService) return { status: 'none', daysLeft: null }
  const daysLeft = daysBetweenISO(today, it.nextService)
  if (daysLeft < 0) return { status: 'overdue', daysLeft }
  if (daysLeft <= 14) return { status: 'dueSoon', daysLeft }
  return { status: 'scheduled', daysLeft }
}

// بعد تنفيذ صيانة: الموعد التالي = تاريخ التنفيذ + الدورة (إن وُجدت)
export function advanceService(item, doneDate) {
  const it = normalizeItem(item)
  if (!it.serviceEveryMonths || !isISODate(doneDate)) return ''
  return addMonthsISO(doneDate, it.serviceEveryMonths)
}

export const logsOf = (logs, itemId) =>
  (logs || []).map(normalizeLog).filter((l) => l.itemId === itemId)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))

export function summary(items, logs, today) {
  const list = (items || []).map(normalizeItem)
  let expiring = 0; let expired = 0; let serviceOverdue = 0
  const upcoming = []
  for (const it of list) {
    const w = warrantyStatus(it, today)
    if (w.status === 'expiring') expiring++
    if (w.status === 'expired') expired++
    const s = serviceStatus(it, today)
    if (s.status === 'overdue') serviceOverdue++
    if (it.nextService) upcoming.push({ item: it, date: it.nextService, daysLeft: s.daysLeft, kind: 'service' })
    if (it.warrantyUntil && w.daysLeft >= 0 && w.daysLeft <= 30) {
      upcoming.push({ item: it, date: it.warrantyUntil, daysLeft: w.daysLeft, kind: 'warranty' })
    }
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date))
  const totalServiceCost = round2((logs || []).map(normalizeLog).reduce((s, l) => s + l.cost, 0))
  return {
    count: list.length, expiring, expired, serviceOverdue,
    next: upcoming[0] || null, upcoming, totalServiceCost,
  }
}

export const serviceTxId = (logId) => `homecare-${logId}`
export function buildServiceTx(item, log) {
  const it = normalizeItem(item); const l = normalizeLog(log)
  return {
    id: serviceTxId(l.id), type: 'expense', amount: l.cost, categoryId: 'other',
    date: l.date, note: `صيانة: ${it.name}${l.note ? ` — ${l.note}` : ''}`,
    homecareItemId: it.id, homecareLogId: l.id,
  }
}
