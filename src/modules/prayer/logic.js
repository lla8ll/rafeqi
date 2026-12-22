// «مواقيتي» — منطق نقي. الحساب نفسه من سكينة (src/modules/sakina/prayer.js، مكتبة adhan)
// حتى لا يتكرر حساب ولا تختلف المواقيت بين القسمين؛ هنا فقط: الحالية/القادمة عبر
// منتصف الليل، العدّ، التقويم الهجري الشهري، التحقق، وقرار مزامنة المدينة مع سكينة.
import { prayerTimes, qibla, CITIES, DEFAULT_CITY, PRAYERS, METHODS, MADHABS } from '../sakina/prayer.js'
import { toHijri, fromHijri, HIJRI_MONTHS } from '../../core/hijri.js'

export { CITIES, DEFAULT_CITY, PRAYERS, METHODS, MADHABS, qibla }
export const NS = 'prayer'
export const ACCENT = '#0e7490'

export const DEFAULT_PREFS = {
  cityId: 'riyadh', // تُزامَن مع مدينة سكينة (نفس المعنى) — انظر resolveCitySync
  syncedCityId: null, // آخر مدينة اتفق عليها القسمان
  source: 'city', // 'city' | 'custom' (إحداثيات يدوية) | 'gps' (محفوظة بموافقة صريحة فقط)
  custom: null, // { label, lat, lng }
  gps: null, // { lat, lng } — لا يُحفظ إلا بزر «احفظ موقعي»
  method: 'UmmAlQura',
  madhab: 'Shafi',
  adjustments: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  notify: { enabled: false, before: 10, at: true },
}

export const normalizePrefs = (p) => ({
  ...DEFAULT_PREFS, ...(p || {}),
  adjustments: { ...DEFAULT_PREFS.adjustments, ...(p?.adjustments || {}) },
  notify: { ...DEFAULT_PREFS.notify, ...(p?.notify || {}) },
})

export const validCoords = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180

/** الموقع الفعّال من التفضيلات (+ موقع جلسة غير محفوظ يسبق الكل إن وُجد) */
export function resolveLocation(prefs, sessionLoc = null) {
  if (sessionLoc && validCoords(sessionLoc.lat, sessionLoc.lng)) return { ...sessionLoc, label: sessionLoc.label || 'موقعك الحالي (هذه الجلسة فقط)' }
  const p = normalizePrefs(prefs)
  if (p.source === 'custom' && p.custom && validCoords(p.custom.lat, p.custom.lng))
    return { lat: p.custom.lat, lng: p.custom.lng, label: p.custom.label || 'إحداثيات يدوية' }
  if (p.source === 'gps' && p.gps && validCoords(p.gps.lat, p.gps.lng))
    return { lat: p.gps.lat, lng: p.gps.lng, label: 'موقعك المحفوظ' }
  const city = CITIES.find((c) => c.id === p.cityId) || DEFAULT_CITY
  return { lat: city.lat, lng: city.lng, label: city.label, cityId: city.id }
}

export const optsOf = (prefs) => {
  const p = normalizePrefs(prefs)
  return { method: p.method, madhab: p.madhab, adjustments: p.adjustments }
}

/** مواقيت يوم (الخمس + الشروق) مع الطريقة والتعديلات */
export const dayTimes = (loc, date, prefs) => prayerTimes(loc, date, optsOf(prefs))

/**
 * الحالية والقادمة (الشروق لا يُعدّ صلاة حالية/قادمة) — تعبر منتصف الليل:
 * قبل الفجر الحالية عشاء أمس، وبعد العشاء القادمة فجر غد.
 */
export function currentNext(loc, now = new Date(), prefs) {
  const opts = optsOf(prefs)
  const only = (d) => prayerTimes(loc, d, opts).filter((x) => x.id !== 'sunrise')
  const today = only(now)
  const next = today.find((x) => x.time > now)
  const current = [...today].reverse().find((x) => x.time <= now)
  if (next && current) return { current, next, ms: next.time - now }
  if (!next) {
    const tm = new Date(now); tm.setDate(tm.getDate() + 1)
    const n = only(tm)[0]
    return { current: today[today.length - 1], next: n, ms: n.time - now }
  }
  const yd = new Date(now); yd.setDate(yd.getDate() - 1)
  const y = only(yd)
  return { current: y[y.length - 1], next, ms: next.time - now }
}

/** عدّ تنازلي س:د:ث */
export function fmtHMS(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  const p2 = (n) => String(n).padStart(2, '0')
  return h ? `${h}:${p2(m)}:${p2(sec)}` : `${m}:${p2(sec)}`
}

export const clampAdjust = (v) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.max(-60, Math.min(60, n)) : 0
}

/** زاوية السهم على الشاشة: بلا بوصلة = الزاوية من الشمال، ومعها = الفرق عن اتجاه الجهاز */
export const compassRotation = (qiblaDeg, heading) =>
  heading == null || !Number.isFinite(heading) ? qiblaDeg : ((qiblaDeg - heading) % 360 + 360) % 360

const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** تقويم هجري شهري (أم القرى): خلايا بفراغات بداية الأسبوع (الأحد أولًا) */
export function hijriMonth(y, m) {
  const firstIso = fromHijri(y, m, 1)
  if (!firstIso) return { y, m, label: `${HIJRI_MONTHS[m - 1]} ${y} هـ`, cells: [], days: 0 }
  const start = new Date(`${firstIso}T12:00:00`)
  const cells = Array.from({ length: start.getDay() }, () => null)
  let days = 0
  for (let i = 0; i < 31; i++) {
    const d = new Date(start); d.setDate(d.getDate() + i)
    const iso = isoOf(d)
    const h = toHijri(iso)
    if (h.y !== y || h.m !== m) break
    cells.push({ d: h.d, iso, weekday: d.getDay() })
    days++
  }
  return { y, m, label: `${HIJRI_MONTHS[m - 1]} ${y} هـ`, cells, days }
}

export const shiftHijriMonth = ({ y, m }, delta) => {
  const t = y * 12 + (m - 1) + delta
  return { y: Math.floor(t / 12), m: (t % 12) + 1 }
}

/**
 * تنبيهات مستحقة الآن (نقي، يُختبر): قبل الأذان بـ before دقيقة، وعنده إن فُعّل.
 * نافذة الالتقاط دقيقتان حتى لا يفوت مع تبويب بطيء؛ منع التكرار بذاكرة الجلسة في الواجهة.
 */
export function dueAlerts(times, now, notify) {
  if (!notify?.enabled) return []
  const out = []
  for (const t of times) {
    if (t.id === 'sunrise') continue
    const diff = t.time - now
    if (notify.before > 0 && diff <= notify.before * 60000 && diff > notify.before * 60000 - 120000)
      out.push({ key: `${isoOf(t.time)}:${t.id}:before`, prayer: t, kind: 'before' })
    if (notify.at && diff <= 0 && diff > -120000)
      out.push({ key: `${isoOf(t.time)}:${t.id}:at`, prayer: t, kind: 'at' })
  }
  return out
}

/**
 * مزامنة المدينة مع سكينة: المدينة نفس المعنى في القسمين فتُشارك، وباقي تفضيلات
 * «مواقيتي» (طريقة/تعديلات/تنبيه/إحداثيات) لا مقابل لها في سكينة فتبقى هنا فقط.
 * إن غيّرت سكينة مدينتها منذ آخر اتفاق ولم نغيّرها نحن، نتبع سكينة؛ والعكس يُكتب
 * لسكينة عند تغييرنا (في الواجهة) دون مسّ بقية إعداداتها.
 */
export function resolveCitySync(prefs, sakinaCityId) {
  const p = normalizePrefs(prefs)
  if (!sakinaCityId || !CITIES.some((c) => c.id === sakinaCityId)) return p
  if (p.syncedCityId == null) return { ...p, cityId: sakinaCityId, syncedCityId: sakinaCityId }
  if (sakinaCityId !== p.syncedCityId && p.cityId === p.syncedCityId)
    return { ...p, cityId: sakinaCityId, syncedCityId: sakinaCityId }
  return p
}
