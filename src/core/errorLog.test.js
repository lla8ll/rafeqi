import { describe, it, expect } from 'vitest'
import { logError, readErrorLog } from './errorLog.js'

const fakeStorage = () => {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) }
}

describe('errorLog', () => {
  it('يحفظ الخطأ مع القسم والمسار', () => {
    const s = fakeStorage()
    logError({ module: 'sakina', path: '/sakina', message: 'boom' }, s)
    const [first] = readErrorLog(s)
    expect(first.module).toBe('sakina')
    expect(first.path).toBe('/sakina')
    expect(first.message).toBe('boom')
    expect(first.at).toBeTruthy()
  })

  it('يحتفظ بآخر ٢٠ خطأ فقط، الأحدث أولًا', () => {
    const s = fakeStorage()
    for (let i = 0; i < 25; i++) logError({ message: `e${i}` }, s)
    const list = readErrorLog(s)
    expect(list).toHaveLength(20)
    expect(list[0].message).toBe('e24')
    expect(list[19].message).toBe('e5')
  })

  it('بيانات تالفة تعيد قائمة فارغة دون كسر', () => {
    const s = fakeStorage()
    s.setItem('rafeqi-error-log', '{تالف')
    expect(readErrorLog(s)).toEqual([])
  })
})
