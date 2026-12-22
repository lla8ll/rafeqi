import { describe, it, expect } from 'vitest'
import {
  normalizeMed, dosesForDay, dosesBetween, dosesOn, nextDose, dueForNotification,
  applyDoseStatus, stockStatus, lowStockMeds, weeklyAdherence,
  doctorSummaryText, currentMeds, scheduleLabel,
} from './logic.js'

const times = (over = {}) => normalizeMed({
  id: 'a', name: 'دواء أ', dose: 'قرص ٥٠٠', scheduleType: 'times',
  times: ['20:00', '08:00', '08:00'], startDate: '2026-12-20', endDate: null, ...over,
})
const every8 = (over = {}) => normalizeMed({
  id: 'b', name: 'دواء ب', dose: 'كبسولة', scheduleType: 'interval',
  intervalHours: 8, startTime: '22:00', startDate: '2026-12-20', endDate: null, ...over,
})

describe('توليد جرعات الأوقات المحددة', () => {
  it('يرتب الأوقات ويزيل التكرار ويولّد جرعة لكل وقت', () => {
    expect(dosesForDay(times(), '2026-12-22').map((d) => d.scheduledAt))
      .toEqual(['2026-12-22T08:00', '2026-12-22T20:00'])
  })
  it('لا جرعات قبل البدء ولا بعد الانتهاء، ويوم الانتهاء مشمول', () => {
    const m = times({ endDate: '2026-12-25' })
    expect(dosesForDay(m, '2026-12-19')).toEqual([])
    expect(dosesForDay(m, '2026-12-25')).toHaveLength(2)
    expect(dosesForDay(m, '2026-12-26')).toEqual([])
  })
  it('المستمر بلا تاريخ انتهاء يستمر', () => {
    expect(dosesForDay(times(), '2027-06-01')).toHaveLength(2)
  })
})

describe('كل N ساعة عبر منتصف الليل', () => {
  it('كل ٨ ساعات من ٢٢:٠٠ يعبر منتصف الليل: ٢٢ ثم ٠٦ ثم ١٤ ثم ٢٢', () => {
    expect(dosesForDay(every8(), '2026-12-20').map((d) => d.time)).toEqual(['22:00'])
    expect(dosesForDay(every8(), '2026-12-21').map((d) => d.time)).toEqual(['06:00', '14:00', '22:00'])
    expect(dosesForDay(every8(), '2026-12-22').map((d) => d.time)).toEqual(['06:00', '14:00', '22:00'])
  })
  it('فاصل لا يقسم اليوم (كل ٥ ساعات) ينزاح عبر الأيام دون فقد', () => {
    const m = every8({ intervalHours: 5, startTime: '23:00' })
    const all = dosesBetween([m], '2026-12-20', '2026-12-22').map((d) => d.scheduledAt)
    expect(all).toEqual([
      '2026-12-20T23:00', '2026-12-21T04:00', '2026-12-21T09:00', '2026-12-21T14:00',
      '2026-12-21T19:00', '2026-12-22T00:00', '2026-12-22T05:00', '2026-12-22T10:00',
      '2026-12-22T15:00', '2026-12-22T20:00',
    ])
  })
  it('ينتهي عند تاريخ الانتهاء حتى وسط اليوم', () => {
    const m = every8({ endDate: '2026-12-21' })
    expect(dosesForDay(m, '2026-12-21').map((d) => d.time)).toEqual(['06:00', '14:00', '22:00'])
    expect(dosesForDay(m, '2026-12-22')).toEqual([])
  })
  it('عبر نهاية الشهر والسنة', () => {
    const m = every8({ startDate: '2026-12-31', startTime: '20:00' })
    expect(dosesBetween([m], '2026-12-31', '2027-01-01').map((d) => d.scheduledAt))
      .toEqual(['2026-12-31T20:00', '2027-01-01T04:00', '2027-01-01T12:00', '2027-01-01T20:00'])
  })
})

describe('الجرعة القادمة والتنبيه', () => {
  it('يختار أبكر غير مؤشّرة اليوم ولو متأخرة، ويتخطى المؤشّرة', () => {
    const meds = [times(), every8()]
    expect(nextDose(meds, [], '2026-12-22T09:00').scheduledAt).toBe('2026-12-22T06:00')
    const logs = [{ id: 'b@2026-12-22T06:00', medId: 'b', scheduledAt: '2026-12-22T06:00', status: 'taken' },
      { id: 'a@2026-12-22T08:00', medId: 'a', scheduledAt: '2026-12-22T08:00', status: 'missed' }]
    expect(nextDose(meds, logs, '2026-12-22T09:00').scheduledAt).toBe('2026-12-22T14:00')
  })
  it('المؤجلة تُحسب بموعد تأجيلها', () => {
    const logs = [{ id: 'a@2026-12-22T08:00', medId: 'a', scheduledAt: '2026-12-22T08:00', status: 'snoozed', snoozedUntil: '2026-12-22T08:30' }]
    const n = nextDose([times()], logs, '2026-12-22T08:05')
    expect(n.dueAt).toBe('2026-12-22T08:30')
  })
  it('بعد آخر جرعة اليوم ينتقل لغدًا، ولا شيء إن انتهى الدواء', () => {
    expect(nextDose([times()], [], '2026-12-22T21:00').scheduledAt).toBe('2026-12-22T08:00') // متأخرة اليوم أولًا
    const logs = dosesOn([times()], '2026-12-22').map((d) => ({ id: d.id, medId: 'a', scheduledAt: d.scheduledAt, status: 'taken' }))
    expect(nextDose([times()], logs, '2026-12-22T21:00').scheduledAt).toBe('2026-12-23T08:00')
    expect(nextDose([times({ endDate: '2026-12-22' })], logs, '2026-12-22T21:00')).toBeNull()
  })
  it('تنبيه فقط لما حان خلال النافذة وغير مؤشّر', () => {
    expect(dueForNotification([times()], [], '2026-12-22T08:10').map((d) => d.time)).toEqual(['08:00'])
    expect(dueForNotification([times()], [], '2026-12-22T09:00')).toEqual([])
    const logs = [{ id: 'a@2026-12-22T08:00', medId: 'a', scheduledAt: '2026-12-22T08:00', status: 'taken' }]
    expect(dueForNotification([times()], logs, '2026-12-22T08:10')).toEqual([])
  })
})

describe('التأشير والمخزون', () => {
  const med = () => times({ stock: 6, refillThreshold: 5 })
  const dose8 = () => dosesOn([med()], '2026-12-22')[0]
  it('أُخذت تنقص المخزون مرة واحدة ولو كُررت الضغطة', () => {
    let r = applyDoseStatus([med()], [], dose8(), 'taken', '2026-12-22T08:01')
    expect(r.medications[0].stock).toBe(5)
    r = applyDoseStatus(r.medications, r.doseLogs, dose8(), 'taken', '2026-12-22T08:02')
    expect(r.medications[0].stock).toBe(5)
    expect(r.doseLogs).toHaveLength(1)
  })
  it('التراجع عن أُخذت يعيد المخزون، وفاتت لا تنقصه', () => {
    let r = applyDoseStatus([med()], [], dose8(), 'taken', '2026-12-22T08:01')
    r = applyDoseStatus(r.medications, r.doseLogs, dose8(), 'missed', '2026-12-22T09:00')
    expect(r.medications[0].stock).toBe(6)
    r = applyDoseStatus(r.medications, r.doseLogs, dose8(), null, '2026-12-22T09:05')
    expect(r.doseLogs).toEqual([])
    expect(r.medications[0].stock).toBe(6)
  })
  it('التأجيل يضبط موعدًا بعد ٣٠ دقيقة ولا يمس المخزون', () => {
    const r = applyDoseStatus([med()], [], dose8(), 'snoozed', '2026-12-22T08:00')
    expect(r.doseLogs[0].snoozedUntil).toBe('2026-12-22T08:30')
    expect(r.medications[0].stock).toBe(6)
  })
  it('المخزون لا ينزل تحت الصفر، وبلا مخزون يبقى null', () => {
    const empty = times({ stock: 0 })
    expect(applyDoseStatus([empty], [], dosesOn([empty], '2026-12-22')[0], 'taken').medications[0].stock).toBe(0)
    expect(applyDoseStatus([times()], [], dose8(), 'taken').medications[0].stock).toBeNull()
  })
  it('تنبيه إعادة الشراء عند حد المخزون أو دونه', () => {
    expect(stockStatus(med()).low).toBe(false)
    expect(stockStatus(times({ stock: 5, refillThreshold: 5 })).low).toBe(true)
    expect(stockStatus(times({ stock: 4 })).daysLeft).toBe(2)
    expect(stockStatus(times())).toBeNull()
    expect(lowStockMeds([times({ stock: 3 }), every8({ stock: 30 })], '2026-12-22').map((m) => m.id)).toEqual(['a'])
  })
})

describe('الالتزام الأسبوعي', () => {
  it('يحسب المستحق حتى الآن فقط ونسبته', () => {
    const meds = [times()] // جرعتان يوميًا من ٢٠ ديسمبر
    const logs = [
      { id: 'a@2026-12-21T08:00', medId: 'a', scheduledAt: '2026-12-21T08:00', status: 'taken' },
      { id: 'a@2026-12-21T20:00', medId: 'a', scheduledAt: '2026-12-21T20:00', status: 'missed' },
      { id: 'a@2026-12-22T08:00', medId: 'a', scheduledAt: '2026-12-22T08:00', status: 'taken' },
    ]
    const w = weeklyAdherence(meds, logs, '2026-12-22T12:00')
    // أيام قبل البدء (١٦–١٩) صفر، ٢٠: جرعتان غير مؤشّرتين، ٢١: واحدة/واحدة، ٢٢: الصباح فقط مستحق
    expect(w.days.map((d) => d.due)).toEqual([0, 0, 0, 0, 2, 2, 1])
    expect(w).toMatchObject({ due: 5, taken: 2, missed: 1, pending: 2, pct: 40 })
  })
  it('بلا أدوية النسبة null لا صفر مضلل', () => {
    expect(weeklyAdherence([], [], '2026-12-22T12:00').pct).toBeNull()
  })
})

describe('ملخص الطبيب', () => {
  it('الأدوية الحالية ومواعيدها فقط دون منتهٍ أو مخزون أو التزام', () => {
    const meds = [times({ note: 'مع الأكل', stock: 3 }), every8(),
      times({ id: 'c', name: 'منتهٍ', endDate: '2026-12-21' })]
    const text = doctorSummaryText(meds, '2026-12-22')
    expect(text).toContain('دواء أ')
    expect(text).toContain('يوميًا 08:00 · 20:00')
    expect(text).toContain('كل 8 ساعات من 22:00')
    expect(text).toContain('مع الأكل')
    expect(text).not.toContain('منتهٍ')
    expect(text).not.toContain('مخزون')
    expect(currentMeds(meds, '2026-12-22')).toHaveLength(2)
  })
  it('وصف الجدول بالعربية', () => {
    expect(scheduleLabel(every8({ intervalHours: 1 }))).toContain('كل 1 ساعة')
    expect(scheduleLabel(times())).toBe('يوميًا 08:00 · 20:00')
  })
})

describe('تنقية المدخلات', () => {
  it('يرفض بلا اسم أو بلا أوقات أو بلا بدء، ويصلح الباقي', () => {
    expect(normalizeMed({ id: 'x', startDate: '2026-01-01', times: ['08:00'] })).toBeNull()
    expect(normalizeMed({ id: 'x', name: 'د', startDate: '2026-01-01', times: ['99:99'] })).toBeNull()
    expect(normalizeMed({ id: 'x', name: 'د', times: ['08:00'] })).toBeNull()
    const m = normalizeMed({ id: 'x', name: ' د ', startDate: '2026-01-02', endDate: '2026-01-01', times: ['08:00'], stock: -3 })
    expect(m).toMatchObject({ name: 'د', endDate: null, stock: 0 })
  })
})
