import { describe, it, expect } from 'vitest'
import { encryptBackup, decryptBackup, readBackupHeader, validatePayload, normalizePayload, mergeStoredValues, BackupError, MIN_ITERATIONS, backupFileName } from './backup.js'

const FAST = { iterations: MIN_ITERATIONS, appVersion: '1.3.0' } // أقل عدد دورات مسموح لتسريع الاختبار
const sample = () => ({
  app: 'rafeqi', version: 1, exportedAt: '2026-12-02T10:00:00.000Z',
  data: { 'rafeqi:documents:items': JSON.stringify([{ id: 'a', title: 'جواز السفر' }]), 'rafeqi:core:profile': JSON.stringify({ name: 'هيل' }) },
  files: { 'img-1': 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' },
})
const PW = 'جملة سرّية طويلة 123'
const code = async (p) => { try { await p; return null } catch (e) { return e instanceof BackupError ? e.code : `other:${e?.message}` } }

describe('تشفير/فك تشفير النسخة', () => {
  it('رحلة كاملة تعيد البيانات كما هي (بما فيها العربية والملفات)', async () => {
    const src = sample()
    const bytes = await encryptBackup(src, PW, FAST)
    const { payload, summary, header } = await decryptBackup(bytes, PW)
    expect(payload).toEqual(src)
    expect(summary).toEqual({ keys: 2, files: 1, exportedAt: src.exportedAt })
    expect(header.format).toBe(1)
    expect(header.appVersion).toBe('1.3.0')
  })

  it('الملف لا يحتوي النص الصريح ولا كلمة المرور', async () => {
    const bytes = await encryptBackup(sample(), PW, FAST)
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text).not.toContain('rafeqi:documents')
    expect(text).not.toContain('SkZJRg')
    expect(text).not.toContain('هيل')
    expect(Buffer.from(bytes).includes(Buffer.from(PW))).toBe(false)
  })

  it('ملح وIV عشوائيان: نفس المدخلات تنتج مخرجات مختلفة', async () => {
    const a = await encryptBackup(sample(), PW, FAST)
    const b = await encryptBackup(sample(), PW, FAST)
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false)
  })

  it('كلمة مرور خاطئة → wrong-password', async () => {
    const bytes = await encryptBackup(sample(), PW, FAST)
    expect(await code(decryptBackup(bytes, PW + 'x'))).toBe('wrong-password')
  })

  it('كلمة مرور فارغة أو قصيرة', async () => {
    expect(await code(encryptBackup(sample(), '', FAST))).toBe('password-required')
    expect(await code(encryptBackup(sample(), '1234567', FAST))).toBe('password-short')
    const bytes = await encryptBackup(sample(), PW, FAST)
    expect(await code(decryptBackup(bytes, ''))).toBe('password-required')
  })

  it('العبث بالنص المشفّر أو الترويسة يُكشف', async () => {
    const bytes = await encryptBackup(sample(), PW, FAST)
    const flipCt = new Uint8Array(bytes); flipCt[flipCt.length - 5] ^= 0xff
    expect(await code(decryptBackup(flipCt, PW))).toBe('wrong-password')
    const hlen = new DataView(bytes.buffer, bytes.byteOffset).getUint32(8, false)
    const flipHeader = new Uint8Array(bytes); flipHeader[12 + hlen - 3] ^= 0x01 // AAD
    expect(await code(decryptBackup(flipHeader, PW))).toMatch(/wrong-password|corrupt/)
  })

  it('ملف مقطوع أو ليس نسخة', async () => {
    const bytes = await encryptBackup(sample(), PW, FAST)
    expect(await code(decryptBackup(bytes.slice(0, 20), PW))).toBe('corrupt')
    expect(await code(decryptBackup(bytes.slice(0, bytes.length - 40), PW))).toBe('wrong-password')
    expect(await code(decryptBackup(new TextEncoder().encode('{"app":"yawmi"}'), PW))).toBe('not-backup')
    expect(await code(decryptBackup(new Uint8Array(3), PW))).toBe('not-backup')
  })

  it('إصدار أحدث من المدعوم', async () => {
    const bytes = await encryptBackup(sample(), PW, FAST)
    const hlen = new DataView(bytes.buffer, bytes.byteOffset).getUint32(8, false)
    const h = JSON.parse(new TextDecoder().decode(bytes.slice(12, 12 + hlen))); h.format = 99
    const hb = new TextEncoder().encode(JSON.stringify(h))
    const out = new Uint8Array(12 + hb.length + (bytes.length - 12 - hlen))
    out.set(bytes.slice(0, 8)); new DataView(out.buffer).setUint32(8, hb.length, false); out.set(hb, 12); out.set(bytes.slice(12 + hlen), 12 + hb.length)
    expect(await code(decryptBackup(out, PW))).toBe('unsupported-version')
  })

  it('يرفض عدد دورات أقل من الحد الأدنى', async () => {
    const bytes = await encryptBackup(sample(), PW, FAST)
    const hlen = new DataView(bytes.buffer, bytes.byteOffset).getUint32(8, false)
    const h = JSON.parse(new TextDecoder().decode(bytes.slice(12, 12 + hlen))); h.kdf.iterations = 1000
    const hb = new TextEncoder().encode(JSON.stringify(h))
    const out = new Uint8Array(12 + hb.length + (bytes.length - 12 - hlen))
    out.set(bytes.slice(0, 8)); new DataView(out.buffer).setUint32(8, hb.length, false); out.set(hb, 12); out.set(bytes.slice(12 + hlen), 12 + hb.length)
    expect(await code(decryptBackup(out, PW))).toBe('corrupt')
  })

  it('الترويسة تُقرأ بدون كلمة مرور وتُظهر البيانات الوصفية فقط', async () => {
    const bytes = await encryptBackup(sample(), PW, FAST)
    const h = readBackupHeader(bytes)
    expect(h.format).toBe(1)
    expect(h.meta).toMatchObject({ keys: 2, files: 1 })
    expect(h.iterations).toBe(MIN_ITERATIONS)
    expect(Number.isNaN(Date.parse(h.createdAt))).toBe(false)
  })

  it('الإعداد الافتراضي ≥ 310000 دورة', async () => {
    const bytes = await encryptBackup(sample(), PW)
    expect(readBackupHeader(bytes).iterations).toBeGreaterThanOrEqual(310_000)
  }, 20000)
})

describe('التحقق من المحتوى', () => {
  it('يرفض بنى غير صالحة', () => {
    expect(() => validatePayload(null)).toThrow(BackupError)
    expect(() => validatePayload({ app: 'other' })).toThrow(BackupError)
    expect(() => validatePayload({ app: 'rafeqi', data: { 'evil:key': '1' } })).toThrow(BackupError)
    expect(() => validatePayload({ app: 'rafeqi', data: { 'rafeqi:a:b': 5 } })).toThrow(BackupError)
    expect(() => validatePayload({ app: 'rafeqi', data: { 'rafeqi:a:b': '{bad' } })).toThrow(BackupError)
    expect(() => validatePayload({ app: 'rafeqi', files: { x: 'http://x' } })).toThrow(BackupError)
  })
  it('يقبل نسخة بلا ملفات', () => expect(validatePayload({ app: 'rafeqi', data: {} })).toMatchObject({ keys: 0, files: 0 }))
})

describe('دمج القيم', () => {
  const j = JSON.stringify
  it('بدون قيمة محلية تؤخذ قيمة النسخة', () => expect(mergeStoredValues(null, j([{ id: 1 }]))).toBe(j([{ id: 1 }])))
  it('قوائم بالـ id: اتحاد، وتفوز النسخة عند التطابق', () => {
    const out = JSON.parse(mergeStoredValues(j([{ id: 'a', v: 'محلي' }, { id: 'b', v: 1 }]), j([{ id: 'a', v: 'ملف' }, { id: 'c', v: 2 }])))
    expect(out.map((x) => x.id).sort()).toEqual(['a', 'b', 'c'])
    expect(out.find((x) => x.id === 'a').v).toBe('ملف')
  })
  it('كائنات: دمج سطحي', () => expect(JSON.parse(mergeStoredValues(j({ a: 1, b: 2 }), j({ b: 3 })))).toEqual({ a: 1, b: 3 }))
  it('قيم أخرى: تفوز النسخة', () => expect(mergeStoredValues(j('x'), j('y'))).toBe(j('y')))
})

it('اسم الملف', () => expect(backupFileName(new Date(2026, 11, 2))).toBe('rafeqi-backup-2026-12-02.rafeqi'))

describe('توافق النسخ القديمة (.yawmi)', () => {
  it('نسخة قديمة بمفاتيح yawmi تُستعاد بمفاتيح rafeqi', async () => {
    const old = { app: 'yawmi', version: 1, exportedAt: '2026-12-01T00:00:00.000Z',
      data: { 'yawmi:core:profile': JSON.stringify({ name: 'هيل' }),
              'yawmi:core:deletedItems': JSON.stringify({ 'yawmi:agenda:tasks': [{ id: 'x', at: 1 }] }) }, files: {} }
    const bytes = await encryptBackup(old, PW, FAST)
    const { payload } = await decryptBackup(bytes, PW)
    expect(payload.app).toBe('rafeqi')
    expect(Object.keys(payload.data).sort()).toEqual(['rafeqi:core:deletedItems', 'rafeqi:core:profile'])
    expect(JSON.parse(payload.data['rafeqi:core:deletedItems'])).toEqual({ 'rafeqi:agenda:tasks': [{ id: 'x', at: 1 }] })
  })
  it('ترويسة YAWMIBK1 القديمة مقبولة', async () => {
    const bytes = await encryptBackup(sample(), PW, FAST)
    const legacy = new Uint8Array(bytes); legacy.set(new TextEncoder().encode('YAWMIBK1'), 0)
    expect(readBackupHeader(legacy).format).toBe(1)
    const { payload } = await decryptBackup(legacy, PW)
    expect(payload.app).toBe('rafeqi')
  })
  it('normalizePayload يدمج المفتاحين القديم والجديد', () => {
    const out = normalizePayload({ app: 'yawmi', data: {
      'yawmi:agenda:tasks': JSON.stringify([{ id: 'a' }]),
      'rafeqi:agenda:tasks': JSON.stringify([{ id: 'b' }]) } })
    expect(JSON.parse(out.data['rafeqi:agenda:tasks']).map((x) => x.id).sort()).toEqual(['a', 'b'])
  })
})

describe('SEC-03 حدود حجم النسخة', () => {
  it('يرفض ملفًا غير data: وملفًا فوق الحد', async () => {
    const { validatePayload } = await import('./backup.js')
    expect(() => validatePayload({ app: 'rafeqi', data: {}, files: { a: 'https://evil.example/x' } })).toThrow()
    expect(() => validatePayload({ app: 'rafeqi', data: {}, files: { a: 'data:image/png;base64,' + 'A'.repeat(29 * 1024 * 1024) } })).toThrow()
  })
})
