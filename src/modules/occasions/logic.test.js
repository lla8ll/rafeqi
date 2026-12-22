import { describe, it, expect } from 'vitest'
import {
  daysBetween, addDays, gregOccurrenceInYear, hijriOccurrenceInYear, nextOccurrence,
  daysUntil, countdownLabel, splitOccasions, nearestOccasion, reminderDate,
  remindersDue, importFromHuqooq,
} from './logic.js'
import { toHijri, fromHijri } from '../../core/hijri.js'

const occ = (patch) => ({ id: 'x', title: 'مناسبة', date: '2026-06-15', calendar: 'greg', yearly: false, category: 'family', ...patch })

describe('حساب الأيام عبر حدود السنة', () => {
  it('يعبر نهاية السنة والشهر الكبيس', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(daysBetween('2027-01-02', '2026-12-30')).toBe(-3)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2) // 2028 كبيسة
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1)
    expect(daysBetween('2026-12-22', '2026-12-22')).toBe(0)
  })
  it('addDays يعبر السنة', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })
})

describe('صياغة العدّ التنازلي', () => {
  it('اليوم وغدًا وأمس', () => {
    expect(countdownLabel(0)).toBe('اليوم')
    expect(countdownLabel(1)).toBe('غدًا')
    expect(countdownLabel(-1)).toBe('أمس')
  })
  it('بعد/منذ بصيغ الجمع الصحيحة', () => {
    expect(countdownLabel(2)).toBe('بعد يومين')
    expect(countdownLabel(3)).toBe('بعد 3 أيام')
    expect(countdownLabel(10)).toBe('بعد 10 أيام')
    expect(countdownLabel(11)).toBe('بعد 11 يومًا')
    expect(countdownLabel(365)).toBe('بعد 365 يومًا')
    expect(countdownLabel(-2)).toBe('منذ يومين')
    expect(countdownLabel(-5)).toBe('منذ 5 أيام')
    expect(countdownLabel(-30)).toBe('منذ 30 يومًا')
  })
})

describe('التكرار السنوي الميلادي', () => {
  it('يتجدد تلقائيًا بعد مروره، عبر حدود السنة', () => {
    const o = occ({ date: '2020-01-05', yearly: true })
    expect(nextOccurrence(o, '2026-12-22')).toBe('2027-01-05')
    expect(daysUntil(o, '2026-12-22')).toBe(14)
    expect(nextOccurrence(o, '2027-01-05')).toBe('2027-01-05') // اليوم نفسه
    expect(nextOccurrence(o, '2027-01-06')).toBe('2028-01-05') // غدًا يتجدد للسنة التالية
  })
  it('لا يسبق أول حدوث تاريخه الأصلي', () => {
    const o = occ({ date: '2027-06-01', yearly: true })
    expect(nextOccurrence(o, '2026-12-22')).toBe('2027-06-01')
  })
  it('29 فبراير يصبح 28 في غير الكبيسة ويعود 29 في الكبيسة', () => {
    const o = occ({ date: '2024-02-29', yearly: true })
    expect(gregOccurrenceInYear('2024-02-29', 2027)).toBe('2027-02-28')
    expect(gregOccurrenceInYear('2024-02-29', 2028)).toBe('2028-02-29')
    expect(nextOccurrence(o, '2027-02-28')).toBe('2027-02-28')
    expect(nextOccurrence(o, '2027-03-01')).toBe('2028-02-29')
  })
  it('غير السنوية تبقى على تاريخها ولو مضى', () => {
    const o = occ({ date: '2026-01-01' })
    expect(nextOccurrence(o, '2026-12-22')).toBe('2026-01-01')
    expect(daysUntil(o, '2026-12-22')).toBeLessThan(0)
  })
})

describe('التكرار السنوي الهجري', () => {
  it('1 رمضان يتجدد بنفس اليوم الهجري كل سنة', () => {
    const first = fromHijri(1447, 9, 1) // 2026-02-18
    const o = occ({ date: first, calendar: 'hijri', yearly: true })
    expect(nextOccurrence(o, first)).toBe(first)
    const next = nextOccurrence(o, addDays(first, 1))
    expect(next).toBe(fromHijri(1448, 9, 1)) // 2027-02-08
    expect(toHijri(next)).toMatchObject({ m: 9, d: 1 })
    // السنة الهجرية أقصر من الميلادية بنحو 11 يومًا
    expect(daysBetween(first, next)).toBeGreaterThanOrEqual(353)
    expect(daysBetween(first, next)).toBeLessThanOrEqual(355)
  })
  it('يوم 30 في شهر هجري من 29 يومًا يُقرب لآخر يوم', () => {
    // 30 ذو الحجة 1446 موجود؟ نبني من سنة فيها الشهر 30 ثم نتحقق من سنة يكون فيها 29
    let base = null
    for (let y = 1440; y < 1460 && !base; y++) {
      const iso = fromHijri(y, 12, 30)
      if (toHijri(iso).d === 30) base = { y, iso }
    }
    expect(base).toBeTruthy()
    for (let y = base.y + 1; y < base.y + 12; y++) {
      const cand = hijriOccurrenceInYear(base.iso, y)
      const h = toHijri(cand)
      expect(h.y).toBe(y)
      expect(h.m).toBe(12)
      expect([29, 30]).toContain(h.d) // لا يقفز للشهر التالي أبدًا
    }
  })
  it('الهجرية غير السنوية لا تتجدد', () => {
    const o = occ({ date: '2026-02-18', calendar: 'hijri', yearly: false })
    expect(nextOccurrence(o, '2026-12-22')).toBe('2026-02-18')
  })
})

describe('الترتيب والأرشيف', () => {
  const items = [
    occ({ id: 'past-old', title: 'قديمة', date: '2025-01-01' }),
    occ({ id: 'far', title: 'بعيدة', date: '2027-03-01' }),
    occ({ id: 'today', title: 'اليوم', date: '2026-12-22' }),
    occ({ id: 'past-new', title: 'أمس', date: '2026-12-21' }),
    occ({ id: 'yearly', title: 'سنوية', date: '2020-12-25', yearly: true }),
    occ({ id: 'bad', title: 'تالفة', date: 'ليس تاريخًا' }),
  ]
  it('القادمة بالأقرب (والسنوية متجددة) والماضية بالأحدث، والتالفة تُستبعد', () => {
    const { upcoming, past } = splitOccasions(items, '2026-12-22')
    expect(upcoming.map((o) => o.id)).toEqual(['today', 'yearly', 'far'])
    expect(upcoming[1].next).toBe('2026-12-25')
    expect(upcoming[1].days).toBe(3)
    expect(past.map((o) => o.id)).toEqual(['past-new', 'past-old'])
  })
  it('الأقرب للويدجت، وفارغًا عند عدم وجود مناسبات', () => {
    expect(nearestOccasion(items, '2026-12-22').id).toBe('today')
    expect(nearestOccasion([], '2026-12-22')).toBeNull()
    expect(nearestOccasion([occ({ date: '2020-01-01' })], '2026-12-22')).toBeNull()
  })
})

describe('موعد التذكير', () => {
  it('قبل المناسبة بعدد الأيام المختار، عبر حدود السنة', () => {
    const o = occ({ date: '2027-01-03', remindDays: 5 })
    expect(reminderDate(o, '2026-12-22')).toBe('2026-12-29')
    expect(reminderDate(occ({ remindDays: null }), '2026-12-22')).toBeNull()
    expect(reminderDate(occ({ date: '2026-12-25', remindDays: 0 }), '2026-12-22')).toBe('2026-12-25')
  })
  it('مستحق داخل النافذة مرة واحدة لكل حدوث، لا قبلها ولا مكررًا', () => {
    const o = occ({ id: 'a', date: '2026-12-25', remindDays: 3 })
    expect(remindersDue([o], '2026-12-21')).toEqual([]) // قبل النافذة
    expect(remindersDue([o], '2026-12-22').map((x) => x.id)).toEqual(['a']) // يوم التذكير
    expect(remindersDue([o], '2026-12-24').map((x) => x.id)).toEqual(['a']) // فات يومه ولم يُفتح التطبيق
    expect(remindersDue([o], '2026-12-24', { a: '2026-12-25' })).toEqual([]) // أُرسل لهذا الحدوث
    expect(remindersDue([occ({ id: 'b', date: '2026-12-25', remindDays: null })], '2026-12-24')).toEqual([])
  })
  it('السنوية: تذكير الحدوث التالي بعد إرسال تذكير السابق', () => {
    const o = occ({ id: 'y', date: '2020-01-02', yearly: true, remindDays: 3 })
    expect(remindersDue([o], '2026-12-30', { y: '2026-01-02' }).map((x) => x.next)).toEqual(['2027-01-02'])
  })
})

describe('الاستيراد من حقوقي', () => {
  const huqooq = [
    { id: 'h1', dir: 'given', person: 'أبو فهد', occasion: 'زواج', what: 'مبلغ', amount: 500, date: '2026-11-01' },
    { id: 'h2', dir: 'received', person: 'أم سارة', occasion: 'مولود', what: '', amount: 0, date: '2026-10-01' },
    { id: 'h3', dir: 'given', person: '', occasion: 'عيد', what: '', amount: 0, date: '2026-10-01' },
    { id: 'h4', dir: 'given', person: 'خالد', occasion: 'تخرّج', what: '', amount: 0, date: '' },
  ]
  it('ينسخ الصالحة فقط مع الهدية والملاحظة', () => {
    const out = importFromHuqooq(huqooq, [])
    expect(out).toHaveLength(2)
    expect(out[0]).toMatchObject({ title: 'زواج — أبو فهد', date: '2026-11-01', gift: 'مبلغ', source: 'huqooq', sourceId: 'h1', yearly: false })
    expect(out[0].note).toContain('500')
    expect(out[1].note).toContain('وصلتني')
  })
  it('لا يكرر ما سبق استيراده', () => {
    const existing = [{ id: 'o1', source: 'huqooq', sourceId: 'h1' }]
    expect(importFromHuqooq(huqooq, existing).map((o) => o.sourceId)).toEqual(['h2'])
    expect(importFromHuqooq([], [])).toEqual([])
  })
})
