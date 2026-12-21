// لقطات QA بمقاس iPhone XS Max (414x896 @3x) + لقطة سطح مكتب. شغّل `npm run build && npx vite preview --port 4173` أولًا.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const BASE = process.env.BASE || 'http://localhost:4173'
const OUT = 'previews'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
const errors = []
async function ctx(opts) {
  const c = await browser.newContext({ locale: 'ar-SA', timezoneId: 'Asia/Riyadh', geolocation: { latitude: 24.7136, longitude: 46.6753 }, permissions: ['geolocation', 'microphone', 'notifications'], ...opts })
  return c
}
function watch(page, label) {
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${label}] ${m.type()}: ${m.text()}`) })
  page.on('pageerror', (e) => errors.push(`[${label}] pageerror: ${e.message}`))
}
const mobile = await ctx({ viewport: { width: 414, height: 896 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })
const page = await mobile.newPage()
watch(page, 'mobile')
const shots = [
  ['/', 'home'], ['/places', 'places-map'], ['/agenda', 'agenda'], ['/kitchen', 'kitchen'],
  ['/appointments', 'appointments'], ['/travel', 'travel'], ['/nearby', 'nearby'], ['/wishlist', 'wishlist'], ['/settings', 'settings'],
  ['/documents', 'documents'], ['/cv', 'cv-hub'], ['/cv/wizard?step=3', 'cv-wizard'], ['/cv/applications', 'cv-applications'], ['/cv/preview?lang=en', 'cv-preview-en'],
]
for (const [path, name] of shots) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${OUT}/iphone-xsmax-${name}.png` })
  console.log('shot', name)
}
// تفاصيل رحلة
await page.goto(BASE + '/travel', { waitUntil: 'networkidle' })
await page.locator('main button').first().click()
await page.waitForTimeout(600)
await page.screenshot({ path: `${OUT}/iphone-xsmax-trip.png` })
// زر + واختر لي مكان
await page.goto(BASE + '/', { waitUntil: 'networkidle' })
await page.getByLabel('إضافة سريعة').click()
await page.waitForTimeout(400)
await page.screenshot({ path: `${OUT}/iphone-xsmax-quickadd.png` })
await page.goto(BASE + '/places', { waitUntil: 'networkidle' })
await page.getByLabel('اختر لي مكان').click()
await page.getByRole('button', { name: 'اختر لي!' }).click()
await page.waitForTimeout(1200)
await page.screenshot({ path: `${OUT}/iphone-xsmax-pick-for-me.png` })
console.log('shot pick')
// تفصيل السيرة لإعلان
await page.goto(BASE + '/cv/tailor', { waitUntil: 'networkidle' })
await page.locator('textarea').fill('نبحث عن مدير منتج لقيادة تطبيقات الجوال. المتطلبات: خبرة في Agile و Scrum، تحليل البيانات، SQL، تجربة المستخدم، Jira، إدارة أصحاب المصلحة، اللغة الإنجليزية.')
await page.waitForTimeout(500)
await page.screenshot({ path: `${OUT}/iphone-xsmax-cv-tailor.png` })
await page.getByRole('button', { name: 'معاينة فقط' }).click()
await page.waitForTimeout(800)
await page.screenshot({ path: `${OUT}/iphone-xsmax-cv-tailored-preview.png` })
console.log('shot tailor')
// PDF (نفس مخرجات window.print)
for (const lang of ['ar', 'en']) {
  await page.goto(`${BASE}/cv/preview?lang=${lang}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await page.pdf({ path: `${OUT}/cv-sample-${lang}.pdf`, format: 'A4', printBackground: true, preferCSSPageSize: true })
}
console.log('pdf ok')
// نموذج مكان من رابط Google Maps
await page.goto(BASE + '/places?new=1', { waitUntil: 'networkidle' })
await page.locator('input[inputmode=url]').fill('https://www.google.com/maps/place/Al+Masmak+Palace/@24.6312,46.7133,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d24.6311!4d46.7134')
await page.waitForTimeout(700)
await page.screenshot({ path: `${OUT}/iphone-xsmax-place-from-link.png` })
const nameVal = await page.locator('input[required]').inputValue()
await page.getByRole('button', { name: 'حفظ المكان' }).click()
await page.waitForTimeout(400)
const saved = await page.getByText('Al Masmak Palace').count()
console.log('place-from-link name:', nameVal, 'saved:', saved > 0)
// تسجيل صوتي (ميكروفون وهمي)
await page.goto(BASE + '/agenda', { waitUntil: 'networkidle' })
const before = await page.locator('main .space-y-2 > div').count()
await page.getByLabel('ابدأ التسجيل').click()
await page.waitForTimeout(2200)
await page.getByLabel('إيقاف التسجيل').click()
await page.waitForTimeout(1200)
const after = await page.locator('main .space-y-2 > div').count()
console.log('voice note saved:', after === before + 1, before, after)
// إدخال تاريخ هجري في وثائقي
await page.goto(BASE + '/documents?new=1', { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
await page.screenshot({ path: `${OUT}/iphone-xsmax-documents-add-hijri.png` })
await page.getByLabel('إغلاق').click()
await page.locator('main button:has-text("جدّدت")').first().click()
await page.waitForTimeout(300)
await page.screenshot({ path: `${OUT}/iphone-xsmax-documents-renew.png` })
console.log('shot docs forms')
const desk = await ctx({ viewport: { width: 1440, height: 900 } })
const dp = await desk.newPage()
watch(dp, 'desktop')
await dp.goto(BASE + '/', { waitUntil: 'networkidle' })
await dp.waitForTimeout(1200)
await dp.screenshot({ path: `${OUT}/desktop-home.png` })
console.log('shot desktop')
await browser.close()
console.log(errors.length ? `CONSOLE ISSUES:\n${errors.join('\n')}` : 'NO CONSOLE ERRORS/WARNINGS')
