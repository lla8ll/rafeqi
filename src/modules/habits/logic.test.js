import { describe, it, expect } from 'vitest'
import {
  addDays, weekdayOf, shiftMonthKey, weekStart, goalOf, tapValue, logsMap, setLog,
  dayStatus, currentStreak, longestStreak, completionRate, weekRate, monthRate,
  calendarMonth, sortHabits, moveHabit, archiveHabit, remindersDue,
} from './logic.js'

const habit = (o = {}) => ({
  id: 'h1', name: 'قراءة', icon: 'book', days: [0, 1, 2, 3, 4, 5, 6],
  goalType: 'once', goalValue: 1, reminder: '', archived: false, sort: 0,
  startDate: '2026-12-01', ...o,
})
const logsOf = (dates, value = 1, habitId = 'h1') => dates.map((date) => ({ id: `${habitId}:${date}`, habitId, date, value }))
const mapOf = (dates, value, habitId) => logsMap(logsOf(dates, value, habitId))

describe('تواريخ', () => {
  it('addDays عبر حدود الشهر والسنة والسنة الكبيسة', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
  })
  it('weekdayOf وweekStart وshiftMonthKey', () => {
    expect(weekdayOf('2026-12-20')).toBe(0) // الأحد
    expect(weekdayOf('2026-12-25')).toBe(5) // الجمعة
    expect(weekStart('2026-12-22')).toBe('2026-12-20')
    expect(weekStart('2027-01-01')).toBe('2026-12-27') // أسبوع يعبر السنة
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01')
    expect(shiftMonthKey('2027-01', -1)).toBe('2026-12')
  })
})

describe('الهدف والضغطة', () => {
  it('goalOf: مرة=1 وعدد/دقائق بقيمتها وبحد أدنى 1', () => {
    expect(goalOf(habit())).toBe(1)
    expect(goalOf(habit({ goalType: 'count', goalValue: 8 }))).toBe(8)
    expect(goalOf(habit({ goalType: 'minutes', goalValue: 20 }))).toBe(20)
    expect(goalOf(habit({ goalType: 'count', goalValue: 0 }))).toBe(1)
  })
  it('tapValue: تأشير وإلغاء، وزيادة بالخطوة حتى الهدف ثم تصفير', () => {
    expect(tapValue(habit(), 0)).toBe(1)
    expect(tapValue(habit(), 1)).toBe(0)
    const count = habit({ goalType: 'count', goalValue: 3 })
    expect(tapValue(count, 0)).toBe(1)
    expect(tapValue(count, 2)).toBe(3)
    expect(tapValue(count, 3)).toBe(0)
    const mins = habit({ goalType: 'minutes', goalValue: 20 })
    expect(tapValue(mins, 0)).toBe(5)
    expect(tapValue(mins, 18)).toBe(20) // لا يتجاوز الهدف
    expect(tapValue(mins, 20)).toBe(0)
  })
})

describe('السجلات', () => {
  it('setLog يضيف ويعدّل ويحذف عند الصفر دون مساس ببقية السجلات', () => {
    let logs = logsOf(['2026-12-20', '2026-12-21'])
    logs = setLog(logs, 'h1', '2026-12-22', 1)
    expect(logs).toHaveLength(3)
    logs = setLog(logs, 'h1', '2026-12-22', 5)
    expect(logs).toHaveLength(3)
    expect(logsMap(logs).get('h1:2026-12-22')).toBe(5)
    logs = setLog(logs, 'h1', '2026-12-22', 0)
    expect(logs.map((l) => l.date).sort()).toEqual(['2026-12-20', '2026-12-21'])
  })
})

describe('السلاسل', () => {
  it('سلسلة يومية عبر حد السنة: اليوم غير المنجز بعد لا يكسر سلسلة الأمس', () => {
    const h = habit({ startDate: '2026-12-28' })
    const map = mapOf(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'])
    expect(currentStreak(h, map, '2027-01-01')).toBe(4) // اليوم جارٍ
    expect(currentStreak(h, logsMap([...logsOf(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'])]), '2027-01-01')).toBe(5)
    expect(longestStreak(h, map, '2027-01-01')).toBe(4)
  })
  it('يوم فائت يكسر السلسلة الحالية ولا يمس الأطول', () => {
    const h = habit({ startDate: '2026-12-15' })
    const map = mapOf(['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-20', '2026-12-21'])
    // 19 فائت، اليوم 22 جارٍ
    expect(currentStreak(h, map, '2026-12-22')).toBe(2)
    expect(longestStreak(h, map, '2026-12-22')).toBe(4)
  })
  it('الأيام غير المستهدفة لا تكسر السلسلة (أيام عمل فقط عبر عطلة)', () => {
    // الأحد–الخميس: 24 خميس، 25 جمعة و26 سبت غير مستهدفين، 27 أحد
    const h = habit({ days: [0, 1, 2, 3, 4], startDate: '2026-12-20' })
    const map = mapOf(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-27'])
    expect(currentStreak(h, map, '2026-12-28')).toBe(6) // اليوم الاثنين جارٍ
    expect(longestStreak(h, map, '2026-12-28')).toBe(6)
  })
  it('لا تُحسب أيام قبل بدء العادة ولا سلسلة لعادة جديدة', () => {
    const h = habit({ startDate: '2026-12-22' })
    expect(currentStreak(h, mapOf([]), '2026-12-22')).toBe(0)
    expect(longestStreak(h, mapOf([]), '2026-12-22')).toBe(0)
    expect(currentStreak(h, mapOf(['2026-12-22']), '2026-12-22')).toBe(1)
  })
  it('الجزئي (أقل من الهدف) لا يُعد إنجازًا في السلسلة', () => {
    const h = habit({ goalType: 'minutes', goalValue: 20, startDate: '2026-12-20' })
    const logs = [
      { id: 'h1:2026-12-20', habitId: 'h1', date: '2026-12-20', value: 20 },
      { id: 'h1:2026-12-21', habitId: 'h1', date: '2026-12-21', value: 10 },
    ]
    expect(currentStreak(h, logsMap(logs), '2026-12-22')).toBe(0)
    expect(longestStreak(h, logsMap(logs), '2026-12-22')).toBe(1)
  })
})

describe('نسب الإنجاز', () => {
  it('أسبوع: المقام الأيام المستهدفة المنقضية واليوم الجاري خارج المقام ما لم يُنجز', () => {
    const h = habit({ startDate: '2026-12-01' })
    // الأسبوع يبدأ الأحد 20، اليوم الثلاثاء 22: منجز 20 و21، اليوم جارٍ
    expect(weekRate(h, mapOf(['2026-12-20', '2026-12-21']), '2026-12-22')).toEqual({ done: 2, total: 2, pct: 100 })
    // فات الاثنين
    expect(weekRate(h, mapOf(['2026-12-20']), '2026-12-22')).toEqual({ done: 1, total: 2, pct: 50 })
    // أُنجز اليوم أيضًا فيدخل المقام والبسط
    expect(weekRate(h, mapOf(['2026-12-20', '2026-12-22']), '2026-12-22')).toEqual({ done: 2, total: 3, pct: 67 })
  })
  it('شهر: لا يحسب قبل بدء العادة ولا الأيام غير المستهدفة', () => {
    const h = habit({ days: [5], startDate: '2026-12-10' }) // الجمعة فقط، بدأت 10
    // جمعات ديسمبر بعد البدء: 11 و18 منقضيتان قبل 22، و25 قادمة
    expect(monthRate(h, mapOf(['2026-12-11']), '2026-12-22')).toEqual({ done: 1, total: 2, pct: 50 })
  })
  it('نسبة null إن لا أيام منقضية (عادة بدأت اليوم ولم تُنجز)', () => {
    const h = habit({ startDate: '2026-12-22' })
    expect(monthRate(h, mapOf([]), '2026-12-22').pct).toBeNull()
    expect(completionRate(h, mapOf([]), '2026-11-01', '2026-11-30', '2026-12-22').pct).toBeNull()
  })
  it('فترة تعبر حد السنة', () => {
    const h = habit({ startDate: '2026-12-30' })
    const map = mapOf(['2026-12-30', '2026-12-31', '2027-01-01'])
    expect(completionRate(h, map, '2026-12-28', '2027-01-03', '2027-01-02')).toEqual({ done: 3, total: 3, pct: 100 })
  })
})

describe('التقويم الشهري', () => {
  it('حالات الأيام: منجز/فائت/غير مستهدف/اليوم/قادم/قبل البدء', () => {
    const h = habit({ days: [0, 1, 2, 3, 4], startDate: '2026-12-10' })
    const map = mapOf(['2026-12-21'])
    expect(dayStatus(h, map, '2026-12-09', '2026-12-22')).toBe('before')
    expect(dayStatus(h, map, '2026-12-21', '2026-12-22')).toBe('done')
    expect(dayStatus(h, map, '2026-12-20', '2026-12-22')).toBe('missed') // أحد مستهدف فائت
    expect(dayStatus(h, map, '2026-12-25', '2026-12-22')).toBe('off') // جمعة
    expect(dayStatus(h, map, '2026-12-22', '2026-12-22')).toBe('today')
    expect(dayStatus(h, map, '2026-12-23', '2026-12-22')).toBe('future')
    // إنجاز إضافي في يوم غير مستهدف يظهر منجزًا لا «غير مستهدف»
    expect(dayStatus(h, mapOf(['2026-12-25']), '2026-12-25', '2026-12-26')).toBe('done')
  })
  it('calendarMonth: فراغات بداية وعدد أيام الشهر عبر الشهور', () => {
    const h = habit()
    const dec = calendarMonth(h, mapOf([]), '2026-12', '2026-12-22')
    expect(dec.filter(Boolean)).toHaveLength(31)
    expect(dec[0]).toBeNull() // 1 ديسمبر 2026 الثلاثاء => فراغان
    expect(dec[1]).toBeNull()
    expect(dec[2].date).toBe('2026-12-01')
    expect(calendarMonth(h, mapOf([]), '2026-02', '2026-12-22').filter(Boolean)).toHaveLength(28)
    expect(calendarMonth(h, mapOf([]), '2024-02', '2026-12-22').filter(Boolean)).toHaveLength(29)
  })
})

describe('الترتيب والأرشفة والتذكير', () => {
  it('moveHabit ينقل ويعيد الترقيم ويقف عند الحدود', () => {
    const list = [habit({ id: 'a', sort: 0 }), habit({ id: 'b', sort: 1 }), habit({ id: 'c', sort: 2 })]
    expect(moveHabit(list, 'c', -1).map((h) => h.id)).toEqual(['a', 'c', 'b'])
    expect(moveHabit(list, 'a', -1).map((h) => h.id)).toEqual(['a', 'b', 'c'])
    expect(moveHabit(list, 'c', 1).map((h) => h.id)).toEqual(['a', 'b', 'c'])
    expect(sortHabits([habit({ id: 'b', sort: 5 }), habit({ id: 'a', sort: 1 })]).map((h) => h.id)).toEqual(['a', 'b'])
  })
  it('الأرشفة لا تفقد السجلات: السلسلة محفوظة بعد الأرشفة وإلغائها', () => {
    const h = habit({ startDate: '2026-12-20' })
    const logs = logsOf(['2026-12-20', '2026-12-21', '2026-12-22'])
    const archived = archiveHabit(h)
    expect(archived.archived).toBe(true)
    expect(logs).toHaveLength(3)
    expect(currentStreak(archived, logsMap(logs), '2026-12-22')).toBe(3)
    expect(archiveHabit(archived, false).archived).toBe(false)
    expect(currentStreak(archiveHabit(archived, false), logsMap(logs), '2026-12-22')).toBe(3)
  })
  it('remindersDue: حان وقتها وغير منجزة ومستهدفة اليوم وغير مؤرشفة فقط', () => {
    const base = { reminder: '07:00', startDate: '2026-12-01' }
    const habits = [
      habit({ id: 'a', ...base }),
      habit({ id: 'b', ...base, reminder: '21:00' }), // لم يحن
      habit({ id: 'c', ...base, archived: true }),
      habit({ id: 'd', ...base, days: [5] }), // الثلاثاء غير مستهدف
      habit({ id: 'e', ...base }), // منجزة اليوم
      habit({ id: 'f', ...base, reminder: '' }),
    ]
    const map = logsMap([{ id: 'e:2026-12-22', habitId: 'e', date: '2026-12-22', value: 1 }])
    expect(remindersDue(habits, map, '2026-12-22', '08:30').map((h) => h.id)).toEqual(['a'])
  })
})
