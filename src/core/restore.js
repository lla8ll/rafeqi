import { detachedKey } from './detached.js'
import { BackupError, mergeStoredValues, normalizePayload } from './backup.js'

const deleted = 'rafeqi:core:deletedFiles'
const invalid = () => new BackupError('invalid-payload', 'محتوى النسخة غير صالح أو غير مكتمل.')

export async function prepareRestore(obj, mode) {
  if (!['merge', 'replace'].includes(mode) || !obj?.data ||
      (obj.version !== undefined && obj.version !== 1) ||
      (mode === 'replace' && !obj.files)) throw invalid()
  const { data, files } = normalizePayload(obj)
  for (const key of Object.keys(data)) if (detachedKey(key)) delete data[key]
  if (mode === 'replace' && !Object.keys(data).length && !Object.keys(files).length) throw invalid()
  const blobs = new Map()
  for (const [id, url] of Object.entries(files ?? {})) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw invalid()
      blobs.set(id, await response.blob())
    } catch { throw invalid() }
  }
  return { data, blobs, replace: mode === 'replace' }
}

function planChanges({ data, blobs, replace }, removed, keys, mtimeKey) {
  const changes = new Map()
  for (const [key, raw] of Object.entries(data)) {
    changes.set(key, replace ? raw : mergeStoredValues(localStorage.getItem(key), raw))
  }
  if (replace) for (const key of keys) if (!changes.has(key)) changes.set(key, null)

  // لا يُحذف ملف مستعاد في دورة المزامنة التالية، ولا تضيع شواهد الحذف السابقة.
  const old = JSON.parse(localStorage.getItem(deleted) ?? '[]')
  const incoming = JSON.parse(data[deleted] ?? '[]')
  if (!Array.isArray(old) || !Array.isArray(incoming)) throw invalid()
  const marks = new Map()
  for (const mark of [...old, ...incoming]) {
    if (!mark?.id) throw invalid()
    if (!blobs.has(mark.id) && !(marks.get(mark.id)?.at > mark.at)) marks.set(mark.id, mark)
  }
  const now = Date.now()
  for (const id of removed) marks.set(id, { id, at: now })
  if (marks.size || data[deleted] || old.length) changes.set(deleted, JSON.stringify([...marks.values()]))

  const times = JSON.parse(localStorage.getItem(mtimeKey) ?? '{}')
  if (!times || typeof times !== 'object' || Array.isArray(times)) throw invalid()
  for (const key of changes.keys()) times[key] = now
  if (changes.size) changes.set(mtimeKey, JSON.stringify(times))
  return [...changes].map(([key, value]) => ({ key, value, before: localStorage.getItem(key) }))
    .filter(entry => entry.value !== entry.before)
    // اكتب القيم الجديدة قبل إسقاط المفاتيح القديمة، ولو تطلب ذلك مساحة مؤقتة.
    .sort((a, b) => Number(a.value === null) - Number(b.value === null))
}

function write(key, value) {
  if (value === null) localStorage.removeItem(key)
  else localStorage.setItem(key, value)
}

// IndexedDB يحتفظ بالملفات الأصلية حتى complete. سجل التراجع في الذاكرة
// يعالج أخطاء الكتابة والإلغاء، ولا يوفر معاملة عابرة للمخزنين عند انهيار المتصفح.
export function commitRestore(store, plan, allKeys, mtimeKey, protectedIds) {
  return new Promise((resolve, reject) => {
    const tx = store.transaction
    const undo = []
    let failure
    function rollback() {
      const errors = []
      while (undo.length) {
        const { key, value, before } = undo.pop()
        try {
          const current = localStorage.getItem(key)
          if (current === before) continue
          if (current !== value) throw new Error('تعديل متزامن')
          write(key, before)
        } catch (error) { errors.push(error) }
      }
      if (errors.length) failure = new AggregateError([failure, ...errors], 'تعذّر التراجع الكامل. أوقف المزامنة واحتفظ بنسختك الاحتياطية.')
    }
    function abort(error) {
      failure = error
      rollback()
      tx.abort()
    }
    tx.oncomplete = () => resolve()
    tx.onabort = () => {
      failure ||= tx.error || new Error('أُلغيت معاملة الملفات.')
      rollback()
      reject(failure)
    }
    const scan = store.getAllKeys()
    scan.onsuccess = () => {
      try {
        const removed = plan.replace
          ? scan.result.filter(id => !plan.blobs.has(id) && !protectedIds.has(id)) : []
        const changes = planChanges(plan, removed, allKeys(), mtimeKey)
        for (const [id, blob] of plan.blobs) {
          if (protectedIds.has(id)) throw new Error('يتعارض ملف مع ملف ضيف محفوظ.')
          store.put(blob, id)
        }
        for (const id of removed) store.delete(id)
        // هذا الطلب يأتي بعد كل عمليات الملفات ويبقي المعاملة قابلة للإلغاء.
        store.count().onsuccess = () => {
          try {
            if (changes.some(({ key, before }) => localStorage.getItem(key) !== before)) {
              throw new Error('تغيّرت البيانات أثناء الاستعادة. أعد المحاولة.')
            }
            for (const entry of changes) {
              write(entry.key, entry.value)
              undo.push(entry)
            }
          } catch (error) { abort(error) }
        }
      } catch (error) { abort(error) }
    }
  })
}
