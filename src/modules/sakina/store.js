import { optsOf } from '../prayer/logic.js'
import { useEffect, useState } from 'react'
import { useStore, useCollection } from '../../core/storage.js'
import { todayISO } from '../../core/format.js'
import { getPosition } from '../../core/geo.js'
import { CITIES, DEFAULT_CITY, prayerTimes } from './prayer.js'
import { formatCount } from '../../core/plural.js'

export const NS = 'sakina'
export const ACCENT = '#15803d'

export const DEFAULT_SETTINGS = {
  cityId: 'riyadh', useGps: true, maxNotif: 4, notify: true,
  sleepFrom: '23:30', sleepTo: '05:30', // نومك (حتى لو بعد الفجر)
  work: false, workDays: [0, 1, 2, 3, 4], workFrom: '08:00', workTo: '16:00', flexible: false,
  adhkarTimes: { sabah: 'afterFajr', masa: 'afterAsr' },
}
export const useSettings = () => {
  const [s, set] = useStore(NS, 'settings', DEFAULT_SETTINGS)
  return [{ ...DEFAULT_SETTINGS, ...s }, (p) => set((x) => ({ ...DEFAULT_SETTINGS, ...x, ...p }))]
}

/** الموقع: GPS إن سُمح، وإلا المدينة المختارة (الرياض افتراضيًا) */
export function useLocation() {
  const [s] = useSettings()
  const city = CITIES.find((c) => c.id === s.cityId) || DEFAULT_CITY
  const [prefs] = useStore('prayer', 'prefs', null)
  const [gps, setGps] = useState(null)
  useEffect(() => {
    if (!s.useGps) { setGps(null); return }
    let alive = true
    getPosition({ timeout: 6000 }).then((p) => { if (alive && !p.fallback) setGps({ lat: p.lat, lng: p.lng, label: 'موقعك الحالي' }) })
    return () => { alive = false }
  }, [s.useGps])
  // Reuse calculation preferences while respecting independent GPS consent.
  const loc = (s.useGps && gps) || { lat: city.lat, lng: city.lng, label: city.label }
  return prefs ? { ...loc, calculation: optsOf(prefs) } : loc
}

export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t) }, [ms])
  return now
}

/** سجل اليوم: { sabah, masa, sleep, waking, prayer, wird, fasted, taraweeh, istighfar } */
export function useDayLog(iso = todayISO()) {
  const [log, setLog] = useStore(NS, 'log', {})
  const day = log[iso] || {}
  const patch = (p) => setLog((l) => ({ ...l, [iso]: { ...(l[iso] || {}), ...(typeof p === 'function' ? p(l[iso] || {}) : p) } }))
  return [day, patch, log]
}

export const useCustomAdhkar = () => useCollection(NS, 'customAdhkar', [])
export const useIbadat = () => useCollection(NS, 'ibadat', [])
export const useKhatmas = () => useCollection(NS, 'khatmas', [])
export const useRelatives = () => useCollection(NS, 'relatives', [])
export const useSadaqat = () => useCollection(NS, 'sadaqat', [])
export const useZakat = () => useStore(NS, 'zakat', { hawlDate: '', cash: '', gold: '', silver: '', trade: '', receivables: '', debts: '', goldPrice: '' })
export const useQada = () => useStore(NS, 'qada', { owed: 0, done: 0 })
export const useGoals = () => useStore(NS, 'goals', [])

export const RELATIONS = ['الأم', 'الأب', 'الأجداد', 'الإخوة', 'الأخوات', 'الأبناء والبنات', 'الأعمام', 'العمّات', 'الأخوال', 'الخالات', 'أبناء العم والخال', 'أخرى']
export const SADAQA_TYPES = [
  { id: 'money', label: 'مال', emoji: '💵' }, { id: 'time', label: 'وقت', emoji: '⏳' }, { id: 'service', label: 'خدمة', emoji: '🤝' },
  { id: 'word', label: 'كلمة طيبة', emoji: '💬' }, { id: 'smile', label: 'ابتسامة', emoji: '🙂' }, { id: 'water', label: 'سقيا ماء', emoji: '💧' },
  { id: 'jariya', label: 'صدقة جارية', emoji: '🌳' }, { id: 'food', label: 'إطعام', emoji: '🍲' },
]
// أفكار عملية عامة (ليست نصوصًا شرعية)
export const SADAQA_IDEAS = [
  'اشترِ قارورة ماء لعامل في الطريق.', 'ساعد أحد والديك في مهمة بدون ما يطلب.', 'أرسل رسالة طيبة لصديق انقطعت عنه.',
  'تبرّع بمبلغ صغير عبر منصة موثوقة.', 'ابتسم وسلّم على من تقابله اليوم.', 'أطعم طائرًا أو قطة.', 'علّم أحدًا مهارة تعرفها.',
  'شارك في سقيا مسجد قريب.', 'أهدِ كتابًا نافعًا.', 'ارفع أذى عن الطريق.', 'ادعُ لشخص في ظهر الغيب.', 'تصدّق بملابس لا تحتاجها.',
]
export const ideaOfDay = (iso = todayISO()) => SADAQA_IDEAS[Math.abs([...iso].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % SADAQA_IDEAS.length]

export const MUSHAF_PAGES = 604

/** خطة الختمة: الصفحات المطلوبة اليوم */
export function khatmaToday(k, today = todayISO()) {
  const done = k.page || 0
  const left = Math.max(0, MUSHAF_PAGES - done)
  if (!left) return { left: 0, perDay: 0, daysLeft: 0 }
  let perDay
  let daysLeft
  if (k.mode === 'pages') { perDay = Math.max(1, +k.pagesPerDay || 5); daysLeft = Math.ceil(left / perDay) }
  else {
    const end = k.mode === 'date' ? k.endDate : (() => { const d = new Date(`${k.start}T12:00:00`); d.setDate(d.getDate() + (+k.days || 30) - 1); return d.toISOString().slice(0, 10) })()
    daysLeft = Math.max(1, Math.round((new Date(`${end}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000) + 1)
    perDay = Math.ceil(left / daysLeft)
  }
  return { left, perDay, daysLeft }
}

export function minutesOf(hhmm) { const [h, m] = (hhmm || '0:0').split(':').map(Number); return h * 60 + m }
/** هل الوقت الآن داخل النوم أو الدوام؟ (لإيقاف التنبيهات) */
export function isQuiet(s, now = new Date()) {
  const cur = now.getHours() * 60 + now.getMinutes()
  const inRange = (a, b) => (a <= b ? cur >= a && cur < b : cur >= a || cur < b)
  if (inRange(minutesOf(s.sleepFrom), minutesOf(s.sleepTo))) return 'sleep'
  if (s.work && !s.flexible && s.workDays.includes(now.getDay()) && inRange(minutesOf(s.workFrom), minutesOf(s.workTo))) return 'work'
  return null
}

/** «الآن»: شيء واحد تفعله في وقته + «باقي يومك» */
export function planNow(loc, now, day, { tomorrowFast, khatmaLeft } = {}) {
  const t = Object.fromEntries(prayerTimes(loc, now).map((p) => [p.id, p.time]))
  const min = (n) => n * 60000
  const items = []
  const add = (id, title, hint, from, to, done) => items.push({ id, title, hint, from, to, done: !!done })
  add('sabah', 'أذكار الصباح', 'من حصن المسلم', t.fajr, new Date(t.dhuhr.getTime() - min(10)), day.sabah)
  add('duha', 'صلاة الضحى', 'بعد ارتفاع الشمس إلى قبيل الظهر', new Date(t.sunrise.getTime() + min(15)), new Date(t.dhuhr.getTime() - min(10)), day.duha)
  add('masa', 'أذكار المساء', 'من حصن المسلم', t.asr, new Date(t.isha.getTime()), day.masa)
  if (tomorrowFast) add('niyya', `غدًا ${tomorrowFast}`, 'تسحّر وانوِ الصيام', t.maghrib, new Date(now.getTime() + min(24 * 60)), day.niyya)
  if (khatmaLeft) add('wird', `وردك: ${formatCount(khatmaLeft, 'page')}`, 'من ختمتك الحالية', t.fajr, new Date(t.isha.getTime() + min(180)), day.wirdDone)
  add('sleep', 'أذكار النوم', 'قبل أن تنام', t.isha, new Date(t.isha.getTime() + min(6 * 60)), day.sleep)
  const active = items.filter((i) => !i.done && i.from <= now && now < i.to)
  const upcoming = items.filter((i) => !i.done && i.from > now).sort((a, b) => a.from - b.from)
  const nowItem = active[0] || null
  const rest = [...active.slice(1), ...upcoming].slice(0, 3)
  return { nowItem, rest, items }
}
