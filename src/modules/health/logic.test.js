import { describe, it, expect } from 'vitest'
import {
  normalizeMeasurement, normalizeMeasurements, seriesOf, latestMeasurement,
  measureLabel, normalizeRanges, isOutOfRange, hasRange, trendPoints,
  normalizeProfile, profileFilled,
  normalizeAppointment, sortAppointments, isSoonAppt, daysUntilAppt,
  nextAppointment, agendaTaskFor, upsertAgendaTask, agendaTaskId,
} from './logic.js'

const w = (id, at, value, extra = {}) => ({ id, type: 'weight', at, value, ...extra })
const bp = (id, at, value, value2) => ({ id, type: 'bp', at, value, value2 })

describe('قياساتي — تنقية وترتيب', () => {
  it('يقبل الأنواع الأربعة ويرفض الناقص', () => {
    expect(normalizeMeasurement(w('1', '2026-12-20T08:00', 80))).toMatchObject({ value: 80, value2: null })
    expect(normalizeMeasurement(bp('2', '2026-12-20T08:00', 120, 80))).toMatchObject({ value: 120, value2: 80 })
    expect(normalizeMeasurement({ id: '3', type: 'glucose', at: '2026-12-20T08:00', value: '95' }).value).toBe(95)
    expect(normalizeMeasurement({ id: '4', type: 'pulse', at: '2026-12-20T08:00', value: 72 })).toBeTruthy()
    expect(normalizeMeasurement(bp('5', '2026-12-20T08:00', 120))).toBeNull() // ضغط بلا انبساطي
    expect(normalizeMeasurement(w('6', '2026-12-20', 80))).toBeNull() // بلا وقت
    expect(normalizeMeasurement(w('7', '2026-12-20T08:00', 0))).toBeNull()
    expect(normalizeMeasurement({ id: '8', type: 'temp', at: '2026-12-20T08:00', value: 37 })).toBeNull()
  })
  it('يرتب الأحدث أولًا والسلسلة من الأقدم', () => {
    const list = [w('a', '2026-12-18T08:00', 82), w('b', '2026-12-20T08:00', 80), bp('c', '2026-12-19T08:00', 120, 80)]
    expect(normalizeMeasurements(list).map((m) => m.id)).toEqual(['b', 'c', 'a'])
    expect(seriesOf(list, 'weight').map((m) => m.id)).toEqual(['a', 'b'])
    expect(latestMeasurement(list).id).toBe('b')
    expect(latestMeasurement([])).toBeNull()
  })
  it('تسمية القياس', () => {
    expect(measureLabel(normalizeMeasurement(bp('1', '2026-12-20T08:00', 120, 80)))).toBe('ضغط الدم 120/80 مم زئبق')
    expect(measureLabel(normalizeMeasurement(w('1', '2026-12-20T08:00', 80.5)))).toBe('الوزن 80.5 كغ')
  })
})

describe('حدود التنبيه الوصفية', () => {
  it('خارج النطاق الذي حدده المستخدم فقط، والحدود اختيارية', () => {
    const ranges = { weight: { min: 70, max: 85 } }
    expect(isOutOfRange(normalizeMeasurement(w('1', '2026-12-20T08:00', 90)), ranges)).toBe(true)
    expect(isOutOfRange(normalizeMeasurement(w('1', '2026-12-20T08:00', 65)), ranges)).toBe(true)
    expect(isOutOfRange(normalizeMeasurement(w('1', '2026-12-20T08:00', 80)), ranges)).toBe(false)
    expect(isOutOfRange(normalizeMeasurement(w('1', '2026-12-20T08:00', 900)), {})).toBe(false) // بلا حدود لا تنبيه
    expect(isOutOfRange(normalizeMeasurement(w('1', '2026-12-20T08:00', 90)), { weight: { max: 85 } })).toBe(true)
  })
  it('الضغط يفحص الانقباضي والانبساطي كلًا بحدوده', () => {
    const ranges = { bp: { max: 130, max2: 85 } }
    expect(isOutOfRange(normalizeMeasurement(bp('1', '2026-12-20T08:00', 120, 90)), ranges)).toBe(true)
    expect(isOutOfRange(normalizeMeasurement(bp('1', '2026-12-20T08:00', 140, 80)), ranges)).toBe(true)
    expect(isOutOfRange(normalizeMeasurement(bp('1', '2026-12-20T08:00', 120, 80)), ranges)).toBe(false)
  })
  it('يصحح الحدود المنعكسة ويعرف وجودها', () => {
    expect(normalizeRanges({ weight: { min: 90, max: 70 } }).weight).toMatchObject({ min: 70, max: 90 })
    expect(hasRange({ pulse: { max: 100 } }, 'pulse')).toBe(true)
    expect(hasRange({}, 'pulse')).toBe(false)
    expect(normalizeRanges(null).glucose).toEqual({ min: null, max: null, min2: null, max2: null })
  })
})

describe('رسم الاتجاه SVG', () => {
  it('نقاط داخل الصندوق وخط ثانٍ للضغط', () => {
    const s = seriesOf([bp('a', '2026-12-18T08:00', 120, 80), bp('b', '2026-12-20T08:00', 130, 85)], 'bp')
    const t = trendPoints(s, 300, 80, 8)
    expect(t.points.split(' ')).toHaveLength(2)
    expect(t.points2.split(' ')).toHaveLength(2)
    expect(t.min).toBe(80); expect(t.max).toBe(130)
  })
  it('قيمة واحدة أو متساوية لا تكسر الرسم', () => {
    expect(trendPoints([normalizeMeasurement(w('a', '2026-12-20T08:00', 80))]).points).toContain(',')
    const flat = trendPoints(seriesOf([w('a', '2026-12-18T08:00', 80), w('b', '2026-12-20T08:00', 80)], 'weight'))
    expect(flat.points.split(' ')).toHaveLength(2)
    expect(trendPoints([])).toEqual({ points: '', points2: '', min: null, max: null })
  })
})

describe('ملفي الصحي', () => {
  it('تنقية وفصيلة دم معروفة فقط', () => {
    const p = normalizeProfile({ bloodType: 'O+', allergies: ' بنسلين ', emergencyName: 'سارة', emergencyPhone: '05x' })
    expect(p).toMatchObject({ bloodType: 'O+', allergies: 'بنسلين', emergencyName: 'سارة' })
    expect(normalizeProfile({ bloodType: 'X' }).bloodType).toBe('')
    expect(profileFilled({})).toBe(false)
    expect(profileFilled({ chronic: 'ربو' })).toBe(true)
  })
})

describe('مواعيدي الطبية', () => {
  const a = (id, date, extra = {}) => ({ id, kind: 'visit', title: `موعد ${id}`, date, ...extra })
  it('تنقية وترتيب: القادم الأقرب ثم المنتهي الأحدث', () => {
    expect(normalizeAppointment({ id: 'x', title: '', date: '2026-12-25' })).toBeNull()
    expect(normalizeAppointment(a('x', '2026-12-25', { kind: 'zzz', status: 'zzz', time: '99:99' })))
      .toMatchObject({ kind: 'visit', status: 'upcoming', time: '' })
    const list = [a('late', '2026-12-30'), a('soon', '2026-12-24', { time: '09:00' }),
      a('done', '2026-12-20', { status: 'done' }), a('cancelled', '2026-12-21', { status: 'cancelled' })]
    expect(sortAppointments(list).map((x) => x.id)).toEqual(['soon', 'late', 'cancelled', 'done'])
  })
  it('تنبيه الاقتراب خلال ٧ أيام للقادم فقط', () => {
    const today = '2026-12-22'
    expect(daysUntilAppt(normalizeAppointment(a('1', '2026-12-29')), today)).toBe(7)
    expect(isSoonAppt(normalizeAppointment(a('1', '2026-12-29')), today)).toBe(true)
    expect(isSoonAppt(normalizeAppointment(a('1', '2026-12-22')), today)).toBe(true)
    expect(isSoonAppt(normalizeAppointment(a('1', '2026-12-30')), today)).toBe(false)
    expect(isSoonAppt(normalizeAppointment(a('1', '2026-12-21')), today)).toBe(false)
    expect(isSoonAppt(normalizeAppointment(a('1', '2026-12-24', { status: 'cancelled' })), today)).toBe(false)
  })
  it('أقرب موعد قادم يتجاوز الفائت والمنتهي', () => {
    const list = [a('past', '2026-12-20'), a('done', '2026-12-23', { status: 'done' }), a('next', '2026-12-25')]
    expect(nextAppointment(list, '2026-12-22').id).toBe('next')
    expect(nextAppointment([], '2026-12-22')).toBeNull()
  })
  it('ربط أجندتي: مهمة بمعرّف حتمي دون تكرار ودون مسّ البقية', () => {
    const appt = a('m1', '2026-12-25', { title: 'مراجعة أسنان', place: 'عيادة النور', time: '10:00' })
    const task = agendaTaskFor(appt)
    expect(task).toMatchObject({ id: agendaTaskId('m1'), due: '2026-12-25', done: false })
    expect(task.title).toContain('مراجعة أسنان')
    const tasks = [{ id: 'other', title: 'مهمة أخرى', due: '2026-12-23', priority: 'normal', done: false }]
    const once = upsertAgendaTask(tasks, appt)
    const twice = upsertAgendaTask(once, { ...appt, date: '2026-12-26' })
    expect(twice).toHaveLength(2)
    expect(twice.find((t) => t.id === 'other').title).toBe('مهمة أخرى')
    expect(twice.find((t) => t.id === agendaTaskId('m1')).due).toBe('2026-12-26')
  })
})
