// طبقة التخزين المحلي: localStorage للبيانات الصغيرة (JSON) و IndexedDB للملفات (صور، صوت)
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { mergeStoredValues, validatePayload } from './backup.js'
import { quarantineRaw } from './quarantine.js'
import { addTombstone } from './fileTombstones.js'
import { recordDeletedItems } from './mergeLists.js'
import { get as idbGet, set as idbSet, del as idbDel, keys as idbKeys, createStore } from 'idb-keyval'
import { APP_PREFIX, LEGACY_APP_PREFIX, migrateWebStorage, migrateIndexedDb, renameAppKey } from './migrateIdentity.js'

// ترحيل معرّفات الهوية القديمة قبل أي قراءة لبيانات التطبيق
migrateWebStorage()

const PREFIX = APP_PREFIX
const listeners = new Set()
const changeHooks = new Set()
const emit = (key) => { listeners.forEach((l) => l(key)); changeHooks.forEach((h) => { try { h(key) } catch { /* ignore */ } }) }

/** يُستدعى بعد أي تغيير محلي (تستخدمه طبقة المزامنة) — يعيد دالة لإلغاء الاشتراك */
export function onLocalChange(fn) { changeHooks.add(fn); return () => changeHooks.delete(fn) }

// وقت آخر تعديل محلي لكل مفتاح (للمزامنة: الأحدث يفوز)
const MTIME_KEY = 'rafeqi-sync:mtime'
export function readMtimes() { try { return JSON.parse(localStorage.getItem(MTIME_KEY)) || {} } catch { return {} } }
export function touchKeys(fullKeys) {
  const m = readMtimes(); const now = Date.now()
  for (const k of fullKeys) m[k] = now
  try { localStorage.setItem(MTIME_KEY, JSON.stringify(m)) } catch { /* quota */ }
}
export const PREFIX_APP = PREFIX

export const storageKey = (ns, key) => `${PREFIX}${ns}:${key}`

export function readJSON(ns, key, fallback) {
  const raw = localStorage.getItem(storageKey(ns, key)) ?? localStorage.getItem(LEGACY_APP_PREFIX + ns + ':' + key)
  if (raw == null) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    // بيانات تالفة: احفظ الخام في الحجر قبل أن يستبدله أي حفظ لاحق
    quarantineRaw(localStorage, storageKey(ns, key), raw)
    return fallback
  }
}

export function writeJSON(ns, key, value) {
  // شواهد حذف عناصر القوائم حتى لا تعود من جهاز آخر عند الدمج
  if (Array.isArray(value) && !(ns === 'core' && key === 'deletedItems')) {
    try {
      const old = JSON.parse(localStorage.getItem(storageKey(ns, key)) || 'null')
      if (Array.isArray(old)) {
        const map = recordDeletedItems(readJSON('core', 'deletedItems', {}), storageKey(ns, key), old, value)
        localStorage.setItem(storageKey('core', 'deletedItems'), JSON.stringify(map))
        touchKeys([storageKey('core', 'deletedItems')])
      }
    } catch { /* لا نعطّل الحفظ الأصلي */ }
  }
  try {
    localStorage.setItem(storageKey(ns, key), JSON.stringify(value))
  } catch {
    // امتلاء التخزين غالبًا: ننبّه المستخدم بدل الفشل الصامت أو كسر الشاشة
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('rafeqi:storage-error', {
        detail: 'مساحة التخزين ممتلئة — لم يُحفظ التعديل الأخير. صدّر نسخة احتياطية من الإعدادات ثم احذف بعض الصور.',
      }))
    }
    return false
  }
  touchKeys([storageKey(ns, key)])
  emit(storageKey(ns, key))
  return true
}

export function removeKey(ns, key) {
  localStorage.removeItem(storageKey(ns, key))
  touchKeys([storageKey(ns, key)])
  emit(storageKey(ns, key))
}

/** كل مفاتيح التطبيق في localStorage */
export function allAppKeys() {
  const out = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && k.startsWith(PREFIX)) out.push(k)
  }
  return out
}

const cache = new Map()
function snapshot(fullKey) {
  const raw = localStorage.getItem(fullKey) ?? localStorage.getItem(LEGACY_APP_PREFIX + fullKey.slice(PREFIX.length))
  const c = cache.get(fullKey)
  if (c && c.raw === raw) return c.value
  let value
  try { value = raw == null ? undefined : JSON.parse(raw) } catch { quarantineRaw(localStorage, fullKey, raw); value = undefined }
  cache.set(fullKey, { raw, value })
  return value
}

/**
 * useStore(namespace, key, initial) — حالة React محفوظة في localStorage ومتزامنة بين الشاشات.
 * يعيد [value, setValue] حيث setValue يقبل قيمة أو دالة.
 */
export function useStore(ns, key, initial) {
  const fullKey = storageKey(ns, key)
  const subscribe = useCallback((cb) => {
    const l = (k) => { if (k === fullKey || k === '*') cb() }
    listeners.add(l)
    const onStorage = (e) => { if (e.key === fullKey || e.key === null) cb() }
    window.addEventListener('storage', onStorage)
    return () => { listeners.delete(l); window.removeEventListener('storage', onStorage) }
  }, [fullKey])
  const stored = useSyncExternalStore(subscribe, () => snapshot(fullKey))
  const value = stored === undefined ? initial : stored
  const setValue = useCallback((next) => {
    const cur = snapshot(fullKey)
    const base = cur === undefined ? initial : cur
    const v = typeof next === 'function' ? next(base) : next
    writeJSON(ns, key, v)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey])
  return [value, setValue]
}

/** مساعد لقوائم العناصر: إضافة / تعديل / حذف */
export function useCollection(ns, key, initial = []) {
  const [items, setItems] = useStore(ns, key, initial)
  const add = useCallback((item) => {
    const now = new Date().toISOString(); const it = { id: uid(), createdAt: now, updatedAt: now, ...item }
    setItems((l) => [it, ...l])
    return it
  }, [setItems])
  const update = useCallback((id, patch) => setItems((l) => l.map((x) => (x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch), updatedAt: new Date().toISOString() } : x))), [setItems])
  const remove = useCallback((id) => setItems((l) => l.filter((x) => x.id !== id)), [setItems])
  return { items, setItems, add, update, remove }
}

export function notifyAll() { cache.clear(); emit('*') }

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`)

// ---------- IndexedDB للملفات ----------
const blobStore = createStore('rafeqi-files', 'files')
const ensureBlobsMigrated = () => migrateIndexedDb('yawmi-files', 'files', blobStore)

export const saveBlob = async (id, blob) => { await ensureBlobsMigrated(); return idbSet(id, blob, blobStore) }
export const loadBlob = async (id) => { await ensureBlobsMigrated(); return idbGet(id, blobStore) }
export async function deleteBlob(id, { tombstone = true } = {}) {
  await ensureBlobsMigrated()
  await idbDel(id, blobStore)
  // شاهد حذف يتزامن مع الحساب حتى لا يعود الملف من جهاز آخر
  if (tombstone) writeJSON('core', 'deletedFiles', addTombstone(readJSON('core', 'deletedFiles', []), id))
}
export const listBlobKeys = async () => { await ensureBlobsMigrated(); return idbKeys(blobStore) }

/** يحمّل ملفًا من IndexedDB ويعيد رابط object URL له (أو null) */
export function useBlobUrl(id) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let alive = true
    let u = null
    if (!id) { setUrl(null); return }
    loadBlob(id).then((b) => {
      if (!alive || !b) return
      u = URL.createObjectURL(b)
      setUrl(u)
    })
    return () => { alive = false; if (u) URL.revokeObjectURL(u) }
  }, [id])
  return url
}

/** يصغّر صورة قبل التخزين (أقصى بُعد 1280px، JPEG) */
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const SAFE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/avif']
export async function compressImage(file, max = 1280, quality = 0.82) {
  if (!file || !SAFE_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
    throw new Error('صورة غير مدعومة أو أكبر من 15MB')
  }
  const bmp = await createImageBitmap(file).catch(() => null)
  if (!bmp) return file // HEIC ونحوه: نوع معروف وحجم مقيد أعلاه
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((res) => canvas.toBlob((b) => res(b || file), 'image/jpeg', quality))
}

// ---------- نسخ احتياطي ----------
const blobToDataUrl = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b) })

export async function exportBackup() {
  const data = {}
  for (const k of allAppKeys()) data[k] = localStorage.getItem(k)
  const files = {}
  for (const k of await listBlobKeys()) {
    const b = await loadBlob(k)
    if (b) files[k] = await blobToDataUrl(b)
  }
  return { app: 'rafeqi', version: 1, exportedAt: new Date().toISOString(), data, files }
}

/**
 * يستعيد نسخة احتياطية.
 * mode = 'merge' (الافتراضي): يُبقي ما على الجهاز، وتفوز النسخة عند تطابق المفتاح (القوائم تُدمج بالـ id).
 * mode = 'replace': يستبدل كل بيانات التطبيق وملفاته بمحتوى النسخة.
 */
export async function importBackup(obj, { mode = 'merge' } = {}) {
  validatePayload(obj) // يرفض غير data: والملفات/البيانات فوق الحدود قبل أي كتابة
  // نسخ قديمة بمفاتيح yawmi: تُعاد تسميتها، وعند التكرار تُدمج القيمتان
  const byKey = new Map()
  for (const [k, v] of Object.entries(obj.data || {})) {
    if (!k.startsWith(PREFIX) && !k.startsWith(LEGACY_APP_PREFIX)) continue
    const nk = renameAppKey(k)
    byKey.set(nk, byKey.has(nk) ? mergeStoredValues(byKey.get(nk), v) : v)
  }
  const incoming = [...byKey.entries()]
  const incomingKeys = new Set(incoming.map(([k]) => k))
  const touched = []
  if (mode === 'replace') {
    for (const k of allAppKeys()) if (!incomingKeys.has(k)) { localStorage.removeItem(k); touched.push(k) }
    const keepFiles = new Set(Object.keys(obj.files || {}))
    for (const k of await listBlobKeys()) if (!keepFiles.has(k)) await deleteBlob(k)
  }
  for (const [k, v] of incoming) {
    localStorage.setItem(k, mode === 'merge' ? mergeStoredValues(localStorage.getItem(k), v) : v)
    touched.push(k)
  }
  touchKeys(touched)
  for (const [k, dataUrl] of Object.entries(obj.files || {})) {
    const blob = await (await fetch(dataUrl)).blob()
    await saveBlob(k, blob)
  }
  notifyAll()
}

export async function wipeAll() {
  const ks = allAppKeys()
  for (const k of ks) localStorage.removeItem(k)
  touchKeys(ks)
  for (const k of await listBlobKeys()) await deleteBlob(k)
  notifyAll()
}
