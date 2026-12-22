import { describe, it, expect } from 'vitest'
import {
  reviewCard, previewIntervals, newCardSchedule, dueCards, deckStats,
  retention, reviewStreak, parseImport, planImport, parseTags, searchCards,
  intervalLabel, addDays, STARTER_CARDS, MAX_IMPORT_ROWS, MIN_EASE,
} from './logic.js'

const TODAY = '2026-12-22'
const fresh = (over = {}) => ({
  id: 'c1', deckId: 'd1', front: 'hello', back: 'مرحبًا', example: '', tags: [],
  ...newCardSchedule(TODAY), createdAt: '2026-12-22T08:00:00Z', ...over,
})

describe('SM-2: تدرج الفترات', () => {
  it('بطاقة جديدة مستحقة اليوم بـ ease=2.5', () => {
    const c = fresh()
    expect(c).toMatchObject({ ease: 2.5, interval: 0, reps: 0, lapses: 0, dueDate: TODAY })
  })

  it('«جيد» متتاليًا: 1 ثم 6 ثم ×ease (15 ثم 38) وease ثابت', () => {
    let c = fresh()
    const intervals = []
    let day = TODAY
    for (let i = 0; i < 4; i++) {
      c = reviewCard(c, 'good', day)
      intervals.push(c.interval)
      expect(c.dueDate).toBe(addDays(day, c.interval))
      day = c.dueDate
    }
    expect(intervals).toEqual([1, 6, 15, 38])
    expect(c.ease).toBe(2.5)
    expect(c.reps).toBe(4)
    expect(c.lapses).toBe(0)
  })

  it('«سهل» أطول من «جيد» ويرفع ease بـ 0.15', () => {
    const easy = reviewCard(fresh(), 'easy', TODAY)
    expect(easy.interval).toBe(4)
    expect(easy.ease).toBe(2.65)
    const easy2 = reviewCard(easy, 'easy', easy.dueDate)
    expect(easy2.interval).toBe(8)
    const easy3 = reviewCard(easy2, 'easy', easy2.dueDate)
    expect(easy3.interval).toBe(Math.round(8 * 2.95 * 1.3)) // 31
    expect(easy3.interval).toBeGreaterThan(reviewCard(fresh({ reps: 2, interval: 8 }), 'good', TODAY).interval)
  })

  it('«صعب» أقصر وينقص ease بـ 0.15', () => {
    let c = reviewCard(fresh(), 'hard', TODAY)
    expect(c).toMatchObject({ interval: 1, ease: 2.35, reps: 1 })
    c = reviewCard(c, 'hard', c.dueDate)
    expect(c).toMatchObject({ interval: 3, ease: 2.2, reps: 2 })
    c = reviewCard(c, 'hard', c.dueDate)
    expect(c.interval).toBe(4) // max(3+1, round(3×1.2))
    expect(c.ease).toBe(2.05)
  })

  it('الفترة تتدرج دائمًا حتى مع ease منخفض', () => {
    const c = reviewCard(fresh({ reps: 5, interval: 10, ease: 1.3 }), 'good', TODAY)
    expect(c.interval).toBe(13)
    const h = reviewCard(fresh({ reps: 5, interval: 3, ease: 1.3 }), 'hard', TODAY)
    expect(h.interval).toBe(4) // لا تثبت عند 3
  })

  it('معاينة الفترات للأزرار الأربعة', () => {
    expect(previewIntervals(fresh(), TODAY)).toEqual({ again: 1, hard: 1, good: 1, easy: 4 })
    expect(previewIntervals(fresh({ reps: 2, interval: 6 }), TODAY))
      .toEqual({ again: 1, hard: 7, good: 15, easy: 21 }) // سهل: round(6 × 2.65 × 1.3)
  })
})

describe('SM-2: النسيان وحد ease الأدنى', () => {
  it('«نسيت» يعيد reps=0 والفترة ليوم واحد ويزيد lapses وينقص ease', () => {
    const learned = fresh({ reps: 3, interval: 15, ease: 2.5, lapses: 1 })
    const c = reviewCard(learned, 'again', TODAY)
    expect(c).toMatchObject({ reps: 0, interval: 1, lapses: 2, ease: 2.3, dueDate: '2026-12-23' })
    // بعد النسيان تعود سلسلة «جيد» من 1 ثم 6
    const r1 = reviewCard(c, 'good', c.dueDate)
    expect(r1.interval).toBe(1)
    expect(reviewCard(r1, 'good', r1.dueDate).interval).toBe(6)
  })

  it('نسيان بطاقة جديدة لا يُحسب lapse (لم تُتعلَّم بعد)', () => {
    expect(reviewCard(fresh(), 'again', TODAY).lapses).toBe(0)
  })

  it('ease لا ينزل عن 1.3 مهما تكرر النسيان/الصعب', () => {
    let c = fresh({ reps: 4, interval: 30, ease: 1.35 })
    for (let i = 0; i < 10; i++) c = reviewCard({ ...c, reps: 4 }, 'again', TODAY)
    expect(c.ease).toBe(MIN_EASE)
    let h = fresh({ ease: 1.35 })
    for (let i = 0; i < 5; i++) h = reviewCard(h, 'hard', TODAY)
    expect(h.ease).toBe(MIN_EASE)
  })

  it('لا يعدّل البطاقة الأصلية ويرفض تقييمًا مجهولًا', () => {
    const c = fresh()
    reviewCard(c, 'good', TODAY)
    expect(c.reps).toBe(0)
    expect(() => reviewCard(c, 'great', TODAY)).toThrow()
  })
})

describe('المستحق والإحصاءات', () => {
  const cards = [
    fresh({ id: 'a', dueDate: '2026-12-20' }),
    fresh({ id: 'b', dueDate: TODAY, reps: 2, lastReviewedAt: '2026-12-16' }),
    fresh({ id: 'c', dueDate: '2026-12-25', reps: 1, lastReviewedAt: TODAY }),
    fresh({ id: 'd', deckId: 'd2', dueDate: '2026-12-21' }),
  ]
  it('dueCards: المستحق فقط مرتبًا بالأقدم، وتصفية بالمجموعة', () => {
    expect(dueCards(cards, TODAY).map((c) => c.id)).toEqual(['a', 'd', 'b'])
    expect(dueCards(cards, TODAY, 'd1').map((c) => c.id)).toEqual(['a', 'b'])
    expect(dueCards([], TODAY)).toEqual([])
  })
  it('deckStats', () => {
    expect(deckStats(cards, TODAY)).toEqual({ total: 4, due: 3, fresh: 2, learned: 2 })
    expect(deckStats(cards, TODAY, 'd2')).toEqual({ total: 1, due: 1, fresh: 1, learned: 0 })
  })
  it('نسبة الاحتفاظ من السجل', () => {
    expect(retention([])).toEqual({ total: 0, passed: 0, rate: null })
    const log = ['good', 'again', 'easy', 'hard', 'again'].map((grade) => ({ grade }))
    expect(retention(log)).toEqual({ total: 5, passed: 3, rate: 60 })
  })
  it('سلسلة أيام المراجعة تنتهي اليوم أو أمس وتنكسر بفجوة', () => {
    const log = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-22'].map((date) => ({ date }))
    expect(reviewStreak(log, TODAY)).toBe(3)
    expect(reviewStreak(log.slice(0, 2), TODAY)).toBe(2) // آخرها أمس
    expect(reviewStreak([{ date: '2026-12-19' }], TODAY)).toBe(0)
    expect(reviewStreak([], TODAY)).toBe(0)
  })
  it('نص الفترة بالعربي', () => {
    expect(intervalLabel(1)).toBe('غدًا')
    expect(intervalLabel(2)).toBe('بعد يومين')
    expect(intervalLabel(6)).toBe('بعد 6 أيام')
    expect(intervalLabel(15)).toBe('بعد 15 يومًا')
  })
})

describe('استيراد CSV/TSV', () => {
  it('CSV بعناوين ومثال ووسوم وحقول مقتبسة فيها فاصلة', () => {
    const { rows, invalid, total } = parseImport(
      'front,back,example,tags\nhello,مرحبًا,"Hello, friend!",أساسيات تحية\ncat,قطة,The cat sleeps.,حيوانات\n,بلا وجه,,\n',
    )
    expect(total).toBe(3)
    expect(invalid).toBe(1)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual({ front: 'hello', back: 'مرحبًا', example: 'Hello, friend!', tags: ['أساسيات', 'تحية'] })
  })

  it('TSV بلا عناوين وعناوين عربية بترتيب مختلف', () => {
    expect(parseImport('dog\tكلب\nbird\tطائر\tThe bird flies.').rows).toHaveLength(2)
    const ar = parseImport('المعنى,الكلمة\nمرحبًا,hello')
    expect(ar.rows[0]).toMatchObject({ front: 'hello', back: 'مرحبًا' })
  })

  it('BOM وCRLF واقتباس مزدوج', () => {
    const { rows } = parseImport('\uFEFFfront,back\r\n"say ""hi""",قل مرحبًا\r\n')
    expect(rows[0].front).toBe('say "hi"')
  })

  it('حد الصفوف والحجم', () => {
    const many = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `w${i},م${i}`).join('\n')
    expect(() => parseImport(many)).toThrow(/الصفوف/)
    expect(() => parseImport('x'.repeat(600 * 1024))).toThrow(/أكبر/)
  })

  it('الدمج لا يكرر: قائم في المجموعة أو مكرر داخل الملف (مع تطبيع)', () => {
    const existing = [fresh({ id: 'a', front: 'Hello', back: 'مرحبًا' }), fresh({ id: 'b', deckId: 'd2', front: 'cat', back: 'قطة' })]
    const parsed = [
      { front: ' hello ', back: 'مرحبًا', example: '', tags: [] }, // مكرر قائم
      { front: 'cat', back: 'قطة', example: '', tags: [] }, // قائم في مجموعة أخرى = جديد هنا
      { front: 'cat', back: 'قطة', example: 'x', tags: [] }, // مكرر داخل الملف
      { front: 'dog', back: 'كلب', example: '', tags: [] },
    ]
    const { toAdd, duplicates } = planImport(existing, parsed, 'd1')
    expect(duplicates).toBe(2)
    expect(toAdd.map((r) => r.front)).toEqual(['cat', 'dog'])
    // إعادة الاستيراد نفسه بعد الدمج: صفر جديد
    const after = [...existing, ...toAdd.map((r, i) => fresh({ id: `n${i}`, ...r }))]
    expect(planImport(after, parsed, 'd1').toAdd).toHaveLength(0)
  })
})

describe('بحث ووسوم ومجموعة جاهزة', () => {
  it('parseTags ينظف ويزيل التكرار', () => {
    expect(parseTags('أساسيات، #تحية أساسيات')).toEqual(['أساسيات', 'تحية'])
    expect(parseTags('')).toEqual([])
  })
  it('searchCards بالوجه والوسم والمجموعة', () => {
    const cards = [
      fresh({ id: 'a', tags: ['تحية'] }),
      fresh({ id: 'b', deckId: 'd2', front: 'cat', back: 'قطة', example: 'The cat sleeps' }),
    ]
    expect(searchCards(cards, 'تحية').map((c) => c.id)).toEqual(['a'])
    expect(searchCards(cards, 'CAT sleeps').map((c) => c.id)).toEqual(['b'])
    expect(searchCards(cards, 'قطة', 'd1')).toEqual([])
    expect(searchCards(cards, 'إنجليزية', null, (id) => (id === 'd2' ? 'إنجليزية' : 'أخرى')).map((c) => c.id)).toEqual(['b'])
  })
  it('المجموعة الجاهزة ~30 بطاقة كاملة بلا تكرار', () => {
    expect(STARTER_CARDS).toHaveLength(30)
    expect(STARTER_CARDS.every((c) => c.front && c.back && c.example)).toBe(true)
    expect(new Set(STARTER_CARDS.map((c) => c.front)).size).toBe(30)
  })
})
