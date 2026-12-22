process.env.TZ = 'Asia/Riyadh' // قيم مرجعية بتوقيت السعودية
import { describe, it, expect } from 'vitest'
import { Coordinates, CalculationMethod, PrayerTimes, Madhab } from 'adhan'
import {
  dayTimes, currentNext, fmtHMS, clampAdjust, compassRotation, hijriMonth,
  shiftHijriMonth, dueAlerts, resolveCitySync, resolveLocation, qibla, DEFAULT_PREFS,
} from './logic.js'

const RIYADH = { lat: 24.7136, lng: 46.6753, label: 'الرياض' }
const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

describe('مواقيتي — الحساب مقابل مرجع', () => {
  it('الرياض 2026-12-22 أم القرى = قيم مرجعية موثقة (مخرجات adhan نفسها بتوقيت الرياض)', () => {
    const t = Object.fromEntries(dayTimes(RIYADH, new Date(2026, 11, 22, 12), DEFAULT_PREFS).map((x) => [x.id, hhmm(x.time)]))
    expect(t).toEqual({ fajr: '05:10', sunrise: '06:34', dhuhr: '11:52', asr: '14:50', maghrib: '17:10', isha: '18:40' })
  })
  it('يطابق حساب adhan المباشر لأي طريقة مختارة', () => {
    const params = CalculationMethod.MuslimWorldLeague(); params.madhab = Madhab.Hanafi
    const ref = new PrayerTimes(new Coordinates(RIYADH.lat, RIYADH.lng), new Date(2026, 5, 15, 12), params)
    const mine = Object.fromEntries(dayTimes(RIYADH, new Date(2026, 5, 15, 12),
      { ...DEFAULT_PREFS, method: 'MuslimWorldLeague', madhab: 'Hanafi' }).map((x) => [x.id, x.time.getTime()]))
    for (const id of Object.keys(mine)) expect(mine[id]).toBe(ref[id].getTime())
  })
  it('تعديل الدقائق يزيح الصلاة وحدها ويُحصر بـ ±60', () => {
    const base = dayTimes(RIYADH, new Date(2026, 11, 22, 12), DEFAULT_PREFS)
    const adj = dayTimes(RIYADH, new Date(2026, 11, 22, 12),
      { ...DEFAULT_PREFS, adjustments: { ...DEFAULT_PREFS.adjustments, fajr: 5, isha: -3 } })
    const diff = (id) => (adj.find((x) => x.id === id).time - base.find((x) => x.id === id).time) / 60000
    expect(diff('fajr')).toBe(5); expect(diff('isha')).toBe(-3); expect(diff('dhuhr')).toBe(0)
    expect(clampAdjust(999)).toBe(60); expect(clampAdjust(-999)).toBe(-60); expect(clampAdjust('x')).toBe(0)
  })
})

describe('الحالية/القادمة عبر منتصف الليل', () => {
  it('قبل الفجر: الحالية عشاء أمس والقادمة فجر اليوم', () => {
    const r = currentNext(RIYADH, new Date(2026, 11, 22, 3, 0), DEFAULT_PREFS)
    expect(r.current.id).toBe('isha'); expect(r.current.time.getDate()).toBe(21)
    expect(r.next.id).toBe('fajr'); expect(r.next.time.getDate()).toBe(22)
    expect(r.ms).toBeGreaterThan(0)
  })
  it('بعد العشاء: القادمة فجر غد', () => {
    const r = currentNext(RIYADH, new Date(2026, 11, 22, 23, 30), DEFAULT_PREFS)
    expect(r.current.id).toBe('isha'); expect(r.next.id).toBe('fajr'); expect(r.next.time.getDate()).toBe(23)
  })
  it('بين الشروق والظهر الحالية الفجر (الشروق ليس صلاة)', () => {
    const r = currentNext(RIYADH, new Date(2026, 11, 22, 8, 0), DEFAULT_PREFS)
    expect(r.current.id).toBe('fajr'); expect(r.next.id).toBe('dhuhr')
  })
  it('العدّ س:د:ث', () => {
    expect(fmtHMS(3661000)).toBe('1:01:01'); expect(fmtHMS(61000)).toBe('1:01'); expect(fmtHMS(-5)).toBe('0:00')
  })
})

describe('القبلة لمدن معروفة', () => {
  it('الرياض ≈244°، جدة ≈96°، دبي ≈258° من الشمال', () => {
    expect(Math.round(qibla(RIYADH))).toBe(244)
    expect(Math.round(qibla({ lat: 21.4858, lng: 39.1925 }))).toBe(96)
    expect(Math.round(qibla({ lat: 25.2048, lng: 55.2708 }))).toBe(258)
  })
  it('دوران السهم مع البوصلة وبدونها', () => {
    expect(compassRotation(244, null)).toBe(244)
    expect(compassRotation(244, 244)).toBe(0)
    expect(compassRotation(10, 350)).toBe(20)
  })
})

describe('التقويم الهجري الشهري', () => {
  it('رمضان 1447: 29 أو 30 يومًا متسلسلة وأولها 1', () => {
    const cal = hijriMonth(1447, 9)
    expect([29, 30]).toContain(cal.days)
    const real = cal.cells.filter(Boolean)
    expect(real[0].d).toBe(1); expect(real[real.length - 1].d).toBe(cal.days)
    expect(real.map((c) => c.d)).toEqual(real.map((_, i) => i + 1))
  })
  it('التنقل بين الأشهر يعبر السنة', () => {
    expect(shiftHijriMonth({ y: 1447, m: 12 }, 1)).toEqual({ y: 1448, m: 1 })
    expect(shiftHijriMonth({ y: 1447, m: 1 }, -1)).toEqual({ y: 1446, m: 12 })
  })
})

describe('التنبيه والمزامنة والموقع', () => {
  const times = [{ id: 'fajr', label: 'الفجر', time: new Date(2026, 11, 22, 5, 10) },
    { id: 'sunrise', label: 'الشروق', time: new Date(2026, 11, 22, 6, 34) }]
  it('قبل الأذان وعنده، ولا شيء للشروق أو عند الإيقاف', () => {
    const n = { enabled: true, before: 10, at: true }
    expect(dueAlerts(times, new Date(2026, 11, 22, 5, 0, 30), n).map((a) => a.kind)).toEqual(['before'])
    expect(dueAlerts(times, new Date(2026, 11, 22, 5, 10, 30), n).map((a) => a.kind)).toEqual(['at'])
    expect(dueAlerts(times, new Date(2026, 11, 22, 6, 34, 30), n)).toEqual([])
    expect(dueAlerts(times, new Date(2026, 11, 22, 5, 10, 30), { ...n, enabled: false })).toEqual([])
  })
  it('مزامنة المدينة: يرث مدينة سكينة أول مرة ويتبع تغييرها، ولا يطغى على تغييرنا', () => {
    expect(resolveCitySync(DEFAULT_PREFS, 'jeddah').cityId).toBe('jeddah')
    const agreed = { ...DEFAULT_PREFS, cityId: 'jeddah', syncedCityId: 'jeddah' }
    expect(resolveCitySync(agreed, 'makkah').cityId).toBe('makkah')
    const ours = { ...DEFAULT_PREFS, cityId: 'dammam', syncedCityId: 'jeddah' }
    expect(resolveCitySync(ours, 'makkah').cityId).toBe('dammam')
    expect(resolveCitySync(DEFAULT_PREFS, 'غير-موجودة').cityId).toBe('riyadh')
  })
  it('الموقع: جلسة ثم يدوي ثم مدينة، وإحداثيات فاسدة تسقط للمدينة', () => {
    expect(resolveLocation(DEFAULT_PREFS, { lat: 1, lng: 2 }).lat).toBe(1)
    expect(resolveLocation({ ...DEFAULT_PREFS, source: 'custom', custom: { label: 'بيتي', lat: 10, lng: 20 } }).label).toBe('بيتي')
    expect(resolveLocation({ ...DEFAULT_PREFS, source: 'custom', custom: { lat: 999, lng: 0 } }).label).toBe('الرياض')
  })
})
