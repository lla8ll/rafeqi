import { describe, it, expect } from 'vitest'
import { normalizeWish, maturity, summary, sortWishes, buildWishTx, safeUrl, addDaysISO } from './logic.js'

const wish = (o = {}) => normalizeWish({ id: 'w1', title: 'سماعات', price: 800, addedAt: '2026-12-01', ...o })

describe('قاعدة الانتظار', () => {
  it('بلا قاعدة ناضجة فورًا', () => {
    expect(maturity(wish(), '2026-12-02').mature).toBe(true)
  })
  it('تنضج بعد انقضاء المدة تمامًا', () => {
    const w = wish({ waitDays: 30 })
    expect(maturity(w, '2026-12-30')).toMatchObject({ mature: false, waitUntil: '2026-12-31', daysLeft: 1 })
    expect(maturity(w, '2026-12-31').mature).toBe(true)
  })
  it('إضافة أيام تعبر الشهور والسنوات', () => {
    expect(addDaysISO('2026-12-25', 10)).toBe('2027-01-04')
  })
})

describe('الملخص والفرز والتحويل', () => {
  const list = [
    wish({ id: 'a', price: 800, waitDays: 30 }),
    wish({ id: 'b', title: 'كتاب', price: 100, priority: 'high' }),
    wish({ id: 'c', title: 'ساعة', price: 500, status: 'bought', boughtAt: '2026-12-10' }),
    wish({ id: 'd', title: 'لعبة', price: 300, status: 'cancelled', cancelReason: 'لا أحتاجها' }),
  ]
  it('إجمالي المنتظرة والناضجة منها', () => {
    const s = summary(list, '2026-12-24')
    expect(s).toMatchObject({ waitingCount: 2, waitingTotal: 900, matureCount: 1, matureTotal: 100, boughtCount: 1, cancelledCount: 1 })
  })
  it('الناضجة والأعلى أولوية أولًا والمؤرشفة أخيرًا', () => {
    expect(sortWishes(list, '2026-12-24').map((w) => w.id)).toEqual(['b', 'a', 'c', 'd'])
  })
  it('تحويل الشراء لحساباتي بالسعر الفعلي أو المتوقع وبمعرّف ثابت', () => {
    expect(buildWishTx(list[0], '2026-12-24', 750)).toMatchObject({ id: 'wish-a', amount: 750, type: 'expense' })
    expect(buildWishTx(list[0], '2026-12-24', 0).amount).toBe(800)
  })
  it('روابط http/https فقط', () => {
    expect(safeUrl('https://example.com/x')).toBe('https://example.com/x')
    expect(safeUrl('javascript:alert(1)')).toBe('')
    expect(normalizeWish({ title: 'x', url: 'ftp://a' }).url).toBe('')
  })
})
