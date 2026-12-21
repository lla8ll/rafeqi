import { describe, it, expect } from 'vitest'
import { quarantineRaw, listQuarantine, clearQuarantine } from './quarantine.js'

const fakeStorage = () => {
  const map = new Map()
  return {
    get length() { return map.size },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  }
}

describe('quarantine', () => {
  it('يحفظ الخام التالف ويُدرجه', () => {
    const s = fakeStorage()
    const k = quarantineRaw(s, 'rafeqi:kitchen:shopping', '{تالف')
    expect(k).toBeTruthy()
    expect(s.getItem(k)).toBe('{تالف')
    expect(listQuarantine(s)[0].key).toBe('rafeqi:kitchen:shopping')
  })

  it('لا يكرر حجر نفس المحتوى', () => {
    const s = fakeStorage()
    quarantineRaw(s, 'rafeqi:a:b', 'x')
    quarantineRaw(s, 'rafeqi:a:b', 'x')
    expect(listQuarantine(s)).toHaveLength(1)
  })

  it('المسح يزيل كل المحجور فقط', () => {
    const s = fakeStorage()
    s.setItem('rafeqi:core:profile', '{}')
    quarantineRaw(s, 'rafeqi:a:b', 'x')
    clearQuarantine(s)
    expect(listQuarantine(s)).toHaveLength(0)
    expect(s.getItem('rafeqi:core:profile')).toBe('{}')
  })
})
