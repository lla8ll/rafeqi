import { detachedKey } from './detached.js'
import { duringSync } from './restoreGate.js'
// طبقة المزامنة السحابية (offline-first):
// - كل مفتاح في localStorage (rafeqi:<module>:<key>) = صف واحد في جدول records (payload jsonb)
// - الصور/الصوت في IndexedDB تُرفع إلى Storage bucket "files" داخل مجلد المستخدم
// - التعارض: الأحدث (updated_at) يفوز — على الجهاز وفي الخادم (trigger records_lww)
import { useSyncExternalStore } from 'react'
import { supabase, cloudEnabled } from './supabase.js'
import { PREFIX_APP, allAppKeys, readMtimes, touchKeys, notifyAll, onLocalChange, listBlobKeys, loadBlob, saveBlob, deleteBlob } from './storage.js'
import { allModules, clearDemoData } from './modules.js'
import { tombstoneIds } from './fileTombstones.js'
import { mergeLists } from './mergeLists.js'
import { createStore, get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval'
import { migrateIndexedDb, transformGuestSnapshot, renameAppKey } from './migrateIdentity.js'

const STATE_KEY = 'rafeqi-sync:state'
const PAGE = 500
const metaStore = createStore('rafeqi-sync', 'meta')
const ensureMetaMigrated = () => migrateIndexedDb('yawmi-sync', 'meta', metaStore, transformGuestSnapshot)

// ---------- حالة قابلة للاشتراك (للواجهة) ----------
let status = { phase: 'idle', lastSyncedAt: null, error: null }
const subs = new Set()
function setStatus(p) { status = { ...status, ...p }; subs.forEach((f) => f()) }
export function useSyncStatus() {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => status)
}

// ---------- أدوات ----------
function hash(str) {
  if (str == null) return null
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + ':' + str.length
}
const splitKey = (fk) => { const rest = fk.slice(PREFIX_APP.length); const i = rest.indexOf(':'); return { module: rest.slice(0, i), key: rest.slice(i + 1) } }
const fullKey = (module, key) => `${PREFIX_APP}${module}:${key}`

export function readState() {
  try { return JSON.parse(localStorage.getItem(STATE_KEY)) || null } catch { return null }
}
function writeState(s) { localStorage.setItem(STATE_KEY, JSON.stringify(s)) }
export function syncOwner() { return readState()?.owner || null }

/** هل هذا أول دخول لهذا المستخدم على هذا الجهاز؟ */
export function needsFirstSync(userId) { return readState()?.owner !== userId }

// ---------- لقطة بيانات الضيف (تُستعاد عند الخروج) ----------
export async function saveGuestSnapshot() {
  await ensureMetaMigrated()
  const data = {}
  for (const k of allAppKeys()) data[k] = localStorage.getItem(k)
  await idbSet('guest-snapshot', { data, blobs: await listBlobKeys(), at: Date.now() }, metaStore)
}
async function restoreGuestSnapshot() {
  await ensureMetaMigrated()
  const snap = await idbGet('guest-snapshot', metaStore)
  for (const k of allAppKeys()) localStorage.removeItem(k)
  if (snap?.data) for (const [k, v] of Object.entries(snap.data)) localStorage.setItem(renameAppKey(k), v)
  await idbDel('guest-snapshot', metaStore)
  return snap || null
}

// ---------- دمج ذكي للقوائم (أول دخول بوضع الدمج) ----------
function mergeValues(remote, local) {
  if (Array.isArray(remote) && Array.isArray(local)) {
    const ids = new Set(remote.filter((x) => x && typeof x === 'object' && x.id != null).map((x) => x.id))
    const extra = local.filter((x) => !(x && typeof x === 'object' && x.id != null && ids.has(x.id)) && !(typeof x !== 'object' && remote.includes(x)))
    return [...extra, ...remote]
  }
  if (remote && local && typeof remote === 'object' && typeof local === 'object' && !Array.isArray(remote) && !Array.isArray(local)) {
    const out = { ...local }
    for (const [k, v] of Object.entries(remote)) out[k] = k in local ? mergeValues(v, local[k]) : v
    return out
  }
  return remote
}

// ---------- السحب ----------
async function pull(state, { merge = false } = {}) {
  const mt = readMtimes()
  let changed = false
  for (;;) {
    let q = supabase.from('records').select('id,module,key,payload,updated_at,server_updated_at,deleted')
      // اقتران الطلب بصاحب البيانات حتى لو تغيّر توكن Supabase في تبويب آخر.
      .eq('user_id', state.owner)
      .order('server_updated_at', { ascending: true }).order('id', { ascending: true }).limit(PAGE)
    // مؤشر مركّب (وقت + id) حتى لا تضيع صفوف متساوية الوقت عند حدود الصفحات
    const cur = typeof state.cursor === 'string' ? { t: state.cursor, id: null } : state.cursor
    if (cur?.t && cur.id) q = q.or(`server_updated_at.gt.${cur.t},and(server_updated_at.eq.${cur.t},id.gt.${cur.id})`)
    else if (cur?.t) q = q.gt('server_updated_at', cur.t)
    const { data, error } = await q
    checkOwner(state)
    if (error) throw error
    for (const row of data) {
      const fk = fullKey(row.module, row.key)
      if (detachedKey(fk)) { state.cursor = { t: row.server_updated_at, id: row.id }; continue }
      const localRaw = localStorage.getItem(fk)
      const base = state.base[fk]
      const remoteT = Date.parse(row.updated_at)
      const localDirty = base ? hash(localRaw) !== base.h : localRaw != null
      if (!localDirty && base && base.t === remoteT) { state.cursor = { t: row.server_updated_at, id: row.id }; continue } // صدى لنفس ما رفعناه
      let remoteRaw = row.deleted ? null : JSON.stringify(row.payload)
      if (localDirty) {
        let localParsed = null
        try { localParsed = localRaw != null ? JSON.parse(localRaw) : null } catch { /* تالف */ }
        if (Array.isArray(localParsed) && Array.isArray(row.payload) && !row.deleted) {
          let deletedMap = {}
          try { deletedMap = JSON.parse(localStorage.getItem(`${PREFIX_APP}core:deletedItems`) || '{}') } catch { /* ignore */ }
          const merged = mergeLists(localParsed, row.payload, {
            tombstones: deletedMap[fk] || [],
            onConflict: ({ id, loser }) => {
              try {
                const log = JSON.parse(localStorage.getItem('rafeqi-conflicts') || '[]')
                localStorage.setItem('rafeqi-conflicts', JSON.stringify([{ at: new Date().toISOString(), key: fk, id, loser }, ...log].slice(0, 50)))
              } catch { /* ignore */ }
            },
          })
          const mergedRaw = JSON.stringify(merged)
          if (mergedRaw !== JSON.stringify(row.payload)) touchKeys([fk])
          localStorage.setItem(fk, mergedRaw)
          state.base[fk] = { h: hash(JSON.stringify(row.payload)), t: remoteT }
          changed = true; state.cursor = { t: row.server_updated_at, id: row.id }; continue
        }
        if (merge && localRaw != null && remoteRaw != null) {
          try { remoteRaw = JSON.stringify(mergeValues(row.payload, JSON.parse(localRaw))) } catch { /* keep remote */ }
          if (remoteRaw !== JSON.stringify(row.payload)) touchKeys([fk]) // ستُرفع النسخة المدموجة
          localStorage.setItem(fk, remoteRaw)
          state.base[fk] = { h: hash(JSON.stringify(row.payload)), t: remoteT }
          changed = true; state.cursor = { t: row.server_updated_at, id: row.id }; continue
        }
        if ((mt[fk] || 0) > remoteT) { state.cursor = { t: row.server_updated_at, id: row.id }; continue } // المحلي أحدث — يُرفع لاحقًا
      }
      if (remoteRaw == null) localStorage.removeItem(fk); else localStorage.setItem(fk, remoteRaw)
      state.base[fk] = { h: hash(remoteRaw), t: remoteT }
      changed = true
      state.cursor = { t: row.server_updated_at, id: row.id }
    }
    if (data.length < PAGE) break
  }
  return changed
}

// ---------- الرفع ----------
async function push(state) {
  const mt = readMtimes()
  const keys = new Set([...allAppKeys(), ...Object.keys(state.base)])
  const rows = []
  const hashes = {}
  for (const fk of keys) {
    if (detachedKey(fk)) continue
    const raw = localStorage.getItem(fk)
    const h = hash(raw)
    const b = state.base[fk]
    if (b ? b.h === h : raw == null) continue
    let payload = null
    if (raw != null) { try { payload = JSON.parse(raw) } catch { payload = raw } }
    const t = Math.max(mt[fk] || Date.now(), (b?.t || 0) + 1)
    const { module, key } = splitKey(fk)
    rows.push({ user_id: state.owner, module, key, payload, deleted: raw == null, updated_at: new Date(t).toISOString() })
    hashes[`${module}\u0000${key}`] = { fk, h, t }
  }
  for (let i = 0; i < rows.length; i += 100) {
    checkOwner(state)
    const chunk = rows.slice(i, i + 100)
    const { error } = await supabase.from('records').upsert(chunk, { onConflict: 'user_id,module,key' })
    if (error) throw error
    for (const r of chunk) { const x = hashes[`${r.module}\u0000${r.key}`]; state.base[x.fk] = { h: x.h, t: x.t } }
  }
  return rows.length
}

// ---------- الملفات (صور/صوت) ----------
function stillOwner(state) {
  return currentUser?.id === state.owner && syncOwner() === state.owner
}

function checkOwner(state) {
  if (!stillOwner(state)) throw new Error('تغيّر الحساب')
}

async function syncFiles(state, userId) {
  await ensureMetaMigrated()
  const snap = await idbGet('guest-snapshot', metaStore)
  // الإصدارات القديمة لم تسجل اختيار الرفع، فلا نفترض الموافقة.
  const excluded = new Set(state.includeGuestFiles === true ? [] : snap?.blobs || [])
  checkOwner(state)
  const bucket = supabase.storage.from('files')
  const remote = new Set()
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list(userId, { limit: 1000, offset })
    if (error) throw error
    data.forEach((f) => f.name && f.id && remote.add(f.name))
    if (data.length < 1000) break
  }
  const local = new Set(await listBlobKeys())
  checkOwner(state)
  for (const id of excluded) { local.delete(id); remote.delete(id) }
  state.files = state.files || {}
  // شواهد الحذف: احذف من السحابة ومن هذا الجهاز، ولا ترفع ولا تنزّل المحذوف
  let tombstoneList = []; try { tombstoneList = JSON.parse(localStorage.getItem(`${PREFIX_APP}core:deletedFiles`) || '[]') } catch { /* تالف: يُحجر عند القراءة العادية */ }
  const tombstones = tombstoneIds(tombstoneList)
  const toRemoveRemote = [...tombstones].filter((id) => remote.has(id))
  if (toRemoveRemote.length) {
    const { error } = await bucket.remove(toRemoveRemote.map((id) => `${userId}/${id}`))
    if (error) throw error
    toRemoveRemote.forEach((id) => { remote.delete(id); delete state.files[id] })
  }
  for (const id of tombstones) {
    checkOwner(state)
    if (local.has(id)) { await deleteBlob(id, { tombstone: false }); local.delete(id); delete state.files[id] }
  }
  for (const id of local) {
    if (tombstones.has(id)) continue
    if (remote.has(id)) { state.files[id] = true; continue }
    const blob = await loadBlob(id)
    checkOwner(state)
    if (!blob) continue
    const { error } = await bucket.upload(`${userId}/${id}`, blob, { contentType: blob.type || 'application/octet-stream', upsert: true })
    if (error) throw error
    state.files[id] = true
  }
  let downloaded = 0
  for (const id of remote) {
    if (local.has(id) || tombstones.has(id)) continue
    const { data, error } = await bucket.download(`${userId}/${id}`)
    checkOwner(state)
    if (error) throw error
    await saveBlob(id, data)
    state.files[id] = true
    downloaded++
  }
  return downloaded
}

// ---------- المحرّك ----------
let running = null
let queued = false
let currentUser = null

export async function syncNow(opts = {}) {
  return duringSync(() => syncNowImpl(opts))
}

async function syncNowImpl(opts = {}) {
  if (!cloudEnabled || !currentUser) return
  if (running) { queued = true; return running }
  running = (async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { setStatus({ phase: 'offline' }); return }
    setStatus({ phase: 'syncing', error: null })
    const state = readState()
    if (!state || state.owner !== currentUser.id) { setStatus({ phase: 'idle' }); return }
    try {
      const pulled = await pull(state, opts)
      checkOwner(state)
      await push(state)
      checkOwner(state)
      writeState(state)
      if (pulled) notifyAll()
      const files = await syncFiles(state, state.owner)
      checkOwner(state)
      writeState(state)
      if (files) notifyAll()
      setStatus({ phase: 'idle', lastSyncedAt: Date.now(), error: null })
    } catch (e) {
      if (!stillOwner(state)) return
      writeState(state)
      setStatus({ phase: navigator.onLine === false ? 'offline' : 'error', error: e?.message || String(e) })
    }
  })()
  try { await running } finally {
    running = null
    if (queued) { queued = false; setTimeout(() => syncNow(), 50) }
  }
}

/**
 * يجهّز أول مزامنة لهذا المستخدم على هذا الجهاز.
 * mode: 'upload' (ارفع/ادمج بياناتي المحلية) | 'cloud' (استخدم بيانات الحساب فقط)
 */
export async function startFirstSync(user, mode, { dropDemo = false } = {}) {
  return duringSync(() => startFirstSyncImpl(user, mode, { dropDemo }))
}

async function startFirstSyncImpl(user, mode, { dropDemo = false } = {}) {
  const previousOwner = syncOwner()
  if (!user?.id || (previousOwner && previousOwner !== user.id)) {
    throw new Error('بيانات هذا الجهاز مرتبطة بحساب آخر. سجّل الدخول بالحساب السابق ثم اختر تسجيل الخروج منه قبل بدء مزامنة حساب جديد.')
  }
  await saveGuestSnapshot()
  if (syncOwner() !== previousOwner) throw new Error('تغيّر الحساب أثناء تجهيز المزامنة؛ لم تبدأ مزامنة الحساب الجديد.')
  if (mode === 'cloud') {
    for (const k of allAppKeys()) localStorage.removeItem(k)
    // لا نعيد البيانات التجريبية داخل الحساب
    localStorage.setItem(`${PREFIX_APP}core:seeded`, JSON.stringify(Object.fromEntries(allModules.map((m) => [m.id, true]))))
  } else {
    if (dropDemo) clearDemoData()
    touchKeys(allAppKeys())
  }
  writeState({ owner: user.id, includeGuestFiles: mode === 'upload', cursor: null, base: {}, files: {} })
  currentUser = user
  notifyAll()
  await syncNow({ merge: mode === 'upload' })
}

/** يبدأ المزامنة التلقائية لمستخدم مسجّل (بعد أول مزامنة) */
let stopAuto = null
export function startAutoSync(user) {
  if (!user?.id || syncOwner() !== user.id) { stopAutoSync(); return }
  currentUser = user
  if (stopAuto) return
  let t
  const schedule = () => { clearTimeout(t); t = setTimeout(() => syncNow(), 1500) }
  const off = onLocalChange((k) => { if (k === '*' || k?.startsWith(PREFIX_APP)) schedule() })
  const onOnline = () => syncNow()
  const onVis = () => { if (document.visibilityState === 'visible') syncNow() }
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onVis)
  const iv = setInterval(() => syncNow(), 60_000)
  stopAuto = () => { off(); clearTimeout(t); clearInterval(iv); window.removeEventListener('online', onOnline); document.removeEventListener('visibilitychange', onVis); stopAuto = null }
  syncNow()
}

export function stopAutoSync() { stopAuto?.(); currentUser = null; setStatus({ phase: 'idle', error: null }) }

/** عند الخروج: keep=true يبقي البيانات كضيف، keep=false يمسح بيانات الحساب ويرجع بيانات الضيف السابقة */
export async function onSignedOut({ keep, ownerId }) {
  return duringSync(() => onSignedOutImpl({ keep, ownerId }))
}

async function onSignedOutImpl({ keep, ownerId }) {
  const state = readState()
  stopAutoSync()
  // قبل أول مزامنة لا توجد بيانات حساب على الجهاز، ولا يحق لحساب آخر مسحها.
  if (!state?.owner || (ownerId && state.owner !== ownerId)) return
  localStorage.removeItem(STATE_KEY)
  if (!keep) {
    const snap = await restoreGuestSnapshot()
    const guestBlobs = new Set(snap?.blobs || [])
    for (const id of Object.keys(state?.files || {})) if (!guestBlobs.has(id)) await deleteBlob(id, { tombstone: false }).catch(() => {})
  } else {
    await ensureMetaMigrated()
    await idbDel('guest-snapshot', metaStore)
  }
  notifyAll()
}
