// منطق «اشتراكاتي» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// اشتراك: { id, service, icon, amount, cycleUnit: 'month'|'day', cycleCount,
//           nextRenewal: 'YYYY-MM-DD', anchorDay, paymentMethod (وصفي فقط),
//           status: 'active'|'paused'|'cancelled', remindDays, categoryId, lastRenewedAt? }
// ملاحظة: «وثائقي» فيه اشتراكات عائلية بمواعيد انتهاء؛ هذا القسم للخدمات
// المدفوعة وكلفتها وتجديدها وتسجيلها مصروفًا في «حساباتي» — لا يمسّ وثائقي.

export const NS = 'subscriptions'
export const ACCENT = '#c2410c'

export const STATUSES = [
  { id: 'active', label: 'نشط' },
  { id: 'paused', label: 'موقوف' },
  { id: 'cancelled', label: 'ملغي' },
]
export const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label || 'نشط'

// قوالب خدمات شائعة: أيقونات نصية فقط، دون شعارات أو أسعار مفترضة
export const TEMPLATES = [
  { service: 'نتفليكس', icon: '🎬' },
  { service: 'شاهد', icon: '📺' },
  { service: 'يوتيوب بريميوم', icon: '▶️' },
  { service: 'سبوتيفاي', icon: '🎵' },
  { service: 'آيكلاود', icon: '☁️' },
  { service: 'قوقل ون', icon: '💾' },
  { service: 'مايكروسوفت 365', icon: '🪟' },
  { service: 'النادي الرياضي', icon: '🏋️' },
  { service: 'الإنترنت المنزلي', icon: '🌐' },
  { service: 'باقة الجوال', icon: '📱' },
]

const round2 = (n) => Math.round((+n || 0) * 100) / 100
const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))
const parseISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return { y, m, d } }
const toISO = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export const daysInMonth = (y, m1) => new Date(y, m1, 0).getDate()

export const clampCycleCount = (n, unit) => {
  const max = unit === 'day' ? 3660 : 120
  return Math.max(1, Math.min(max, Math.round(+n) || 1))
}
export const clampRemindDays = (n) => Math.max(0, Math.min(90, Math.round(+n) || 0))

export function normalizeSub(s = {}) {
  const unit = s.cycleUnit === 'day' ? 'day' : 'month'
  const nextRenewal = isISODate(s.nextRenewal) ? s.nextRenewal : ''
  return {
    ...s,
    service: String(s.service || '').trim(),
    icon: String(s.icon || '🔁').trim().slice(0, 4) || '🔁',
    amount: round2(Math.abs(+s.amount || 0)),
    cycleUnit: unit,
    cycleCount: clampCycleCount(s.cycleCount, unit),
    nextRenewal,
    // يوم الارتكاز: يحفظ 31/29 عند قصّ الشهر القصير ثم يعود في الشهر الأطول
    anchorDay: Math.max(1, Math.min(31, Math.round(+s.anchorDay) || (nextRenewal ? parseISO(nextRenewal).d : 1))),
    paymentMethod: String(s.paymentMethod || '').trim().slice(0, 60),
    status: STATUSES.some((x) => x.id === s.status) ? s.status : 'active',
    remindDays: s.remindDays == null ? 3 : clampRemindDays(s.remindDays),
    categoryId: s.categoryId || 'bills',
  }
}

/**
 * وسيلة الدفع وصفية فقط («بطاقة الراجحي»، «Apple Pay»، «تنتهي 1234»).
 * نمنع أي سلسلة أرقام طويلة (بطاقة/آيبان) حتى بفواصل أو أرقام عربية مشرقية.
 * يعيد رسالة خطأ أو null.
 */
export function paymentMethodError(value) {
  const text = String(value || '')
    .replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))
    .replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
  // مجموعات أرقام تفصلها مسافة/شرطة واحدة تُعدّ سلسلة واحدة
  for (const run of text.match(/\d[\d\s-]*\d|\d/g) || []) {
    if (run.replace(/\D/g, '').length >= 9) {
      return 'لا تُدخل رقم بطاقة أو حساب أبدًا — اكتب وصفًا فقط مثل «بطاقة الراجحي» أو «تنتهي 1234».'
    }
  }
  return null
}

/** وصف الدورة بالعربية */
export function cycleLabel(s) {
  const { cycleUnit: unit, cycleCount: n } = normalizeSub(s)
  if (unit === 'month') return n === 1 ? 'شهري' : n === 12 ? 'سنوي' : n === 3 ? 'كل ٣ أشهر' : n === 6 ? 'كل ٦ أشهر' : `كل ${n} شهرًا`
  return n === 1 ? 'يومي' : n === 7 ? 'أسبوعي' : n === 30 ? 'كل ٣٠ يومًا' : `كل ${n} يومًا`
}

/** الكلفة الشهرية المكافئة (الدورة اليومية على متوسط الشهر 365.25/12) */
export function monthlyEquivalent(s) {
  const sub = normalizeSub(s)
  if (!sub.amount) return 0
  return round2(sub.cycleUnit === 'month'
    ? sub.amount / sub.cycleCount
    : (sub.amount * (365.25 / 12)) / sub.cycleCount)
}
export const yearlyEquivalent = (s) => round2(monthlyEquivalent(s) * 12)

/** تقديم تاريخ التجديد دورة واحدة، مع قصّ نهاية الشهر والحفاظ على يوم الارتكاز */
export function advanceRenewal(s) {
  const sub = normalizeSub(s)
  if (!sub.nextRenewal) return ''
  const { y, m, d } = parseISO(sub.nextRenewal)
  if (sub.cycleUnit === 'day') {
    const dt = new Date(y, m - 1, d + sub.cycleCount)
    return toISO(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
  }
  const total = y * 12 + (m - 1) + sub.cycleCount
  const yy = Math.floor(total / 12)
  const mm = (total % 12) + 1
  const day = Math.min(sub.anchorDay || d, daysInMonth(yy, mm))
  return toISO(yy, mm, day)
}

export const daysUntil = (sub, today) => {
  if (!isISODate(sub?.nextRenewal) || !isISODate(today)) return null
  const a = parseISO(today); const b = parseISO(sub.nextRenewal)
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000)
}

/** 'overdue' | 'today' | 'soon' (ضمن نافذة التنبيه) | 'ok' | 'inactive' */
export function dueState(sub, today) {
  const s = normalizeSub(sub)
  if (s.status !== 'active') return 'inactive'
  const left = daysUntil(s, today)
  if (left == null) return 'ok'
  if (left < 0) return 'overdue'
  if (left === 0) return 'today'
  return left <= s.remindDays ? 'soon' : 'ok'
}

/** أقرب تجديدات النشطة مرتّبة تصاعديًا */
export function upcoming(subs = [], today, limit = 5) {
  return subs.map(normalizeSub)
    .filter((s) => s.status === 'active' && s.nextRenewal)
    .sort((a, b) => a.nextRenewal.localeCompare(b.nextRenewal))
    .slice(0, limit)
    .map((s) => ({ ...s, daysLeft: daysUntil(s, today), state: dueState(s, today) }))
}

/** ملخص الكلفة: النشطة فقط تدخل الحساب */
export function summary(subs = [], today) {
  const list = subs.map(normalizeSub)
  const active = list.filter((s) => s.status === 'active')
  const monthly = round2(active.reduce((sum, s) => sum + monthlyEquivalent(s), 0))
  return {
    monthly,
    yearly: round2(monthly * 12),
    activeCount: active.length,
    pausedCount: list.filter((s) => s.status === 'paused').length,
    cancelledCount: list.filter((s) => s.status === 'cancelled').length,
    dueCount: today ? active.filter((s) => ['overdue', 'today', 'soon'].includes(dueState(s, today))).length : 0,
    next: today ? upcoming(list, today, 3) : [],
  }
}

/** تنبيهات مستحقة اليوم: نشط وداخل نافذة التنبيه (أو متأخر) */
export function dueAlerts(subs = [], today) {
  return subs.map(normalizeSub)
    .filter((s) => s.status === 'active' && s.nextRenewal && daysUntil(s, today) <= s.remindDays)
    .map((s) => ({ sub: s, daysLeft: daysUntil(s, today), tag: `sub-${s.id}-${s.nextRenewal}` }))
}

// ---------- الربط مع «حساباتي» (rafeqi:finance:transactions) ----------

/** معرّف حتمي لكل دورة: نفس الاشتراك ونفس تاريخ التجديد = نفس المعاملة دائمًا */
export const renewalTxId = (subId, renewalDate) => `sub-${subId}-${renewalDate}`

export function buildRenewalTx(sub) {
  const s = normalizeSub(sub)
  return {
    id: renewalTxId(s.id, s.nextRenewal),
    type: 'expense',
    amount: s.amount,
    categoryId: s.categoryId || 'bills',
    date: s.nextRenewal,
    note: `اشتراك: ${s.service}`,
    subscriptionId: s.id,
    period: s.nextRenewal,
  }
}

/**
 * تأكيد التجديد نقيًا: يعيد { tx|null, alreadyRecorded, nextSub }.
 * إن وُجدت معاملة الدورة أصلًا لا تُكرَّر، لكن التاريخ يتقدّم حتى لا يعلق الاشتراك.
 */
export function applyRenewal(sub, txs = []) {
  const s = normalizeSub(sub)
  const tx = buildRenewalTx(s)
  const alreadyRecorded = (txs || []).some((t) => t.id === tx.id || (t.subscriptionId === s.id && t.period === s.nextRenewal))
  return {
    tx: alreadyRecorded ? null : tx,
    alreadyRecorded,
    nextSub: { ...s, nextRenewal: advanceRenewal(s), lastRenewedAt: s.nextRenewal, status: 'active' },
  }
}
