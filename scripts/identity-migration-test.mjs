// اختبار ترحيل الهوية: بيانات بالاسم القديم (yawmi) يجب أن تظهر كاملة بعد إعادة التحميل
// BASE=http://127.0.0.1:4173 node scripts/identity-migration-test.mjs
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'http://127.0.0.1:4173'
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('✗', m) } else console.log('✓', m) }

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 414, height: 896 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1000)

// زرع بيانات كما كانت قبل الترحيل تمامًا
await page.evaluate(async () => {
  localStorage.clear()
  localStorage.setItem('yawmi:core:profile', JSON.stringify({ name: 'مستخدم قديم' }))
  localStorage.setItem('yawmi:core:seeded', JSON.stringify({ agenda: true }))
  localStorage.setItem('yawmi:agenda:tasks', JSON.stringify([{ id: 't1', title: 'مهمة قديمة', demo: false }]))
  localStorage.setItem('yawmi-auth', JSON.stringify({ access_token: 'legacy-token' }))
  localStorage.setItem('yawmi-sync:mtime', JSON.stringify({ 'yawmi:agenda:tasks': 42 }))
  sessionStorage.setItem('yawmi:cv:ad', 'إعلان قديم')
  const put = (dbName, store, key, value) => new Promise((res, rej) => {
    const r = indexedDB.open(dbName)
    r.onupgradeneeded = () => r.result.createObjectStore(store)
    r.onsuccess = () => {
      const tx = r.result.transaction(store, 'readwrite')
      tx.objectStore(store).put(value, key)
      tx.oncomplete = () => { r.result.close(); res() }
      tx.onerror = () => rej(tx.error)
    }
    r.onerror = () => rej(r.error)
  })
  await put('rafeqi-files', 'files', 'collision', new Blob(['current']))
  await put('yawmi-files', 'files', 'collision', new Blob(['original']))
  await put('yawmi-files', 'files', 'legacy-blob', new Blob(['صورة-قديمة'], { type: 'text/plain' }))
  await put('yawmi-sync', 'meta', 'guest-snapshot', { data: { 'yawmi:core:profile': '{"name":"ضيف"}' }, blobs: [], at: 1 })
})

await page.reload({ waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
// فتح الإعدادات يمرّ بمسارات قراءة التخزين والملفات
await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)

const state = await page.evaluate(async () => {
  const dbs = indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : []
  const readDb = (dbName, store, key) => new Promise((res) => {
    const r = indexedDB.open(dbName)
    r.onsuccess = () => {
      if (!r.result.objectStoreNames.contains(store)) { r.result.close(); res(null); return }
      const q = r.result.transaction(store).objectStore(store).get(key)
      q.onsuccess = async () => { const v = q.result; r.result.close(); res(v instanceof Blob ? await v.text() : v ?? null) }
      q.onerror = () => res(null)
    }
    r.onerror = () => res(null)
  })
  return {
    keys: Object.keys(localStorage),
    profile: localStorage.getItem('rafeqi:core:profile'),
    tasks: localStorage.getItem('rafeqi:agenda:tasks'),
    auth: localStorage.getItem('rafeqi-auth'),
    mtime: localStorage.getItem('rafeqi-sync:mtime'),
    sessionAd: sessionStorage.getItem('rafeqi:cv:ad'),
    dbs,
    current: await readDb('rafeqi-files', 'files', 'collision'),
    original: await readDb('rafeqi-recovery', 'legacy', ['yawmi-files', 'collision']),
    blob: await readDb('rafeqi-files', 'files', 'legacy-blob'),
    guest: await readDb('rafeqi-sync', 'meta', 'guest-snapshot'),
  }
})

ok(state.profile?.includes('مستخدم قديم'), 'الملف الشخصي رُحّل')
ok(state.tasks?.includes('مهمة قديمة'), 'المهام رُحّلت')
ok(state.auth?.includes('legacy-token'), 'جلسة الدخول رُحّلت (لا تسجيل خروج)')
ok(state.mtime?.includes('rafeqi:agenda:tasks'), 'أوقات التعديل أعيدت تسميتها داخليًا')
ok(state.sessionAd === 'إعلان قديم', 'بيانات الجلسة رُحّلت')
ok(!state.keys.some((k) => k.startsWith('yawmi')), `لا مفاتيح قديمة متبقية (${state.keys.filter((k) => k.startsWith('yawmi')).join(',')})`)
ok(state.current === 'current' && state.original === 'original', 'حفظ نسختي الملف المتعارض دون تبديل')
ok(state.blob === 'صورة-قديمة', 'ملف IndexedDB رُحّل لقاعدة rafeqi-files')
ok(state.guest?.data && 'rafeqi:core:profile' in state.guest.data, 'لقطة الضيف رُحّلت بمفاتيح جديدة')
ok(!state.dbs.includes('yawmi-files') && !state.dbs.includes('yawmi-sync'), `القواعد القديمة حُذفت (${state.dbs.join(',')})`)
ok(errors.length === 0, `لا أخطاء صفحة (${errors.join(' | ')})`)

await browser.close()
console.log(fails ? `\n${fails} فشل` : '\nكل الفحوص ناجحة')
process.exit(fails ? 1 : 0)
