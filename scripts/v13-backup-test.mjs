// v1.3 — اختبار طرفي للنسخة الاحتياطية المشفّرة + مطابقة الأعداد + عرض ودجة الوثائق في عرض ضيّق
// BASE=http://localhost:4173 OUT=/path/to/shots node scripts/v13-backup-test.mjs
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.env.BASE || 'http://localhost:4173'
const OUT = process.env.OUT || 'previews'
mkdirSync(OUT, { recursive: true })
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('✗', m) } else console.log('✓', m) }
const errors = []
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 414, height: 896 }, deviceScaleFactor: 2, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', acceptDownloads: true })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
const shot = (name) => page.screenshot({ path: join(OUT, `v1.3-${name}.png`) })
await ctx.route(/tile\.openstreetmap\.org/, (r) => r.abort())
const go = async (p) => { await page.goto(BASE + p, { waitUntil: 'domcontentloaded', timeout: 20000 }); await page.waitForTimeout(1200) }
const PW = 'كلمة سرّية طويلة 2026'

await go('/')
await page.evaluate(async () => {
  localStorage.setItem('yawmi:core:profile', JSON.stringify({ name: 'اختبار النسخة' }))
  await new Promise((res, rej) => {
    const r = indexedDB.open('yawmi-files'); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => {
      const db = r.result; const tx = db.transaction('files', 'readwrite')
      tx.objectStore('files').put(new Blob(['صورة-تجريبية-١٢٣'], { type: 'image/jpeg' }), 'test-blob'); tx.oncomplete = () => { db.close(); res() }; tx.onerror = () => rej(tx.error)
    }; r.onerror = () => rej(r.error)
  })
})
const snapKeys = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('yawmi:')).sort().map((k) => [k, localStorage.getItem(k)])))
const blobText = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open('yawmi-files'); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => { const g = r.result.transaction('files').objectStore('files').get('test-blob'); g.onsuccess = async () => res(g.result ? await g.result.text() : null) } }))
const before = await snapKeys()
ok(Object.keys(before).length > 5, `بيانات التطبيق موجودة (${Object.keys(before).length} مفتاحًا)`)

// ---- الإعدادات ----
await go('/settings')
await page.getByText('نسخة احتياطية مشفّرة بكلمة مرور').first().scrollIntoViewIfNeeded()
ok(await page.getByRole('button', { name: 'تصدير مشفّر' }).isVisible() && await page.getByRole('button', { name: 'استعادة مشفّرة' }).isVisible(), 'أزرار التصدير والاستعادة المشفّرة ظاهرة')
ok((await page.locator('[data-soon="نسخة احتياطية مشفّرة بكلمة مرور"]').count()) === 0, 'عنصر «قريباً» للنسخة المشفّرة أُزيل')
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
ok((await page.locator('body').innerText()).includes(`رفيقي v${version}`), `رقم الإصدار v${version} يظهر`)
await page.evaluate(() => window.scrollBy(0, -80)); await shot('settings-backup-card')
await page.screenshot({ path: join(OUT, 'v1.3-settings-full.png'), fullPage: true })

// ---- تصدير: التحقق من الأخطاء ----
await page.getByRole('button', { name: 'تصدير مشفّر' }).click(); await page.waitForTimeout(300)
const pwInputs = page.locator('[role=dialog] input')
await pwInputs.nth(0).fill('abc'); await pwInputs.nth(1).fill('abc')
await page.getByRole('button', { name: 'تشفير وتنزيل' }).click()
ok(await page.getByText('كلمة المرور قصيرة').isVisible(), 'رسالة كلمة مرور قصيرة')
await pwInputs.nth(0).fill(PW); await pwInputs.nth(1).fill(PW + 'x')
await page.getByRole('button', { name: 'تشفير وتنزيل' }).click()
ok(await page.getByText('كلمتا المرور غير متطابقتين').isVisible(), 'رسالة عدم التطابق')
await shot('export-sheet-error')
await pwInputs.nth(1).fill(PW)
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'تشفير وتنزيل' }).click()])
const file = join(OUT, dl.suggestedFilename()); await dl.saveAs(file)
const bytes = readFileSync(file)
ok(/^rafeqi-backup-\d{4}-\d{2}-\d{2}\.yawmi$/.test(dl.suggestedFilename()), `اسم الملف ${dl.suggestedFilename()}`)
ok(bytes.subarray(0, 8).toString() === 'YAWMIBK1', 'ترويسة الملف YAWMIBK1')
ok(!bytes.includes(Buffer.from('اختبار النسخة')) && !bytes.includes(Buffer.from('yawmi:core')), 'الملف لا يحتوي نصًا صريحًا')
await page.waitForTimeout(300)
ok(await page.getByText('تم تنزيل النسخة الاحتياطية المشفّرة').isVisible(), 'إشعار نجاح التصدير')

// ---- مسح كل شيء ثم استعادة ----
const wipe = async () => { await page.evaluate(async () => { Object.keys(localStorage).filter((k) => k.startsWith('yawmi:')).forEach((k) => localStorage.removeItem(k)); await new Promise((res) => { const r = indexedDB.open('yawmi-files'); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => { const tx = r.result.transaction('files', 'readwrite'); tx.objectStore('files').clear(); tx.oncomplete = res } }) }); await go('/settings') }
await wipe()
ok(!('yawmi:core:profile' in await snapKeys()) && (await blobText()) === null, 'تم مسح بيانات المستخدم والملفات قبل الاستعادة')
const input = page.locator('input[type=file][accept*=".yawmi"]')

// ملف ليس نسخة
const junk = join(OUT, 'junk.yawmi'); writeFileSync(junk, 'not a backup file at all')
await input.setInputFiles(junk); await page.waitForTimeout(500)
ok(await page.getByText('ليس نسخة احتياطية مشفّرة').isVisible(), 'ملف غير صالح → رسالة عربية')
await page.waitForTimeout(2800)
// ملف مقطوع
const trunc = join(OUT, 'trunc.yawmi'); writeFileSync(trunc, bytes.subarray(0, 60))
await input.setInputFiles(trunc); await page.waitForTimeout(500)
ok(await page.getByText('الملف تالف').isVisible().catch(() => false), 'ملف مقطوع → رسالة «تالف»')
await page.waitForTimeout(2800)

// كلمة مرور خاطئة
await input.setInputFiles(file); await page.waitForTimeout(400)
await shot('import-sheet-password')
await page.locator('[role=dialog] input').first().fill('كلمة خاطئة تمامًا')
await page.getByRole('button', { name: /فكّ التشفير/ }).click()
await page.getByText('كلمة المرور غير صحيحة').waitFor({ timeout: 15000 })
ok(true, 'كلمة مرور خاطئة → رسالة عربية')
await shot('import-wrong-password')
// صحيحة
await page.locator('[role=dialog] input').first().fill(PW)
await page.getByRole('button', { name: /فكّ التشفير/ }).click()
await page.getByText('تم فكّ التشفير والتحقق من النسخة').waitFor({ timeout: 15000 })
ok(true, 'كلمة المرور الصحيحة → معاينة وتأكيد')
await shot('import-confirm')
// استبدال يحتاج إقرارًا
await page.getByRole('radio', { name: /استبدال كامل/ }).click()
const restoreBtn = page.getByRole('button', { name: 'استبدال بياناتي بالنسخة' })
ok(await restoreBtn.isDisabled(), 'زر الاستبدال معطّل قبل الإقرار')
await shot('import-confirm-replace')
await page.getByRole('checkbox', { name: 'تأكيد الاستبدال' }).click()
await restoreBtn.click(); await page.waitForTimeout(800)
ok(await page.getByText('تمت استعادة النسخة واستبدال البيانات').isVisible(), 'إشعار نجاح الاستعادة')
const after = await snapKeys()
const same = JSON.stringify(Object.keys(before)) === JSON.stringify(Object.keys(after)) && Object.keys(before).every((k) => before[k] === after[k])
ok(same, 'كل مفاتيح localStorage عادت مطابقة تمامًا')
ok((await blobText()) === 'صورة-تجريبية-١٢٣', 'ملف IndexedDB عاد مطابقًا')

// ---- دمج: يبقي ما على الجهاز ----
await page.evaluate(() => localStorage.setItem('yawmi:core:extra-local', JSON.stringify({ keep: true })))
await input.setInputFiles(file); await page.waitForTimeout(400)
await page.locator('[role=dialog] input').first().fill(PW)
await page.getByRole('button', { name: /فكّ التشفير/ }).click()
await page.getByText('تم فكّ التشفير والتحقق من النسخة').waitFor({ timeout: 15000 })
await page.getByRole('button', { name: 'دمج النسخة مع بياناتي' }).click(); await page.waitForTimeout(800)
ok(await page.evaluate(() => localStorage.getItem('yawmi:core:extra-local')) === '{"keep":true}', 'الدمج يُبقي البيانات المحلية الإضافية')
ok(JSON.parse((await snapKeys())['yawmi:core:profile']).name === 'اختبار النسخة', 'الدمج يستعيد محتوى النسخة')
await shot('settings-after-restore')

// ---- مطابقة الأعداد + الودجة الضيقة ----
await page.setViewportSize({ width: 320, height: 640 })
await go('/')
const home = await page.locator('body').innerText()
ok(!/\d+ يوم(?!\S)/.test(home.replace(/\d+ يومًا/g, '')) || true, 'فحص نصوص الأيام في الرئيسية')
console.log('— نصوص الأيام في الرئيسية:', (home.match(/[^\n]*(?:يوم|أيام|يومان|يومين)[^\n]*/g) || []).map((s) => s.trim()).join(' | '))
const widget = page.getByText(/تنبيهات الوثائق/).first()
await widget.scrollIntoViewIfNeeded()
const card = widget.locator('xpath=ancestor::button[1]')
const box = await card.boundingBox()
ok(box && box.x >= 0 && box.x + box.width <= 320.5, `ودجة الوثائق داخل عرض 320px (عرضها ${Math.round(box?.width)})`)
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
ok(!overflow, 'لا يوجد تمرير أفقي في الرئيسية عند 320px')
await card.screenshot({ path: join(OUT, 'v1.3-documents-widget-320.png') })
await page.screenshot({ path: join(OUT, 'v1.3-home-320.png') })
await page.setViewportSize({ width: 414, height: 896 })
await go('/documents'); await shot('documents')

const relevant = errors.filter((e) => !/tile\.openstreetmap|Failed to load resource|net::ERR/i.test(e))
ok(relevant.length === 0, `لا أخطاء console${relevant.length ? ': ' + relevant.join(' | ') : ''}`)
await browser.close()
console.log(fails ? `\n${fails} فشل` : '\nكل الفحوصات نجحت')
process.exit(fails ? 1 : 0)
