// النسخ الاحتياطي المشفّر (.rafeqi) — تشفير كامل على الجهاز بـ Web Crypto، بدون أي خادم أو مفتاح.
// تُقبل عند الاستعادة ملفات الاسم القديم (.yawmi بترويسة "YAWMIBK1") وتُحوَّل مفاتيحها تلقائيًا.
//
// تنسيق الملف (الإصدار 1، ثنائي):
//   [0..8)   الترويسة السحرية  "RAFEQIBK"
//   [8..12)  طول ترويسة JSON (uint32 big-endian)
//   [12..)   ترويسة JSON (UTF-8) — بيانات وصفية غير سرّية + معاملات التشفير، وتُستخدم AAD لـ AES-GCM
//   [..end]  النص المشفّر (AES-256-GCM، مع وسم المصادقة في آخره)
// المشتق: PBKDF2-HMAC-SHA256 بملح عشوائي 16 بايت وعدد دورات مخزَّن في الترويسة (الافتراضي 600,000).
// المحتوى قبل التشفير: JSON لنسخة التطبيق (data + files) مضغوطًا gzip عند توفر CompressionStream.

export const BACKUP_EXT = '.rafeqi'
export const LEGACY_BACKUP_EXT = '.yawmi'
export const BACKUP_FORMAT = 1
export const KDF_ITERATIONS = 600_000
export const MIN_ITERATIONS = 310_000
export const MAX_ITERATIONS = 5_000_000
export const MIN_PASSWORD_LENGTH = 8

const MAGIC = new TextEncoder().encode('RAFEQIBK')
const LEGACY_MAGIC = new TextEncoder().encode('YAWMIBK1')
const SALT_LEN = 16
const IV_LEN = 12
const MAX_HEADER = 64 * 1024
const APP_PREFIX = 'rafeqi:'
const LEGACY_APP_PREFIX = 'yawmi:'
const APP_NAMES = ['rafeqi', 'yawmi'] // الثاني اسم قديم يُقبل عند الاستعادة فقط

export class BackupError extends Error {
  constructor(code, message) { super(message); this.name = 'BackupError'; this.code = code }
}

const MSG = {
  'password-required': 'يرجى إدخال كلمة المرور.',
  'password-short': `كلمة المرور قصيرة؛ الحد الأدنى ${MIN_PASSWORD_LENGTH} أحرف.`,
  'not-backup': 'هذا الملف ليس نسخة احتياطية مشفّرة من «رفيقي».',
  'unsupported-version': 'إصدار هذه النسخة أحدث من إصدار التطبيق الحالي؛ حدّث التطبيق ثم أعد المحاولة.',
  corrupt: 'الملف تالف أو غير مكتمل ولا يمكن قراءته.',
  'wrong-password': 'كلمة المرور غير صحيحة، أو أن الملف تالف.',
  'invalid-payload': 'محتوى النسخة غير صالح.',
  unsupported: 'هذا المتصفح لا يدعم التشفير المطلوب (Web Crypto).',
}
const fail = (code) => new BackupError(code, MSG[code])

// ---------- أدوات ثنائية ----------
const enc = new TextEncoder()
const dec = new TextDecoder('utf-8', { fatal: true })

export function toB64(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
export function fromB64(str) {
  const s = atob(str)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

const subtle = () => {
  const c = globalThis.crypto
  if (!c?.subtle || !c.getRandomValues) throw fail('unsupported')
  return c
}

const canGzip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined' && typeof Response !== 'undefined' && typeof Blob !== 'undefined'
async function pipeThrough(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

async function deriveKey(password, salt, iterations, usages) {
  const c = subtle()
  const base = await c.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey'])
  return c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, usages)
}

// ---------- التحقق من محتوى النسخة وضمّه ----------
/** يتحقق من بنية نسخة التطبيق (قبل التشفير أو بعد فكّه) ويعيد ملخصًا */
export function validatePayload(obj) {
  if (!obj || typeof obj !== 'object' || !APP_NAMES.includes(obj.app)) throw fail('invalid-payload')
  const data = obj.data ?? {}
  const files = obj.files ?? {}
  if (typeof data !== 'object' || Array.isArray(data) || typeof files !== 'object' || Array.isArray(files)) throw fail('invalid-payload')
  for (const [k, v] of Object.entries(data)) {
    if ((!k.startsWith(APP_PREFIX) && !k.startsWith(LEGACY_APP_PREFIX)) || typeof v !== 'string') throw fail('invalid-payload')
    try { JSON.parse(v) } catch { throw fail('invalid-payload') }
  }
  const MAX_FILE_CHARS = 28 * 1024 * 1024 // ~20MB ثنائي بعد base64
  const MAX_TOTAL_CHARS = 128 * 1024 * 1024
  let total = 0
  for (const [k, v] of Object.entries(files)) {
    if (!k || k.length > 256 || typeof v !== 'string' || !v.startsWith('data:') || v.length > MAX_FILE_CHARS) throw fail('invalid-payload')
    total += v.length
    if (total > MAX_TOTAL_CHARS) throw fail('invalid-payload')
  }
  for (const v of Object.values(data)) { total += v.length; if (total > MAX_TOTAL_CHARS) throw fail('invalid-payload') }
  return { keys: Object.keys(data).length, files: Object.keys(files).length, exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : null }
}

/** يحوّل نسخة قديمة (app/مفاتيح yawmi) للهوية الجديدة دون تغيير محتوى المستخدم */
export function normalizePayload(obj) {
  validatePayload(obj)
  const data = {}
  for (const [k, v] of Object.entries(obj.data ?? {})) {
    const nk = k.startsWith(LEGACY_APP_PREFIX) ? APP_PREFIX + k.slice(LEGACY_APP_PREFIX.length) : k
    let value = v
    if (nk === `${APP_PREFIX}core:deletedItems`) {
      try {
        const map = JSON.parse(v)
        if (map && typeof map === 'object' && !Array.isArray(map)) {
          const renamed = {}
          for (const [mk, mv] of Object.entries(map)) renamed[mk.startsWith(LEGACY_APP_PREFIX) ? APP_PREFIX + mk.slice(LEGACY_APP_PREFIX.length) : mk] = mv
          value = JSON.stringify(renamed)
        }
      } catch { /* validatePayload تحقق من JSON أصلًا */ }
    }
    data[nk] = nk in data ? mergeStoredValues(data[nk], value) : value
  }
  return { ...obj, app: 'rafeqi', data }
}

const isIdList = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => x && typeof x === 'object' && !Array.isArray(x) && x.id != null)

/**
 * دمج قيمة محفوظة محليًا مع قيمة من النسخة (كلاهما نص JSON):
 *  - قوائم عناصر لها id: اتحاد القائمتين، وعند تطابق id تفوز نسخة الملف
 *  - كائنات: دمج سطحي والقيم من الملف تفوز
 *  - غير ذلك: قيمة الملف
 */
export function mergeStoredValues(localRaw, incomingRaw) {
  if (localRaw == null) return incomingRaw
  let local, incoming
  try { local = JSON.parse(localRaw); incoming = JSON.parse(incomingRaw) } catch { return incomingRaw }
  if (isIdList(local) && isIdList(incoming)) {
    const out = []
    const seen = new Set()
    for (const x of incoming) { out.push(x); seen.add(x.id) }
    for (const x of local) if (!seen.has(x.id)) out.push(x)
    return JSON.stringify(out)
  }
  if (local && incoming && typeof local === 'object' && typeof incoming === 'object' && !Array.isArray(local) && !Array.isArray(incoming)) {
    return JSON.stringify({ ...local, ...incoming })
  }
  return incomingRaw
}

// ---------- الحاوية ----------
function parseContainer(bytes) {
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes)
  const magicOk = (m) => m.every((b, i) => bytes[i] === b)
  if (bytes.length < MAGIC.length + 4 || (!magicOk(MAGIC) && !magicOk(LEGACY_MAGIC))) throw fail('not-backup')
  const hlen = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(MAGIC.length, false)
  const hStart = MAGIC.length + 4
  if (hlen === 0 || hlen > MAX_HEADER || hStart + hlen >= bytes.length) throw fail('corrupt')
  const headerBytes = bytes.subarray(hStart, hStart + hlen)
  let header
  try { header = JSON.parse(dec.decode(headerBytes)) } catch { throw fail('corrupt') }
  if (!header || typeof header !== 'object' || !APP_NAMES.includes(header.app)) throw fail('not-backup')
  if (!Number.isInteger(header.format) || header.format < 1) throw fail('corrupt')
  if (header.format > BACKUP_FORMAT) throw fail('unsupported-version')
  const kdf = header.kdf, cipher = header.cipher
  if (!kdf || kdf.name !== 'PBKDF2' || kdf.hash !== 'SHA-256' || !Number.isInteger(kdf.iterations) || kdf.iterations < MIN_ITERATIONS || kdf.iterations > MAX_ITERATIONS) throw fail('corrupt')
  if (!cipher || cipher.name !== 'AES-GCM' || cipher.tagLength !== 128) throw fail('corrupt')
  if (header.compression !== 'gzip' && header.compression !== 'none') throw fail('corrupt')
  let salt, iv
  try { salt = fromB64(kdf.salt); iv = fromB64(cipher.iv) } catch { throw fail('corrupt') }
  if (salt.length !== SALT_LEN || iv.length !== IV_LEN) throw fail('corrupt')
  const ciphertext = bytes.subarray(hStart + hlen)
  if (ciphertext.length < 17) throw fail('corrupt') // وسم المصادقة 16 بايت + بايت واحد على الأقل
  return { header, headerBytes, salt, iv, ciphertext }
}

/** يقرأ الترويسة غير السرّية (التاريخ، عدد العناصر…) دون كلمة مرور — لعرضها قبل الاستعادة */
export function readBackupHeader(bytes) {
  const { header } = parseContainer(bytes)
  return { format: header.format, appVersion: header.appVersion ?? null, createdAt: header.createdAt ?? null, meta: header.meta ?? null, iterations: header.kdf.iterations }
}

/**
 * يشفّر نسخة التطبيق ويعيد بايتات ملف .rafeqi
 * @param {object} payload ناتج exportBackup()
 * @param {string} password
 * @param {{appVersion?: string, iterations?: number}} [opts]
 */
export async function encryptBackup(payload, password, { appVersion = null, iterations = KDF_ITERATIONS } = {}) {
  if (typeof password !== 'string' || !password) throw fail('password-required')
  if (password.length < MIN_PASSWORD_LENGTH) throw fail('password-short')
  payload = normalizePayload(payload)
  const summary = validatePayload(payload)
  const c = subtle()
  const salt = c.getRandomValues(new Uint8Array(SALT_LEN))
  const iv = c.getRandomValues(new Uint8Array(IV_LEN))
  let plain = enc.encode(JSON.stringify(payload))
  const plainBytes = plain.length
  const gzip = canGzip()
  if (gzip) plain = await pipeThrough(plain, new CompressionStream('gzip'))
  const header = {
    format: BACKUP_FORMAT,
    app: 'rafeqi',
    appVersion,
    createdAt: new Date().toISOString(),
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: toB64(salt), normalization: 'NFKC' },
    cipher: { name: 'AES-GCM', iv: toB64(iv), tagLength: 128 },
    compression: gzip ? 'gzip' : 'none',
    meta: { keys: summary.keys, files: summary.files, plainBytes },
  }
  const headerBytes = enc.encode(JSON.stringify(header))
  const key = await deriveKey(password, salt, iterations, ['encrypt'])
  const ct = new Uint8Array(await c.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: headerBytes, tagLength: 128 }, key, plain))
  // نبني الحاوية من نفس بايتات الترويسة المستخدمة AAD تمامًا
  const out = new Uint8Array(MAGIC.length + 4 + headerBytes.length + ct.length)
  out.set(MAGIC, 0)
  new DataView(out.buffer).setUint32(MAGIC.length, headerBytes.length, false)
  out.set(headerBytes, MAGIC.length + 4)
  out.set(ct, MAGIC.length + 4 + headerBytes.length)
  return out
}

/** يفكّ ملف .rafeqi (أو .yawmi قديم) ويعيد { payload, summary, header } أو يرمي BackupError برسالة عربية */
export async function decryptBackup(bytes, password) {
  if (typeof password !== 'string' || !password) throw fail('password-required')
  const { header, headerBytes, salt, iv, ciphertext } = parseContainer(bytes)
  const c = subtle()
  const key = await deriveKey(password, salt, header.kdf.iterations, ['decrypt'])
  let plain
  try {
    plain = new Uint8Array(await c.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: headerBytes, tagLength: 128 }, key, ciphertext))
  } catch {
    throw fail('wrong-password')
  }
  if (header.compression === 'gzip') {
    if (!canGzip()) throw fail('unsupported')
    try { plain = await pipeThrough(plain, new DecompressionStream('gzip')) } catch { throw fail('corrupt') }
  }
  let payload
  try { payload = JSON.parse(dec.decode(plain)) } catch { throw fail('corrupt') }
  payload = normalizePayload(payload)
  const summary = validatePayload(payload)
  return { payload, summary, header: { format: header.format, appVersion: header.appVersion ?? null, createdAt: header.createdAt ?? null, meta: header.meta ?? null } }
}

/** اسم ملف مقترح: rafeqi-backup-2026-12-02.rafeqi (بتاريخ الجهاز المحلي) */
export function backupFileName(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `rafeqi-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}${BACKUP_EXT}`
}
