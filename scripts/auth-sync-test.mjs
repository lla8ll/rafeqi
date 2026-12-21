// اختبار الحسابات والمزامنة (Playwright + supabase-js).
// يحتاج: npm run build && npx vite preview --port 4173  ومستخدمين اختبار مؤكَّدين.
// المتغيرات: TEST_EMAIL_A, TEST_EMAIL_B, TEST_PASSWORD (+ VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)
import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE || 'http://localhost:4173'
const OUT = process.env.OUT || 'previews'
const { TEST_EMAIL_A: A, TEST_EMAIL_B: B, TEST_PASSWORD: PW, VITE_SUPABASE_URL: URL_, VITE_SUPABASE_ANON_KEY: KEY } = process.env
mkdirSync(OUT, { recursive: true })
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✓', m) }
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] })
const errors = []
const watch = (page, label) => {
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${label}] ${m.type()}: ${m.text()}`) })
  page.on('pageerror', (e) => errors.push(`[${label}] pageerror: ${e.message}`))
}
const base = { locale: 'ar-SA', timezoneId: 'Asia/Riyadh', geolocation: { latitude: 24.7136, longitude: 46.6753 }, permissions: ['geolocation'], serviceWorkers: 'block' }
const mobileOpts = { ...base, viewport: { width: 414, height: 896 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }
const desktopOpts = { ...base, viewport: { width: 1280, height: 860 } }

async function signIn(page, email) {
  await page.goto(BASE + '/account', { waitUntil: 'networkidle' })
  await page.getByLabel('الإيميل').fill(email)
  await page.getByLabel('كلمة المرور').fill(PW)
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click()
  await page.getByRole('dialog', { name: /أهلًا بك/ }).waitFor()
}
const waitSynced = (page) => page.getByText(/متزامن ·/).first().waitFor({ timeout: 20000 })

// ---- 1) ضيف: التطبيق يشتغل كما هو ----
const guest = await browser.newContext(mobileOpts)
const gp = await guest.newPage(); watch(gp, 'guest')
await gp.goto(BASE + '/', { waitUntil: 'networkidle' })
ok(await gp.getByText('أقسامي').isVisible(), 'guest home renders')
ok(await gp.getByRole('link', { name: 'دخول' }).isVisible(), 'guest sees sign-in button')
await gp.goto(BASE + '/account', { waitUntil: 'networkidle' })
await gp.waitForTimeout(500)
await gp.screenshot({ path: `${OUT}/iphone-xsmax-signin.png` })
await gp.getByRole('tab', { name: 'حساب جديد' }).click(); await gp.waitForTimeout(200)
await gp.screenshot({ path: `${OUT}/iphone-xsmax-signup.png` })
await gp.getByLabel('الإيميل').fill(A); await gp.getByLabel('كلمة المرور').fill('wrong-password-1')
await gp.getByRole('tab', { name: 'دخول' }).click()
await gp.getByLabel('الإيميل').fill(A); await gp.getByLabel('كلمة المرور').fill('wrong-password-1')
await gp.getByRole('button', { name: 'تسجيل الدخول' }).click()
ok(await gp.getByRole('alert').filter({ hasText: 'غير صحيحة' }).isVisible({ timeout: 8000 }).catch(() => false) || await gp.getByText('الإيميل أو كلمة المرور غير صحيحة').waitFor({ timeout: 8000 }).then(() => true), 'wrong password shows Arabic error')
const dctx = await browser.newContext(desktopOpts)
const dp = await dctx.newPage(); watch(dp, 'desktop-guest')
await dp.goto(BASE + '/account', { waitUntil: 'networkidle' }); await dp.waitForTimeout(500)
await dp.screenshot({ path: `${OUT}/desktop-signin.png` })
await dctx.close()

// ---- 2) جهاز ١: المستخدم A يرفع بياناته المحلية ----
const dev1 = await browser.newContext(mobileOpts)
const p1 = await dev1.newPage(); watch(p1, 'A-dev1')
await p1.goto(BASE + '/', { waitUntil: 'networkidle' })
await signIn(p1, A)
await p1.getByRole('checkbox', { name: 'بدون البيانات التجريبية' }).click() // نرفع التجريبية عشان اللقطات
await p1.getByRole('button', { name: /ارفع بياناتي لحسابي|ادمج بيانات الجهاز/ }).click()
await p1.getByRole('dialog').waitFor({ state: 'detached', timeout: 20000 })
// إضافة سجل: الاسم في الإعدادات
await p1.goto(BASE + '/settings', { waitUntil: 'networkidle' })
const stamp = 'هيل-' + Date.now().toString(36)
await p1.getByLabel('اسمك (للترحيب)').fill(stamp)
await p1.waitForTimeout(400)
await waitSynced(p1); await p1.waitForTimeout(2500); await waitSynced(p1)

// تحقق من الصف في قاعدة البيانات
const sa = createClient(URL_, KEY, { auth: { persistSession: false } })
const sb = createClient(URL_, KEY, { auth: { persistSession: false } })
ok(!(await sa.auth.signInWithPassword({ email: A, password: PW })).error, 'A api sign-in')
ok(!(await sb.auth.signInWithPassword({ email: B, password: PW })).error, 'B api sign-in')
const uidA = (await sa.auth.getUser()).data.user.id
let rowA
for (let i = 0; i < 10; i++) {
  const { data } = await sa.from('records').select('id,user_id,module,key,payload').eq('module', 'core').eq('key', 'profile').maybeSingle()
  if (data?.payload?.name === stamp) { rowA = data; break }
  await new Promise((r) => setTimeout(r, 1500))
}
ok(rowA && rowA.user_id === uidA, `row core/profile in DB for A with name ${stamp}`)
const { count: countA } = await sa.from('records').select('id', { count: 'exact', head: true })
ok(countA > 5, `A has ${countA} records (local data uploaded)`)
// عزل: B ما يشوف ولا يعدّل صفوف A
const { data: bSees } = await sb.from('records').select('id').eq('id', rowA.id)
ok(bSees.length === 0, 'B cannot read A row')
const { data: bAll } = await sb.from('records').select('id,user_id')
ok(bAll.every((r) => r.user_id !== uidA), 'B list contains none of A rows')
const { data: upd } = await sb.from('records').update({ payload: { hacked: true } }).eq('id', rowA.id).select()
ok(!upd || upd.length === 0, 'B cannot update A row')
const ins = await sb.from('records').insert({ user_id: uidA, module: 'x', key: 'y', payload: {} })
ok(ins.error, 'B cannot insert rows as A (RLS)')
const anon = createClient(URL_, KEY, { auth: { persistSession: false } })
const { data: anonSees } = await anon.from('records').select('id')
ok(!anonSees || anonSees.length === 0, 'anonymous sees nothing')
const files = await sb.storage.from('files').list(uidA)
ok(!files.data || files.data.length === 0, 'B cannot list A files')

// مزامنة الملفات (صورة في IndexedDB → Storage)
await p1.evaluate(() => new Promise((res, rej) => {
  const r = indexedDB.open('rafeqi-files')
  r.onsuccess = () => { const tx = r.result.transaction('files', 'readwrite'); tx.objectStore('files').put(new Blob(['rafeqi-test-file'], { type: 'text/plain' }), 'test-blob-1'); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error) }
  r.onerror = () => rej(r.error)
}))
// الاسم النهائي للّقطات
await p1.getByLabel('اسمك (للترحيب)').fill('هيل')
await p1.waitForTimeout(3000); await waitSynced(p1)
let fileOk = false
for (let i = 0; i < 10 && !fileOk; i++) { const { data } = await sa.storage.from('files').list(uidA); fileOk = data?.some((f) => f.name === 'test-blob-1'); if (!fileOk) await new Promise((r) => setTimeout(r, 1500)) }
ok(fileOk, 'IndexedDB file uploaded to A private folder')
const filesB = await sb.storage.from('files').list(uidA)
ok(!filesB.data || filesB.data.length === 0, 'B still cannot list A files')
const dl = await sb.storage.from('files').download(`${uidA}/test-blob-1`)
ok(dl.error, 'B cannot download A file')
// لقطات الحساب والرئيسية
await p1.goto(BASE + '/account', { waitUntil: 'networkidle' }); await waitSynced(p1); await p1.waitForTimeout(500)
await p1.screenshot({ path: `${OUT}/iphone-xsmax-account.png` })
await p1.goto(BASE + '/', { waitUntil: 'networkidle' }); await p1.waitForTimeout(1200)
ok(await p1.getByText('يا هيل').isVisible(), 'home greets name')
await p1.screenshot({ path: `${OUT}/iphone-xsmax-home-signed-in.png` })
await p1.goto(BASE + '/settings', { waitUntil: 'networkidle' }); await p1.waitForTimeout(600)
await p1.screenshot({ path: `${OUT}/iphone-xsmax-settings-signed-in.png` })

// ---- 3) جهاز ٢ (سطح مكتب): A يدخل ويستخدم بيانات الحساب ----
const dev2 = await browser.newContext(desktopOpts)
const p2 = await dev2.newPage(); watch(p2, 'A-dev2')
await p2.goto(BASE + '/', { waitUntil: 'networkidle' })
await signIn(p2, A)
await p2.getByRole('button', { name: 'استخدم بيانات حسابي فقط' }).click()
await p2.getByRole('dialog').waitFor({ state: 'detached', timeout: 20000 })
await p2.goto(BASE + '/', { waitUntil: 'networkidle' }); await p2.waitForTimeout(1500)
ok(await p2.getByText('يا هيل').isVisible(), 'device 2 pulled A data')
const gotFile = await p2.evaluate(() => new Promise((res) => { const r = indexedDB.open('rafeqi-files'); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').get('test-blob-1'); q.onsuccess = () => res(q.result ? q.result.size : 0); q.onerror = () => res(0) }; r.onerror = () => res(0) }))
ok(gotFile > 0, 'device 2 downloaded A file into IndexedDB')
await p2.screenshot({ path: `${OUT}/desktop-home-signed-in.png` })
await p2.goto(BASE + '/account', { waitUntil: 'networkidle' }); await waitSynced(p2); await p2.waitForTimeout(400)
await p2.screenshot({ path: `${OUT}/desktop-account.png` })
// تعديل من جهاز ٢ يوصل جهاز ١
await p2.goto(BASE + '/settings', { waitUntil: 'networkidle' })
const stamp2 = 'هيل ' + Date.now().toString(36)
await p2.getByLabel('اسمك (للترحيب)').fill(stamp2)
await p2.waitForTimeout(3000); await waitSynced(p2)
await p1.goto(BASE + '/account', { waitUntil: 'networkidle' })
await p1.getByRole('button', { name: 'زامن الحين' }).click(); await p1.waitForTimeout(2500)
await p1.goto(BASE + '/', { waitUntil: 'networkidle' }); await p1.waitForTimeout(800)
ok(await p1.getByText(`يا ${stamp2}`).isVisible(), 'edit on device 2 reached device 1')
// خروج مع مسح → يرجع وضع الضيف
await p2.goto(BASE + '/account', { waitUntil: 'networkidle' })
await p2.getByRole('button', { name: 'تسجيل الخروج' }).click()
await p2.getByRole('button', { name: 'خروج وامسح بيانات الحساب من الجهاز' }).click()
await p2.waitForURL(BASE + '/'); await p2.waitForTimeout(800)
ok(await p2.getByRole('link', { name: 'دخول' }).isVisible(), 'signed out back to guest')
ok(!(await p2.getByText(stamp2).isVisible()), 'account data removed from device after sign-out')

// ---- 4) المستخدم B في متصفح: ما يشوف بيانات A ----
const dev3 = await browser.newContext(mobileOpts)
const p3 = await dev3.newPage(); watch(p3, 'B')
await p3.goto(BASE + '/', { waitUntil: 'networkidle' })
await signIn(p3, B)
await p3.getByRole('button', { name: /ابدأ بحساب فاضي|استخدم بيانات حسابي فقط/ }).click()
await p3.getByRole('dialog').waitFor({ state: 'detached', timeout: 20000 })
await p3.goto(BASE + '/', { waitUntil: 'networkidle' }); await p3.waitForTimeout(1200)
ok(!(await p3.getByText('يا هيل').first().isVisible()), 'B UI shows none of A data')

await browser.close()
// متوقّع: تحذير حجب Service Worker (حجبناه للاختبار) و 400 من تجربة كلمة المرور الخاطئة
const real = errors.filter((e) => !/Download the React DevTools|Service Worker registration blocked by Playwright/.test(e) && !(e.startsWith('[guest] error: Failed to load resource') && e.includes('400')))
console.log(real.length ? `CONSOLE ISSUES:\n${real.join('\n')}` : 'NO CONSOLE ERRORS/WARNINGS')
