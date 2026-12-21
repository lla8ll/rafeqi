// حجر البيانات التالفة: إذا تلف JSON مفتاح ما، نحفظ نسخته الخام هنا قبل أي استبدال،
// حتى لا تضيع البيانات بصمت. المفاتيح خارج بادئة rafeqi: فلا تدخل المزامنة أو النسخة الاحتياطية.
export const QUARANTINE_PREFIX = 'rafeqi-quarantine:'

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')

export function quarantineRaw(storage, fullKey, raw) {
  if (!storage || raw == null) return null
  // لا نكرر حجر نفس المحتوى التالف عند كل قراءة
  for (const item of listQuarantine(storage)) {
    if (item.key === fullKey && storage.getItem(item.storageKey) === raw) return item.storageKey
  }
  const storageKey = `${QUARANTINE_PREFIX}${fullKey}:${stamp()}`
  try {
    storage.setItem(storageKey, raw)
    return storageKey
  } catch {
    return null // التخزين ممتلئ أصلًا — لا نكسر التطبيق
  }
}

export function listQuarantine(storage) {
  const out = []
  if (!storage) return out
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k?.startsWith(QUARANTINE_PREFIX)) {
      const rest = k.slice(QUARANTINE_PREFIX.length)
      const cut = rest.lastIndexOf(':20')
      out.push({ storageKey: k, key: cut > 0 ? rest.slice(0, cut) : rest, at: cut > 0 ? rest.slice(cut + 1) : '' })
    }
  }
  return out.sort((a, b) => b.storageKey.localeCompare(a.storageKey))
}

export function clearQuarantine(storage) {
  for (const item of listQuarantine(storage)) storage.removeItem(item.storageKey)
}
