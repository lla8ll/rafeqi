// مواقيت الصلاة محليًا بمكتبة adhan — طريقة أم القرى، والعشاء ١٢٠ دقيقة بعد المغرب في رمضان (حسب تقويم أم القرى).
import { Coordinates, CalculationMethod, PrayerTimes, Qibla, Madhab } from 'adhan'
import { toHijri } from '../../core/hijri.js'

export const CITIES = [
  { id: 'riyadh', label: 'الرياض', lat: 24.7136, lng: 46.6753 },
  { id: 'makkah', label: 'مكة المكرمة', lat: 21.3891, lng: 39.8579 },
  { id: 'madinah', label: 'المدينة المنورة', lat: 24.4672, lng: 39.6111 },
  { id: 'jeddah', label: 'جدة', lat: 21.4858, lng: 39.1925 },
  { id: 'dammam', label: 'الدمام', lat: 26.4207, lng: 50.0888 },
  { id: 'qassim', label: 'بريدة', lat: 26.3260, lng: 43.9750 },
  { id: 'abha', label: 'أبها', lat: 18.2164, lng: 42.5053 },
  { id: 'tabuk', label: 'تبوك', lat: 28.3835, lng: 36.5662 },
  { id: 'hail', label: 'حائل', lat: 27.5114, lng: 41.7208 },
  { id: 'jazan', label: 'جازان', lat: 16.8892, lng: 42.5511 },
  { id: 'kuwait', label: 'الكويت', lat: 29.3759, lng: 47.9774 },
  { id: 'dubai', label: 'دبي', lat: 25.2048, lng: 55.2708 },
  { id: 'doha', label: 'الدوحة', lat: 25.2854, lng: 51.5310 },
  { id: 'manama', label: 'المنامة', lat: 26.2285, lng: 50.5860 },
  { id: 'muscat', label: 'مسقط', lat: 23.5880, lng: 58.3829 },
]
export const DEFAULT_CITY = CITIES[0]

export const PRAYERS = [
  { id: 'fajr', label: 'الفجر' }, { id: 'sunrise', label: 'الشروق' }, { id: 'dhuhr', label: 'الظهر' },
  { id: 'asr', label: 'العصر' }, { id: 'maghrib', label: 'المغرب' }, { id: 'isha', label: 'العشاء' },
]
const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const METHODS = [
  { id: 'UmmAlQura', label: 'أم القرى (السعودية)' },
  { id: 'MuslimWorldLeague', label: 'رابطة العالم الإسلامي' },
  { id: 'Egyptian', label: 'الهيئة المصرية العامة للمساحة' },
  { id: 'Karachi', label: 'جامعة العلوم الإسلامية — كراتشي' },
  { id: 'Kuwait', label: 'الكويت' },
  { id: 'Qatar', label: 'قطر' },
  { id: 'Dubai', label: 'الإمارات (دبي)' },
  { id: 'Turkey', label: 'الشؤون الدينية التركية' },
  { id: 'NorthAmerica', label: 'أمريكا الشمالية (ISNA)' },
  { id: 'Singapore', label: 'سنغافورة' },
  { id: 'Tehran', label: 'طهران' },
  { id: 'MoonsightingCommittee', label: 'لجنة رؤية الهلال' },
]
export const MADHABS = [{ id: 'Shafi', label: 'الشافعي/الجمهور (عصر أبكر)' }, { id: 'Hanafi', label: 'الحنفي (عصر متأخر)' }]

/**
 * مواقيت يوم. opts اختيارية (تستخدمها «مواقيتي»؛ سكينة تستدعي بلا opts فتبقى أم القرى كما هي):
 * { method: أحد METHODS، madhab: 'Shafi'|'Hanafi'، adjustments: {fajr..isha: دقائق ±} }
 */
export function prayerTimes(loc, date = new Date(), opts = loc.calculation || {}) {
  const make = CalculationMethod[opts.method] || CalculationMethod.UmmAlQura
  const params = make()
  params.madhab = Madhab[opts.madhab] || Madhab.Shafi
  if (opts.adjustments) for (const k of Object.keys(params.adjustments)) {
    const v = Number(opts.adjustments[k]); if (Number.isFinite(v)) params.adjustments[k] = Math.max(-60, Math.min(60, Math.round(v)))
  }
  if ((!opts.method || opts.method === 'UmmAlQura') && toHijri(isoOf(date)).m === 9) params.ishaInterval = 120
  const t = new PrayerTimes(new Coordinates(loc.lat, loc.lng), date, params)
  return PRAYERS.map((p) => ({ ...p, time: t[p.id] }))
}

/** الصلاة القادمة (تتجاوز الشروق) + الحالية */
export function nextPrayer(loc, now = new Date()) {
  const today = prayerTimes(loc, now).filter((p) => p.id !== 'sunrise')
  let next = today.find((p) => p.time > now)
  if (!next) { const tm = new Date(now); tm.setDate(tm.getDate() + 1); next = prayerTimes(loc, tm)[0] }
  const prev = [...today].reverse().find((p) => p.time <= now) || null
  return { next, prev, ms: next.time - now }
}

export const qibla = (loc) => Qibla(new Coordinates(loc.lat, loc.lng))

export const fmtCountdown = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(m / 60)
  return h ? `${h} س ${m % 60} د` : `${m} د`
}

/** فجر ومغرب تاريخ معيّن 'YYYY-MM-DD' (لحساب الإمساك/الإفطار والثلث الأخير) */
export function fajrMaghrib(loc, iso) {
  const t = prayerTimes(loc, new Date(`${iso}T12:00:00`))
  return { fajr: t.find((p) => p.id === 'fajr').time, maghrib: t.find((p) => p.id === 'maghrib').time }
}
