import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { onSignedOut, startFirstSync, syncNow, stopAutoSync } from './sync.js'

const env = vi.hoisted(() => ({
  local: new Map(), meta: new Map(), files: new Set(), upload: vi.fn(), pull: vi.fn(), write: vi.fn(), filter: vi.fn(),
}))

vi.mock('./supabase.js', () => ({
  cloudEnabled: true,
  supabase: {
    from: () => ({
      select() { return this }, eq(...args) { env.filter(...args); return this }, order() { return this }, limit: () => env.pull(), upsert: env.write,
    }),
    storage: { from: () => ({ list: async () => ({ data: [] }), upload: env.upload }) },
  },
}))
vi.mock('idb-keyval', () => ({
  createStore: () => ({}), get: async (k) => env.meta.get(k),
  set: async (k, v) => env.meta.set(k, v), del: async (k) => env.meta.delete(k),
}))
vi.mock('./modules.js', () => ({ allModules: [], clearDemoData: vi.fn() }))
vi.mock('./storage.js', () => ({
  PREFIX_APP: 'rafeqi:', allAppKeys: () => [...env.local.keys()].filter((k) => k.startsWith('rafeqi:')),
  readMtimes: () => ({}), touchKeys: vi.fn(), notifyAll: vi.fn(), listBlobKeys: async () => [...env.files],
  loadBlob: async () => new Blob(['sample']), deleteBlob: async (k) => env.files.delete(k),
}))

beforeEach(() => {
  env.local.clear(); env.meta.clear(); env.files.clear()
  env.local.set('rafeqi:agenda:tasks', '["guest"]')
  env.files.add('guest-audio')
  env.pull.mockResolvedValue({ data: [] })
  env.upload.mockResolvedValue({})
  env.write.mockResolvedValue({})
  vi.stubGlobal('localStorage', {
    getItem: (k) => env.local.get(k) ?? null, setItem: (k, v) => env.local.set(k, v),
    removeItem: (k) => env.local.delete(k),
  })
})
afterEach(() => { stopAutoSync(); vi.clearAllMocks(); vi.unstubAllGlobals() })

it('يعزل ملفات الضيف مع خيار الحساب فقط ويستعيدها عند الخروج', async () => {
  await startFirstSync({ id: 'account' }, 'cloud')
  expect(env.upload).not.toHaveBeenCalled()
  expect(JSON.stringify(env.write.mock.calls)).not.toContain('guest')
  env.files.add('new-photo')
  await syncNow()
  expect(env.upload.mock.calls.map(([path]) => path)).toEqual(['account/new-photo'])
  await onSignedOut({ keep: false })
  expect(env.local.get('rafeqi:agenda:tasks')).toBe('["guest"]')
  expect([...env.files]).toEqual(['guest-audio'])
})

it('يرفع الملفات عند اختيار الدمج صراحةً', async () => {
  await startFirstSync({ id: 'account' }, 'upload')
  expect(env.upload.mock.calls.map(([path]) => path)).toEqual(['account/guest-audio'])
})

it('لا يكتب نتيجة سحب متأخرة بعد الخروج', async () => {
  await startFirstSync({ id: 'account' }, 'cloud')
  const pending = Promise.withResolvers()
  env.pull.mockReturnValueOnce(pending.promise)
  const sync = syncNow()
  await onSignedOut({ keep: false })
  pending.resolve({ data: [{ module: 'agenda', key: 'tasks', payload: ['remote'], updated_at: new Date().toISOString() }] })
  await sync
  expect(env.local.get('rafeqi:agenda:tasks')).toBe('["guest"]')
  expect(env.local.has('rafeqi-sync:state')).toBe(false)
})


it('يربط سحب ورفع الصفوف صراحة بصاحب البيانات ولو تغيّر رمز الجلسة', async () => {
  await startFirstSync({ id: 'owner-a' }, 'upload')
  expect(env.filter).toHaveBeenCalledWith('user_id', 'owner-a')
  const rows = env.write.mock.calls.flatMap(([items]) => items)
  expect(rows.length).toBeGreaterThan(0)
  expect(rows.every(r => r.user_id === 'owner-a')).toBe(true)
})

it.each(['upload','cloud'])('يرفض بدء مزامنة حساب مختلف ويحمي البيانات الأصلية في وضع %s', async (mode) => {
  await startFirstSync({ id: 'owner-a' }, 'upload')
  const before = new Map(env.local), meta = new Map(env.meta)
  env.write.mockClear(); env.upload.mockClear()
  await expect(startFirstSync({ id: 'owner-b' }, mode)).rejects.toThrow()
  expect(env.local).toEqual(before); expect(env.meta).toEqual(meta)
  expect(env.write).not.toHaveBeenCalled(); expect(env.upload).not.toHaveBeenCalled()
})

it('لا يمسح بيانات الضيف عند الخروج قبل اختيار أول مزامنة', async () => {
  const before = new Map(env.local)
  await onSignedOut({ keep: false, ownerId: 'account' })
  expect(env.local).toEqual(before)
  expect([...env.files]).toEqual(['guest-audio'])
})

it('لا ينظف بيانات حساب سابق إذا خرج مستخدم مختلف', async () => {
  await startFirstSync({ id: 'owner-a' }, 'upload')
  const before = new Map(env.local), meta = new Map(env.meta)
  await onSignedOut({ keep: false, ownerId: 'owner-b' })
  expect(env.local).toEqual(before); expect(env.meta).toEqual(meta)
  expect([...env.files]).toEqual(['guest-audio'])
})

it('round-trips both centers between two fresh installations, including offline edits', async () => {
  const keys = ['family:members','family:gifts','family:activities','goals:items','goals:reviews','goals:wheel','goals:challenges']
  env.local.clear()
  for(const key of keys) env.local.set('rafeqi:'+key,JSON.stringify([{id:'a',title:'first'}]))
  const owner={id:'centers-test'}
  await startFirstSync(owner,'upload')
  const rows=env.write.mock.calls.flatMap(([chunk])=>chunk).filter(r=>keys.includes(r.module+':'+r.key))
  expect(rows.length).toBe(keys.length)
  stopAutoSync()
  env.local.clear()
  env.meta.clear()
  env.write.mockClear()
  env.pull.mockResolvedValue({data:rows})
  await startFirstSync(owner,'cloud')
  for(const key of keys){
    const fk='rafeqi:'+key
    const list=JSON.parse(env.local.get(fk))
    expect(list).toEqual([{id:'a',title:'first'}])
    env.local.set(fk,JSON.stringify([...list,{id:'b',title:'second'}]))
  }
  env.pull.mockResolvedValue({data:[]})
  await syncNow()
  const back=env.write.mock.calls.flatMap(([chunk])=>chunk).filter(r=>keys.includes(r.module+':'+r.key))
  expect(back.length).toBe(keys.length)
  expect(back.every(x=>x.payload.length===2 && x.user_id===owner.id)).toBe(true)
  stopAutoSync()
  env.local.clear()
  env.meta.clear()
  env.pull.mockResolvedValue({data:back})
  await startFirstSync(owner,'cloud')
  for(const key of keys)expect(JSON.parse(env.local.get('rafeqi:'+key)).map(x=>x.id)).toEqual(['a','b'])
})
