export const axes = ['الصحة', 'التعلّم', 'المال', 'العمل', 'العبادة', 'العلاقات', 'الترفيه', 'تطوير الذات']
export const colors = ['#d35250', '#5853c7', '#087e6e', '#306ec0', '#8d4bbe', '#be537b', '#ac6b18', '#207c91']
export const templates = [
  [
    'قراءة 12 كتابًا',
    1,
    12,
    'كتاب',
    365,
    'أوسّع معرفتي وأطبّق فكرة من كل كتاب',
    'اختيار أول كتاب',
    'قراءة عشر صفحات',
    'تلخيص فكرة واحدة',
  ],
  [
    'المشي 50 كيلومترًا',
    0,
    50,
    'كم',
    30,
    'أزيد نشاطي بالتدريج',
    'تحديد مسار قريب',
    'تجهيز الحذاء',
    'تسجيل أول مشية',
  ],
  [
    'ادخار 6,000 ريال',
    2,
    6000,
    'ريال',
    365,
    'أكوّن احتياطيًا للطوارئ',
    'مراجعة المصاريف',
    'تحديد مبلغ الادخار',
    'تسجيل أول دفعة',
  ],
  [
    'إنجاز ملف أعمال',
    3,
    4,
    'مشاريع',
    90,
    'أعرض نماذج من عملي',
    'اختيار مشروع',
    'كتابة وصف مختصر',
    'تجهيز صور العرض',
  ],
  [
    'حفظ 20 آية',
    4,
    20,
    'آية',
    30,
    'أخصص وقتًا ثابتًا للحفظ',
    'تحديد المقطع',
    'قراءة الآية الأولى',
    'مراجعة المحفوظ',
  ],
  ['زيارة الأقارب', 5, 6, 'زيارات', 90, 'أحافظ على التواصل', 'اختيار موعد', 'تنسيق الزيارة', 'تدوين الموعد'],
  [
    'تجربة وصفات جديدة',
    6,
    8,
    'وصفات',
    60,
    'أجرب هواية مع العائلة',
    'اختيار وصفة',
    'تجهيز المقادير',
    'تجربة الوصفة',
  ],
  [
    'كتابة يومياتي',
    7,
    21,
    'يوم',
    21,
    'أفهم ما يساعدني على التركيز',
    'تجهيز دفتر',
    'كتابة سطرين',
    'مراجعة أول أسبوع',
  ],
  ['دورة إنجليزية', 1, 24, 'درس', 90, 'أطوّر المحادثة', 'تحديد المستوى', 'اختيار الدورة', 'إنهاء الدرس الأول'],
  [
    'سداد التزام مالي',
    2,
    3000,
    'ريال',
    180,
    'أقلل المبلغ المتبقي',
    'تسجيل المبلغ المطلوب',
    'تحديد دفعة مناسبة',
    'تسجيل دفعة',
  ],
  ['جلسات مرونة', 0, 14, 'جلسة', 30, 'أنتظم على الحركة', 'اختيار تمرين مناسب', 'حجز موعد', 'تسجيل الجلسة'],
  [
    'إنجاز تقرير',
    3,
    5,
    'أقسام',
    14,
    'أسلّم التقرير في موعده',
    'جمع المصادر',
    'كتابة المسودة',
    'مراجعة الصياغة',
  ],
]
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
export const day = (d = new Date()) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
export const date = (s) => new Date(s + 'T12:00:00')
export function plus(s, n) {
  const d = date(s)
  d.setDate(d.getDate() + n)
  return day(d)
}
export const dist = (a, b) => Math.round((date(b) - date(a)) / 86400000)
export const fmt = (s, o = { day: 'numeric', month: 'long' }) =>
  date(s).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', o)
export const num = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })
export const sum = (a) => a.reduce((n, x) => n + x, 0)
export const total = (g) => Math.round(sum(g.log.map((l) => l.n)) * 100) / 100
export const percent = (g) =>
  Math.min(100, total(g) >= g.target ? 100 : Math.min(99, Math.round((total(g) / g.target) * 100)))
export const achieved = (g) => total(g) >= g.target
export const status = (g) => (g.archived ? 'مؤرشف' : achieved(g) ? 'مكتمل' : 'نشط')
export const avg = (gs) => (gs.length ? Math.round(sum(gs.map(percent)) / gs.length) : 0)
export const task = (title, date, phase = 'التنفيذ', done = false) => ({
  title,
  date,
  phase,
  done,
  id: uid(),
  doneAt: done ? date : null,
})
export function draft(i, t) {
  const [title = '', axis = 7, target = 1, unit = 'مرة', days = 30, why = '', ...steps] = templates[i] || []
  return {
    title,
    axis,
    target,
    unit,
    why,
    start: t,
    end: plus(t, days - 1),
    pace: '',
    log: [],
    tasks: steps.map((s, j) =>
      task(s, plus(t, Math.min(days - 1, [0, 2, 6][j])), ['الانطلاق', 'التنفيذ', 'المراجعة'][j]),
    ),
  }
}
export function plan(g, t) {
  const remain = Math.max(0, g.target - total(g)),
    days = dist(t, g.end) + 1
  const period = days > 14 ? 7 : 1
  const per = Math.ceil((remain / Math.max(1, Math.ceil(days / period))) * 100) / 100
  const inactive = dist(g.log.at(-1)?.date || g.start, t)
  const late = g.tasks.filter((x) => !x.done && x.date < t)
  const message = achieved(g)
    ? 'حققت هدفك. دوّن الأسلوب الذي ساعدك في المراجعة.'
    : days < 1
      ? 'انتهى الموعد. عدّل التاريخ بناءً على وقتك المتاح.'
      : late.length
        ? 'عندك مهام متأخرة. ابدأ بمهمة واحدة وجدول الباقي.'
        : inactive >= 7
          ? 'مرّ أسبوع أو أكثر دون تسجيل تقدّم. جرّب خطوة صغيرة اليوم.'
          : 'قسّم المتبقي على الوقت المتاح وسجّل تقدّمك بعد كل جلسة.'
  return { remain, days, per, period, message, late }
}
export function inPeriod(s, p, anchor) {
  const start = date(anchor),
    d = date(s)
  if (p === 'أسبوع')
    return (
      dist(plus(anchor, -((start.getDay() + 1) % 7)), s) >= 0 &&
      dist(plus(anchor, -((start.getDay() + 1) % 7)), s) < 7
    )
  return (
    start.getFullYear() === d.getFullYear() &&
    (p === 'سنة' ||
      (p === 'شهر'
        ? start.getMonth() === d.getMonth()
        : Math.floor(start.getMonth() / 3) === Math.floor(d.getMonth() / 3)))
  )
}
export function currentStreak(c, t) {
  let n = 0
  let d = c.checks.includes(t) ? t : plus(t, -1)
  while (d >= c.start && c.checks.includes(d)) {
    n++
    d = plus(d, -1)
  }
  return n
}
