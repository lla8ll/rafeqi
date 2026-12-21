// ترحيل معرّفات الهوية السابقة إلى «رفيقي/Rafiqi» دون فقدان بيانات.
// يعمل عند كل إقلاع وهو عديم الأثر بعد اكتماله (idempotent):
//  - مفاتيح localStorage/sessionStorage تُنسخ للمفتاح الجديد ثم يُحذف القديم بعد التحقق.
//  - عند وجود الجديد والقديم معًا يفوز الجديد، عدا خرائط الشواهد/الأوقات/حالة المزامنة فتُدمج.
//  - قواعد IndexedDB القديمة تُنسخ للقاعدة الجديدة (دون الكتابة فوق موجود) ثم تُحذف.
import { quarantineRaw } from './quarantine.js'
import { get as idbGet, update as idbUpdate, createStore } from 'idb-keyval'

export const APP_PREFIX = 'rafeqi:'
export const LEGACY_APP_PREFIX = 'yawmi:'

export const renameAppKey = (k) => (typeof k === 'string' && k.startsWith(LEGACY_APP_PREFIX) ? APP_PREFIX + k.slice(LEGACY_APP_PREFIX.length) : k)

const AUX_KEYS = {
  'yawmi-auth': 'rafeqi-auth',
  'yawmi-sync:mtime': 'rafeqi-sync:mtime',
  'yawmi-sync:state': 'rafeqi-sync:state',
  'yawmi-conflicts': 'rafeqi-conflicts',
  'yawmi-error-log': 'rafeqi-error-log',
  'yawmi-backup-reminder-dismissed': 'rafeqi-backup-reminder-dismissed',
}
const LEGACY_QUARANTINE_PREFIX = 'yawmi-quarantine:'
const QUARANTINE_PREFIX = 'rafeqi-quarantine:'

const parse = (raw, fb) => { try { return JSON.parse(raw) } catch { return fb } }

/** يعيد تسمية مفاتيح خريطة {fullKey: value} من البادئة القديمة للجديدة */
function renameKeyMap(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj
  const out = {}
  for (const [k, v] of Object.entries(obj)) out[renameAppKey(k)] = v
  return out
}

/** قيمة rafeqi:core:deletedItems: خريطة fullKey -> [{id, at}] — تُعاد تسمية مفاتيحها الداخلية */
export function renameDeletedItemsValue(raw) {
  const map = parse(raw, null)
  if (!map || typeof map !== 'object' || Array.isArray(map)) return raw
  return JSON.stringify(renameKeyMap(map))
}

function mergeDeletedItems(legacyRaw, currentRaw) {
  const a = parse(renameDeletedItemsValue(legacyRaw), {})
  const b = parse(renameDeletedItemsValue(currentRaw), {})
  const out = { ...a }
  for (const [k, list] of Object.entries(b)) {
    const byId = new Map((Array.isArray(out[k]) ? out[k] : []).map((x) => [x.id, x]))
    for (const x of Array.isArray(list) ? list : []) {
      const prev = byId.get(x.id)
      if (!prev || (x.at || 0) >= (prev.at || 0)) byId.set(x.id, x)
    }
    out[k] = [...byId.values()]
  }
  return JSON.stringify(out)
}

/** يحوّل قيمة مفتاح قديم لصيغتها بالمفاتيح الداخلية الجديدة */
function transformValue(newKey, raw) {
  if (newKey === 'rafeqi-sync:mtime') {
    const m = parse(raw, null)
    return m && typeof m === 'object' ? JSON.stringify(renameKeyMap(m)) : raw
  }
  if (newKey === 'rafeqi-sync:state') {
    const s = parse(raw, null)
    if (s && typeof s === 'object') { if (s.base) s.base = renameKeyMap(s.base); return JSON.stringify(s) }
    return raw
  }
  if (newKey === 'rafeqi-conflicts') {
    const list = parse(raw, null)
    if (Array.isArray(list)) return JSON.stringify(list.map((x) => (x && typeof x === 'object' && x.key ? { ...x, key: renameAppKey(x.key) } : x)))
    return raw
  }
  if (newKey === `${APP_PREFIX}core:deletedItems`) return renameDeletedItemsValue(raw)
  return raw
}

/** يدمج قيمة قديمة مع قيمة جديدة موجودة أصلًا تحت المفتاح الجديد */
function mergeValues(newKey, legacyRaw, currentRaw) {
  if (legacyRaw === currentRaw) return currentRaw
  if (newKey === `${APP_PREFIX}core:deletedItems`) return mergeDeletedItems(legacyRaw, currentRaw)
  if (newKey === 'rafeqi-sync:mtime') {
    const a = parse(transformValue(newKey, legacyRaw), {})
    const b = parse(currentRaw, {})
    const out = { ...a }
    for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] || 0, v || 0)
    return JSON.stringify(out)
  }
  if (newKey === 'rafeqi-sync:state') {
    const a = parse(transformValue(newKey, legacyRaw), null)
    const b = parse(currentRaw, null)
    if (a && b) return JSON.stringify({ ...a, ...b, base: { ...(a.base || {}), ...(b.base || {}) } })
    return currentRaw
  }
  if (newKey === 'rafeqi-conflicts' || newKey === 'rafeqi-error-log') {
    const a = parse(transformValue(newKey, legacyRaw), [])
    const b = parse(currentRaw, [])
    if (Array.isArray(a) && Array.isArray(b)) return JSON.stringify([...b, ...a].slice(0, 50))
    return currentRaw
  }
  return currentRaw // الجديد يفوز: كُتب بنسخة أحدث من التطبيق
}

function migrateStorage(storage) {
  if (!storage) return 0
  const keys = []
  for (let i = 0; i < storage.length; i++) keys.push(storage.key(i))
  let moved = 0
  for (const k of keys) {
    if (!k) continue
    let newKey = null
    if (k.startsWith(LEGACY_APP_PREFIX)) newKey = renameAppKey(k)
    else if (AUX_KEYS[k]) newKey = AUX_KEYS[k]
    else if (k.startsWith(LEGACY_QUARANTINE_PREFIX)) newKey = QUARANTINE_PREFIX + renameAppKey(k.slice(LEGACY_QUARANTINE_PREFIX.length))
    if (!newKey || newKey === k) continue
    try {
      const legacyRaw = storage.getItem(k)
      if (legacyRaw == null) continue
      const currentRaw = storage.getItem(newKey)
      const next = currentRaw == null ? transformValue(newKey, legacyRaw) : mergeValues(newKey, legacyRaw, currentRaw)
      // احتفظ بالقيمة المتعارضة خارج المزامنة، ولا تنسخ رموز الدخول إلى الحجر.
      if (k.startsWith(LEGACY_APP_PREFIX) && currentRaw != null && next !== transformValue(newKey, legacyRaw)) {
        const copy = quarantineRaw(storage, newKey, legacyRaw)
        if (!copy || storage.getItem(copy) !== legacyRaw) continue
      }
      if (next !== currentRaw) storage.setItem(newKey, next)
      if (storage.getItem(newKey) === next && storage.getItem(k) === legacyRaw) { storage.removeItem(k); moved++ }
    } catch { /* امتلاء/حظر التخزين: يبقى القديم ويُعاد المحاولة عند الإقلاع التالي */ }
  }
  return moved
}

/** ترحيل localStorage وsessionStorage — يُستدعى قبل أي قراءة لبيانات التطبيق */
export function migrateWebStorage(local = globalThis.localStorage, session = globalThis.sessionStorage) {
  try { migrateStorage(local) } catch { /* ignore */ }
  try { migrateStorage(session) } catch { /* ignore */ }
}

// ---------- IndexedDB ----------
const idbMigrations = new Map()

function readLegacyDb(name, storeName) {
  return new Promise((resolve) => {
    let req
    try { req = indexedDB.open(name) } catch { resolve(null); return }
    req.onupgradeneeded = () => req.transaction.abort() // لا تُنشئ قاعدة قديمة فارغة
    req.onerror = () => resolve(null)
    req.onsuccess = () => {
      const db = req.result
      if (db.objectStoreNames.length !== 1 || !db.objectStoreNames.contains(storeName)) {
        db.close(); resolve(null); return
      }
      try {
        const tx = db.transaction(storeName, 'readonly')
        const store = tx.objectStore(storeName)
        const keysReq = store.getAllKeys()
        const valsReq = store.getAll()
        tx.oncomplete = () => {
          const entries = keysReq.result.map((k, i) => [k, valsReq.result[i]])
          db.close()
          resolve(entries)
        }
        tx.onerror = () => { db.close(); resolve(null) }
      } catch { db.close(); resolve(null) }
    }
  })
}

function deleteDb(name) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(name)
      req.onsuccess = () => resolve(true)
      req.onerror = () => resolve(false)
      req.onblocked = () => resolve(false) // ستُحذف عند إغلاق الصفحة؛ النسخ اكتمل أصلًا
    } catch { resolve(false) }
  })
}

/**
 * ينسخ قاعدة IndexedDB قديمة إلى مخزن idb-keyval جديد دون الكتابة فوق أي مفتاح موجود،
 * ثم يحذف القاعدة القديمة. transform(key, value) اختياري لتحويل القيم أثناء النسخ.
 */
export function migrateIndexedDb(legacyName, storeName, newStore, transform) {
  if (!idbMigrations.has(legacyName)) {
    idbMigrations.set(legacyName, (async () => {
      try {
        if (typeof indexedDB === 'undefined') return
        if (indexedDB.databases) {
          const dbs = await indexedDB.databases().catch(() => null)
          if (dbs && !dbs.some((d) => d.name === legacyName)) return
        }
        const entries = await readLegacyDb(legacyName, storeName)
        if (!entries) return // تعذّرت القراءة: لا نحذف شيئًا
        const recovery = createStore('rafeqi-recovery', 'legacy')
        for (const [k, v] of entries) {
          const value = transform ? transform(k, v) : v
          let collision = false
          await idbUpdate(k, (current) => {
            collision = current !== undefined
            return collision ? current : value
          }, newStore)
          // لا تخلط الملفات المتعارضة بملفات الحساب أو قائمة الرفع.
          const target = collision ? recovery : newStore
          const key = collision ? [legacyName, k] : k
          if (collision) await idbUpdate(key, (current) => current ?? v, target)
          const saved = await idbGet(key, target)
          const expected = collision ? v : value
          if (expected instanceof Blob) {
            if (!(saved instanceof Blob) || saved.size !== expected.size || saved.type !== expected.type) return
            if (collision) {
              const bytes = new Uint8Array(await saved.arrayBuffer())
              const source = new Uint8Array(await expected.arrayBuffer())
              if (!source.every((byte, i) => bytes[i] === byte)) return
            }
          } else if (saved === undefined || JSON.stringify(saved) !== JSON.stringify(expected)) return
        }
        await deleteDb(legacyName)
      } catch { /* يبقى القديم ويُعاد المحاولة عند الإقلاع التالي */ }
    })())
  }
  return idbMigrations.get(legacyName)
}

/** لقطة الضيف المحفوظة في مخزن المزامنة: مفاتيح data تحمل البادئة القديمة */
export function transformGuestSnapshot(key, value) {
  if (key !== 'guest-snapshot' || !value || typeof value !== 'object' || !value.data) return value
  return { ...value, data: renameKeyMap(value.data) }
}

/** ترحيل قاعدتي IndexedDB معًا — يُستدعى عند الإقلاع حتى لا ينتظر أول استخدام للملفات/المزامنة */
export function migrateAllIndexedDb() {
  return Promise.all([
    migrateIndexedDb('yawmi-files', 'files', createStore('rafeqi-files', 'files')),
    migrateIndexedDb('yawmi-sync', 'meta', createStore('rafeqi-sync', 'meta'), transformGuestSnapshot),
  ])
}
