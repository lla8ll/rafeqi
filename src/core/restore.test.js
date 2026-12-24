import 'fake-indexeddb/auto'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { createStore, clear, set } from 'idb-keyval'
import { importBackup, listBlobKeys, loadBlob, saveBlob, onLocalChange } from './storage.js'
import { encryptBackup, decryptBackup, MIN_ITERATIONS } from './backup.js'
import { duringSync } from './restoreGate.js'
import { startFirstSync, syncNow, stopAutoSync } from './sync.js'

const cloud = vi.hoisted(() => ({ write: vi.fn(), upload: vi.fn(), remove: vi.fn() }))
vi.mock('./modules.js', () => ({ allModules: [], clearDemoData: vi.fn() }))
vi.mock('./supabase.js', () => ({
  cloudEnabled: true,
  supabase: {
    from: () => ({
      select() { return this }, eq() { return this }, order() { return this }, limit: async () => ({ data: [] }), upsert: cloud.write,
    }),
    storage: { from: () => ({
      list: async () => ({ data: [{ id: 'remote', name: 'old' }] }),
      upload: cloud.upload, remove: cloud.remove,
    }) },
  },
}))

const files = createStore('rafeqi-files', 'files')
const meta = createStore('rafeqi-sync', 'meta')
const times = 'rafeqi-sync:mtime'
const state = 'rafeqi-sync:state'
const deleted = 'rafeqi:core:deletedFiles'
const tasks = 'rafeqi:agenda:tasks'
const replace = { mode: 'replace' }
const j = JSON.stringify
const sample = {
  app: 'rafeqi', version: 1,
  data: {
    'rafeqi:finance:transactions': j([{ id: 'a', amount: 10 }]),
    'rafeqi:habits:habits': j([{ id: 'b' }]),
    'rafeqi:habits:logs': j([{ id: 'c', habitId: 'b' }]),
    'rafeqi:occasions:items': j([{ id: 'd' }]),
    'yawmi:agenda:tasks': j([{ id: 'new' }]),
    [deleted]: j([{ id: 'prior', at: 42 }]),
  },
  files: { photo: 'data:image/png;base64,YWJj', audio: 'data:audio/webm;base64,ZGVm' },
}
const local = new Map()
const hook = vi.fn()
let off
beforeEach(async () => {
  local.clear()
  local.set(tasks, j([{ id: 'old' }]))
  local.set('rafeqi:core:profile', '{ "old": true }')
  local.set('rafeqi:finance:transactions', '[]')
  local.set('outside', 'unrelated')
  local.set(times, j({ [tasks]: 9 }))
  local.set(state, j({ owner: 'mock', base: {}, files: {} }))
  local.set(deleted, j([{ id: 'photo', at: Date.now() }, { id: 'gone', at: 5 }]))
  vi.stubGlobal('localStorage', {
    get length() { return local.size }, key: i => [...local.keys()][i],
    getItem: k => local.get(k) ?? null, setItem: (k, v) => local.set(k, v),
    removeItem: k => local.delete(k),
  })
  await clear(files)
  await clear(meta)
  await saveBlob('photo', new Blob(['original']))
  await saveBlob('old', new Blob(['original audio']))
  hook.mockClear()
  off = onLocalChange(hook)
})
afterEach(() => { stopAutoSync(); off(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

async function snapshot() {
  const blobs = {}
  for (const id of await listBlobKeys()) {
    const blob = await loadBlob(id)
    blobs[id] = [blob.type, await blob.text()]
  }
  return { local: Object.fromEntries(local), blobs }
}

async function unchanged(run) {
  const before = await snapshot()
  await expect(run()).rejects.toThrow()
  expect(await snapshot()).toEqual(before)
  expect(hook).not.toHaveBeenCalled()
}

it('يستبدل نسخة مشفرة ويحدّث شواهد الملفات والمزامنة مرة واحدة', async () => {
  const password = 'synthetic-only'
  const bytes = await encryptBackup(sample, password, { iterations: MIN_ITERATIONS })
  const { payload } = await decryptBackup(bytes, password)
  await importBackup(payload, replace)
  for (const [k, v] of Object.entries(payload.data)) if (k !== deleted) expect(local.get(k)).toBe(v)
  expect(local.has('rafeqi:core:profile')).toBe(false)
  expect(local.get('outside')).toBe('unrelated')
  expect(JSON.parse(local.get(times))['rafeqi:core:profile']).toBeGreaterThan(9)
  expect(JSON.parse(local.get(deleted)).map(t => t.id)).toEqual(['gone', 'prior', 'old'])
  expect((await snapshot()).blobs).toEqual({ photo: ['image/png', 'abc'], audio: ['audio/webm', 'def'] })
  expect(hook.mock.calls).toEqual([['*']])
})

it('يدمج مفاتيح قديمة ويحفظ بقية الملفات', async () => {
  await importBackup(sample)
  expect(JSON.parse(local.get(tasks))).toEqual([{ id: 'new' }, { id: 'old' }])
  expect(await (await loadBlob('old')).text()).toBe('original audio')
  expect(JSON.parse(local.get(deleted)).map(t => t.id)).toEqual(['gone', 'prior'])
})

it.each(['merge', 'replace'])('يتراجع عند امتلاء التخزين أثناء %s', async mode => {
  const write = localStorage.setItem
  let failed = false
  vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
    if (k === times && !failed) { failed = true; throw new DOMException('full', 'QuotaExceededError') }
    write(k, v)
  })
  await unchanged(() => importBackup(sample, { mode }))
  expect(failed).toBe(true)
  await importBackup(sample, { mode })
  expect(hook).toHaveBeenCalledOnce()
})

it('يتراجع عند فشل الحذف', async () => {
  const remove = vi.spyOn(localStorage, 'removeItem').mockImplementationOnce(() => { throw Error('blocked') })
  await unchanged(() => importBackup(sample, replace))
  expect(remove).toHaveBeenCalled()
})

it('يلغي أول كتابة ملف عند فشل الثانية', async () => {
  const put = IDBObjectStore.prototype.put
  const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (value, id) {
    if (id === 'audio') throw Error('write failed')
    return put.call(this, value, id)
  })
  await unchanged(() => importBackup(sample, replace))
  expect(spy).toHaveBeenCalledTimes(2)
})

it('يعيد القيم الخام حتى عند إلغاء المعاملة بعد كتابة بيانات المزامنة', async () => {
  const count = IDBObjectStore.prototype.count
  let aborted = false
  vi.spyOn(IDBObjectStore.prototype, 'count').mockImplementation(function () {
    const request = count.call(this)
    const tx = this.transaction
    request.addEventListener('success', () => queueMicrotask(() => {
      aborted = !local.has('rafeqi:core:profile')
      tx.abort()
    }))
    return request
  })
  await unchanged(() => importBackup(sample, replace))
  expect(aborted).toBe(true)
})

it('يرفض الملفات التالفة والنسخة الناقصة والوضع المجهول قبل الكتابة', async () => {
  const write = vi.spyOn(localStorage, 'setItem')
  await unchanged(() => importBackup({ ...sample, files: { bad: 'data:;base64,!' } }, replace))
  await unchanged(() => importBackup({ app: 'rafeqi' }, replace))
  await unchanged(() => importBackup(sample, { mode: 'other' }))
  expect(write).not.toHaveBeenCalled()
})

it('يحمي ملفات الضيف ويرفض التعارض', async () => {
  await set('guest-snapshot', { blobs: ['old'] }, meta)
  await unchanged(() => importBackup({ ...sample, files: { old: sample.files.photo } }, replace))
  await importBackup(sample, replace)
  expect(await (await loadBlob('old')).text()).toBe('original audio')
})

it('يمنع التداخل مع مزامنة جارية واستعادة أخرى', async () => {
  await duringSync(() => unchanged(() => importBackup(sample)))
  const first = importBackup(sample)
  await expect(importBackup(sample)).rejects.toThrow()
  const sync = vi.fn()
  const next = duringSync(sync)
  expect(sync).not.toHaveBeenCalled()
  await Promise.all([first, next])
  expect(sync).toHaveBeenCalledOnce()
})

it('تنتظر المزامنة اكتمال الاستعادة ثم ترفع الحالة النهائية فقط', async () => {
  for (const mock of Object.values(cloud)) mock.mockResolvedValue({})
  local.delete(deleted)
  await startFirstSync({ id: 'mock' }, 'upload')
  for (const mock of Object.values(cloud)) mock.mockClear()
  const restoring = importBackup(sample, replace)
  const syncing = syncNow()
  expect(cloud.write).not.toHaveBeenCalled()
  await Promise.all([restoring, syncing])
  const rows = cloud.write.mock.calls.flatMap(([chunk]) => chunk)
  expect(rows).toContainEqual(expect.objectContaining({ module: 'finance', key: 'transactions', payload: [{ id: 'a', amount: 10 }] }))
  expect(rows).toContainEqual(expect.objectContaining({ module: 'core', key: 'profile', deleted: true }))
  expect(cloud.remove).toHaveBeenCalledWith(['mock/old'])
  expect(cloud.upload.mock.calls.map(([path]) => path).sort()).toEqual(['mock/audio', 'mock/photo'])
})

it('لا يعلن نجاحاً كاذباً إذا تعذّر التراجع نفسه', async () => {
  const write = localStorage.setItem
  vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
    if (k === times || (k === tasks && v.includes('old'))) throw Error('blocked')
    write(k, v)
  })
  await expect(importBackup(sample, replace)).rejects.toThrow('تعذّر التراجع الكامل')
  expect(hook).not.toHaveBeenCalled()
  expect(await (await loadBlob('photo')).text()).toBe('original')
  expect(local.get('rafeqi:finance:transactions')).toBe('[]')
})
