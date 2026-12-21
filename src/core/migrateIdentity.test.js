import { describe, it, expect } from 'vitest'
import { migrateWebStorage, renameAppKey, transformGuestSnapshot } from './migrateIdentity.js'

const fakeStorage = (init = {}) => {
  const map = new Map(Object.entries(init))
  return {
    map,
    get length() { return map.size },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  }
}

describe('ترحيل مفاتيح التخزين من yawmi إلى rafeqi', () => {
  it('ينقل بيانات التطبيق والجلسة والمفاتيح المساعدة ويحذف القديم', () => {
    const s = fakeStorage({
      'yawmi:core:profile': '{"name":"هيل"}',
      'yawmi:agenda:tasks': '[{"id":"a"}]',
      'yawmi-auth': '{"access_token":"x"}',
      'yawmi-error-log': '[]',
      'yawmi-backup-reminder-dismissed': '123',
      'other-app:key': 'يبقى',
    })
    migrateWebStorage(s, fakeStorage())
    expect(s.getItem('rafeqi:core:profile')).toBe('{"name":"هيل"}')
    expect(s.getItem('rafeqi:agenda:tasks')).toBe('[{"id":"a"}]')
    expect(s.getItem('rafeqi-auth')).toBe('{"access_token":"x"}')
    expect(s.getItem('rafeqi-error-log')).toBe('[]')
    expect(s.getItem('rafeqi-backup-reminder-dismissed')).toBe('123')
    expect([...s.map.keys()].some((k) => k.startsWith('yawmi'))).toBe(false)
    expect(s.getItem('other-app:key')).toBe('يبقى')
  })

  it('عديم الأثر عند التكرار', () => {
    const s = fakeStorage({ 'yawmi:core:profile': '{"name":"هيل"}' })
    migrateWebStorage(s, fakeStorage())
    const once = [...s.map.entries()]
    migrateWebStorage(s, fakeStorage())
    expect([...s.map.entries()]).toEqual(once)
  })

  it('الجديد يفوز عند وجود الاثنين، وشواهد الحذف تُدمج', () => {
    const s = fakeStorage({
      'yawmi:core:profile': '{"name":"قديم"}',
      'rafeqi:core:profile': '{"name":"جديد"}',
      'yawmi:core:deletedItems': JSON.stringify({ 'yawmi:agenda:tasks': [{ id: 'a', at: 1 }] }),
      'rafeqi:core:deletedItems': JSON.stringify({ 'rafeqi:agenda:tasks': [{ id: 'b', at: 2 }] }),
    })
    migrateWebStorage(s, fakeStorage())
    expect(s.getItem('rafeqi:core:profile')).toBe('{"name":"جديد"}')
    const tomb = JSON.parse(s.getItem('rafeqi:core:deletedItems'))
    expect(tomb['rafeqi:agenda:tasks'].map((x) => x.id).sort()).toEqual(['a', 'b'])
    expect(s.getItem('yawmi:core:profile')).toBeNull()
  })

  it('يعيد تسمية المفاتيح الداخلية في أوقات التعديل وحالة المزامنة والتعارضات والحجر', () => {
    const s = fakeStorage({
      'yawmi-sync:mtime': JSON.stringify({ 'yawmi:agenda:tasks': 10 }),
      'yawmi-sync:state': JSON.stringify({ owner: 'u1', base: { 'yawmi:agenda:tasks': { h: 'x', t: 1 } } }),
      'yawmi-conflicts': JSON.stringify([{ at: 't', key: 'yawmi:agenda:tasks' }]),
      'yawmi-quarantine:yawmi:kitchen:shopping:2026-12-01': '{تالف',
    })
    migrateWebStorage(s, fakeStorage())
    expect(JSON.parse(s.getItem('rafeqi-sync:mtime'))).toEqual({ 'rafeqi:agenda:tasks': 10 })
    expect(JSON.parse(s.getItem('rafeqi-sync:state')).base).toEqual({ 'rafeqi:agenda:tasks': { h: 'x', t: 1 } })
    expect(JSON.parse(s.getItem('rafeqi-conflicts'))[0].key).toBe('rafeqi:agenda:tasks')
    expect(s.getItem('rafeqi-quarantine:rafeqi:kitchen:shopping:2026-12-01')).toBe('{تالف')
  })

  it('يرحّل sessionStorage', () => {
    const session = fakeStorage({ 'yawmi:cv:ad': 'إعلان', 'yawmi:huqooq:unlocked': '1' })
    migrateWebStorage(fakeStorage(), session)
    expect(session.getItem('rafeqi:cv:ad')).toBe('إعلان')
    expect(session.getItem('rafeqi:huqooq:unlocked')).toBe('1')
    expect(session.getItem('yawmi:cv:ad')).toBeNull()
  })

  it('renameAppKey ولقطة الضيف', () => {
    expect(renameAppKey('yawmi:a:b')).toBe('rafeqi:a:b')
    expect(renameAppKey('rafeqi:a:b')).toBe('rafeqi:a:b')
    const snap = transformGuestSnapshot('guest-snapshot', { data: { 'yawmi:core:profile': '{}' }, blobs: [] })
    expect(Object.keys(snap.data)).toEqual(['rafeqi:core:profile'])
  })
})

describe('سلامة القيم المتعارضة', () => {
  it('يحفظ نسخة واحدة خارج المزامنة ولا يحجر رموز الدخول', () => {
    const s = fakeStorage({ 'yawmi:agenda:tasks': '[1]', 'rafeqi:agenda:tasks': '[2]',
      'yawmi-auth': 'old', 'rafeqi-auth': 'current' })
    migrateWebStorage(s, fakeStorage())
    migrateWebStorage(s, fakeStorage())
    expect(s.getItem('rafeqi:agenda:tasks')).toBe('[2]')
    expect([...s.map].filter(([k]) => k.startsWith('rafeqi-quarantine:')).map(([, v]) => v)).toEqual(['[1]'])
  })
  it('يبقي الأصل إذا تعذّر حفظ نسخة الاستعادة', () => {
    const s = fakeStorage({ 'yawmi:agenda:tasks': '[1]', 'rafeqi:agenda:tasks': '[2]' })
    s.setItem = () => { throw new Error('quota') }
    migrateWebStorage(s, fakeStorage())
    expect(s.getItem('yawmi:agenda:tasks')).toBe('[1]')
  })
})
