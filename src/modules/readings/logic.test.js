import { describe, it, expect } from 'vitest'
import {
  normalizeBook, progressOf, clampPage, applyProgress, finishBook, applyStatus,
  filterBooks, summarizeBooks, currentBook, sortBooks,
  normalizeQuote, filterQuotes, quoteCopyText,
  normalizeGoal, yearSummary, goalProgress,
} from './logic.js'

const book = (over = {}) => ({
  id: 'b1', title: 'الأيام', author: 'طه حسين', coverId: null,
  totalPages: 200, currentPage: 50, status: 'reading',
  startedAt: '2026-12-01', finishedAt: '', rating: 0, review: '',
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z', ...over,
})

describe('التقدم والنسب', () => {
  it('نسبة صحيحة وباقي الصفحات', () => {
    expect(progressOf(book())).toEqual({ current: 50, total: 200, percent: 25, remaining: 150 })
    expect(progressOf(book({ currentPage: 1, totalPages: 3 })).percent).toBe(33)
    expect(progressOf(book({ currentPage: 0 })).percent).toBe(0)
  })

  it('صفحة أكبر من المجموع تُقصّ إلى المجموع', () => {
    expect(clampPage(999, 200)).toBe(200)
    expect(progressOf(book({ currentPage: 999 })).percent).toBe(100)
    expect(applyProgress(book(), 999).currentPage).toBe(200)
    expect(applyProgress(book(), -5).currentPage).toBe(0)
    expect(applyProgress(book(), 'abc').currentPage).toBe(0)
  })

  it('بلا عدد صفحات: لا نسبة مخترعة، والصفحة الحالية تبقى', () => {
    const p = progressOf(book({ totalPages: null, currentPage: 73 }))
    expect(p).toEqual({ current: 73, total: null, percent: null, remaining: null })
    expect(normalizeBook({ title: 'س', totalPages: 0, currentPage: 10 }).totalPages).toBeNull()
    expect(normalizeBook({ title: 'س', totalPages: '', currentPage: 10 }).currentPage).toBe(10)
  })

  it('تحديث التقدم وحده لا ينهي الكتاب حتى عند آخر صفحة', () => {
    const b = applyProgress(book(), 200)
    expect(b.status).toBe('reading')
    expect(progressOf(b).percent).toBe(100)
  })
})

describe('الإنهاء والحالات', () => {
  it('الإنهاء يضبط 100٪ وتاريخ الإنهاء والصفحة الأخيرة', () => {
    const b = finishBook(book({ currentPage: 50 }), '2026-12-22')
    expect(b.status).toBe('finished')
    expect(b.currentPage).toBe(200)
    expect(b.finishedAt).toBe('2026-12-22')
    expect(progressOf(b).percent).toBe(100)
  })

  it('المنتهي بلا مجموع صفحات نسبته 100٪', () => {
    const b = finishBook(book({ totalPages: null, currentPage: 73 }), '2026-12-22')
    expect(progressOf(b)).toEqual({ current: 73, total: null, percent: 100, remaining: null })
    expect(b.finishedAt).toBe('2026-12-22')
  })

  it('تاريخ إنهاء موجود يُحفظ عند تعديل كتاب منتهٍ', () => {
    const b = normalizeBook(book({ status: 'finished', finishedAt: '2026-01-10', review: 'جميل' }), '2026-12-22')
    expect(b.finishedAt).toBe('2026-01-10')
    expect(b.currentPage).toBe(200)
  })

  it('الخروج من «أنهيته» يمسح تاريخ الإنهاء، وإعادة الإنهاء تضبط تاريخًا جديدًا', () => {
    const reopened = applyStatus(book({ status: 'finished', finishedAt: '2026-01-10' }), 'reading', '2026-12-22')
    expect(reopened.finishedAt).toBe('')
    expect(finishBook(reopened, '2026-12-25').finishedAt).toBe('2026-12-25')
  })

  it('بدء القراءة يضبط تاريخ البدء إن غاب ولا يبدّل الموجود', () => {
    expect(applyStatus(book({ status: 'want', startedAt: '' }), 'reading', '2026-12-22').startedAt).toBe('2026-12-22')
    expect(applyStatus(book({ status: 'paused' }), 'reading', '2026-12-22').startedAt).toBe('2026-12-01')
  })

  it('تنظيف: عنوان فارغ مرفوض، حالة/تقييم/تواريخ فاسدة تُصحَّح', () => {
    expect(normalizeBook({ title: '  ' })).toBeNull()
    const b = normalizeBook({ title: ' س ', status: 'bogus', rating: 9, startedAt: 'x', finishedAt: 'y' })
    expect(b.title).toBe('س')
    expect(b.status).toBe('want')
    expect(b.rating).toBe(5)
    expect(b.startedAt).toBe('')
    expect(normalizeBook({ title: 'س', rating: -2 }).rating).toBe(0)
  })
})

describe('بحث وتصفية وترتيب', () => {
  const books = [
    book({ id: 'a', title: 'الأيام', author: 'طه حسين', status: 'reading', updatedAt: '2026-12-03T00:00:00Z' }),
    book({ id: 'b', title: 'موسم الهجرة', author: 'الطيب صالح', status: 'want', updatedAt: '2026-12-04T00:00:00Z' }),
    book({ id: 'c', title: 'أولاد حارتنا', author: 'نجيب محفوظ', status: 'finished', finishedAt: '2026-06-01' }),
    book({ id: 'd', title: 'الحرافيش', author: 'نجيب محفوظ', status: 'paused' }),
  ]

  it('بحث بالعنوان والمؤلف دون حساسية للهمزة والتاء المربوطة', () => {
    expect(filterBooks(books, { query: 'الايام' }).map((b) => b.id)).toEqual(['a'])
    expect(filterBooks(books, { query: 'محفوظ' }).map((b) => b.id).sort()).toEqual(['c', 'd'])
    expect(filterBooks(books, { query: 'لا يوجد' })).toEqual([])
  })

  it('تصفية بالحالة وملخص العدّادات', () => {
    expect(filterBooks(books, { status: 'want' }).map((b) => b.id)).toEqual(['b'])
    expect(summarizeBooks(books)).toEqual({ total: 4, reading: 1, finished: 1, want: 1, paused: 1 })
    expect(summarizeBooks([]).total).toBe(0)
  })

  it('الترتيب: الجاري أولًا والمنتهي أخيرًا، والكتاب الحالي أحدث جارٍ', () => {
    expect(sortBooks(books).map((b) => b.id)).toEqual(['a', 'b', 'd', 'c'])
    expect(currentBook(books).id).toBe('a')
    expect(currentBook(books.filter((b) => b.status !== 'reading'))).toBeNull()
    expect(currentBook([])).toBeNull()
  })
})

describe('اقتباسات', () => {
  const books = [book({ id: 'a' }), book({ id: 'b', title: 'موسم الهجرة', author: 'الطيب صالح' })]
  const quotes = [
    { id: 'q1', bookId: 'a', text: 'كان صوتًا عذبًا', page: 42, createdAt: '2026-12-02T00:00:00Z' },
    { id: 'q2', bookId: 'b', text: 'عدت إلى أهلي', page: null, createdAt: '2026-12-03T00:00:00Z' },
    { id: 'q3', bookId: 'gone', text: 'يتيم', page: 1, createdAt: '2026-12-04T00:00:00Z' },
  ]

  it('تنظيف الاقتباس: نص وكتاب لازمان والصفحة اختيارية موجبة', () => {
    expect(normalizeQuote({ bookId: 'a', text: ' نص ', page: '42' })).toEqual({ bookId: 'a', text: 'نص', page: 42 })
    expect(normalizeQuote({ bookId: 'a', text: 'نص', page: 0 }).page).toBeNull()
    expect(normalizeQuote({ bookId: 'a', text: ' ' })).toBeNull()
    expect(normalizeQuote({ text: 'نص' })).toBeNull()
  })

  it('بحث بالنص والعنوان والمؤلف والصفحة، واليتيم يُستبعد، والأحدث أولًا', () => {
    expect(filterQuotes(quotes, books).map((q) => q.id)).toEqual(['q2', 'q1'])
    expect(filterQuotes(quotes, books, 'عذبا').map((q) => q.id)).toEqual(['q1'])
    expect(filterQuotes(quotes, books, 'الطيب').map((q) => q.id)).toEqual(['q2'])
    expect(filterQuotes(quotes, books, '42').map((q) => q.id)).toEqual(['q1'])
  })

  it('نص النسخ يحمل الاقتباس ومصدره وصفحته', () => {
    expect(quoteCopyText(quotes[0], books[0])).toBe('«كان صوتًا عذبًا»\nالأيام — طه حسين\nص 42')
    expect(quoteCopyText(quotes[1], books[1])).toBe('«عدت إلى أهلي»\nموسم الهجرة — الطيب صالح')
  })
})

describe('الهدف السنوي والملخص', () => {
  const books = [
    book({ id: 'a', status: 'finished', finishedAt: '2026-03-01', totalPages: 200, rating: 5 }),
    book({ id: 'b', status: 'finished', finishedAt: '2026-11-20', totalPages: null, currentPage: 80, rating: 4 }),
    book({ id: 'c', status: 'finished', finishedAt: '2025-12-31', totalPages: 500, rating: 5 }),
    book({ id: 'd', status: 'reading' }),
    book({ id: 'e', status: 'finished', finishedAt: '', totalPages: 100 }),
  ]

  it('ملخص السنة: منتهية السنة فقط وصفحاتها تقريبيًا ومتوسط التقييم', () => {
    expect(yearSummary(books, 2026)).toEqual({ year: 2026, finishedCount: 2, pagesRead: 280, avgRating: 4.5 })
    expect(yearSummary(books, 2024)).toEqual({ year: 2024, finishedCount: 0, pagesRead: 0, avgRating: null })
  })

  it('تقدم الهدف: نسبة مقصوصة عند 100 وباقٍ لا يقل عن صفر', () => {
    expect(goalProgress(books, { year: 2026, target: 4 }, 2026))
      .toEqual({ year: 2026, target: 4, done: 2, percent: 50, remaining: 2 })
    expect(goalProgress(books, { year: 2026, target: 1 }, 2026).percent).toBe(100)
    expect(goalProgress(books, { year: 2026, target: 1 }, 2026).remaining).toBe(0)
  })

  it('لا هدف أو هدف سنة أخرى أو هدف فاسد: لا تقدم', () => {
    expect(goalProgress(books, null, 2026)).toBeNull()
    expect(goalProgress(books, { year: 2025, target: 4 }, 2026)).toBeNull()
    expect(normalizeGoal({ year: 2026, target: 0 })).toBeNull()
    expect(normalizeGoal({ year: 'x', target: 4 })).toBeNull()
    expect(normalizeGoal({ year: 2026, target: '12' })).toEqual({ year: 2026, target: 12 })
  })
})
