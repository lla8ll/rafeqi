// سجل أخطاء محلي للتشخيص — آخر ٢٠ خطأ، على الجهاز فقط (لا يُزامَن ولا يُرسَل).
const KEY = 'rafeqi-error-log'
const MAX = 20

export function readErrorLog(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(KEY))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function logError(entry, storage = globalThis.localStorage) {
  const item = {
    at: new Date().toISOString(),
    module: entry?.module || null,
    path: entry?.path || null,
    message: String(entry?.message || entry || 'خطأ غير معروف').slice(0, 300),
  }
  const next = [item, ...readErrorLog(storage)].slice(0, MAX)
  try { storage?.setItem(KEY, JSON.stringify(next)) } catch { /* امتلاء التخزين: نتجاهل */ }
  return next
}
