// فحوصات Playwright للأقسام الجديدة في v1.2 (سكينة، حقوقي، مركباتي) + لقطات iPhone XS Max وسطح المكتب.
// شغّل: npm run build && npx vite preview --port 4173  ثم  node scripts/v12-modules-test.mjs
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { ADHKAR } from '../src/modules/sakina/adhkar.js'
const BASE = process.env.BASE || 'http://localhost:4173'
const OUT = process.env.OUT || 'previews'
const SHOTS = process.env.SHOTS !== '0'
mkdirSync(OUT, { recursive: true })
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('✗', m) } else console.log('✓', m) }
const errors = []
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
const base = { locale: 'ar-SA', timezoneId: 'Asia/Riyadh', geolocation: { latitude: 24.7136, longitude: 46.6753 }, permissions: ['geolocation'], serviceWorkers: 'block' }
const mobile = await browser.newContext({ ...base, viewport: { width: 414, height: 896 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })
const page = await mobile.newPage()
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`) })
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${OUT}/v1.2-${name}.png` }) }
const go = async (p) => { await page.goto(BASE + p, { waitUntil: 'networkidle' }); await page.waitForTimeout(700) }

// الرئيسية
await go('/')
for (const t of ['سكينة', 'حقوقي', 'مركباتي']) ok(await page.getByRole('link', { name: t }).first().isVisible(), `home tile: ${t}`)
ok(await page.getByText(/بعد \d/).first().isVisible(), 'home widget: next prayer countdown')
ok((await page.locator('html').getAttribute('dir')) === 'rtl', 'document is RTL')
await shot('home')

// سكينة
await go('/sakina')
ok(await page.getByTestId('next-prayer').isVisible(), 'sakina: prayer times card')
const times = await page.getByTestId('next-prayer').innerText()
ok(/الفجر/.test(times) && /العشاء/.test(times), 'sakina: 6 prayer times shown')
ok(await page.getByText('هـ').first().isVisible(), 'sakina: hijri date')
await shot('sakina-today')
await go('/sakina?tab=adhkar&cat=sabah')
const txt = await page.getByTestId('dhikr-text').innerText()
ok(txt.trim() === ADHKAR[0].text && txt.replace(/[\u064B-\u0652]/g, '').includes('الحي القيوم'), `adhkar: first morning dhikr = Ayat al-Kursi (verbatim)${txt.trim() === ADHKAR[0].text ? '' : ' got: ' + txt.slice(0, 80)}`)
await page.getByRole('button', { name: 'التالي' }).click()
await page.getByLabel('عدّ').click(); await page.getByLabel('عدّ').click()
ok((await page.getByTestId('dhikr-count').innerText()) === '2', 'adhkar: counter increments')
ok(await page.getByText('من 3').isVisible(), 'adhkar: al-Mu‘awwidhat count = 3')
await shot('sakina-adhkar')
await go('/sakina?tab=fasting')
ok(await page.getByText(/صيام يوم (الاثنين|الخميس)/).first().isVisible(), 'fasting: Mon/Thu marked')
await page.getByRole('tab', { name: '٣٠ يومًا' }).click(); await page.waitForTimeout(300)
ok(await page.getByText('الأيام البيض').first().isVisible(), 'fasting: white days in next 30 days')
await shot('sakina-fasting')
await go('/sakina?tab=wird')
ok(await page.getByText(/ورد اليوم/).first().isVisible(), 'wird: khatma plan per day')
await shot('sakina-wird')
await go('/sakina?tab=more')
await page.getByRole('button', { name: 'اتجاه القبلة' }).click(); await page.waitForTimeout(300)
const q = await page.getByTestId('qibla-deg').innerText()
ok(/24[34]°/.test(q), `qibla Riyadh ≈ 244° (${q})`)
await page.getByLabel('إغلاق').click()
await page.getByRole('button', { name: 'صلة الرحم' }).click(); await page.waitForTimeout(300)
await shot('sakina-rahim')
await page.getByLabel('إغلاق').click()
await page.getByRole('button', { name: 'الزكاة' }).click(); await page.waitForTimeout(300)
await page.getByLabel('النقد والأرصدة').fill('100000'); await page.getByLabel(/سعر غرام الذهب/).fill('400')
ok((await page.getByTestId('zakat-result').innerText()).includes('2,500'), 'zakat: 2.5% of 100,000 above nisab')
await page.getByLabel('إغلاق').click()

// حقوقي
await go('/dues')
ok(await page.getByTestId('dues-total').isVisible(), 'dues: total card')
await shot('dues-summary')
await go('/dues?tab=ledger')
ok(await page.getByText('أحمد (تجريبي)').first().isVisible(), 'dues: ledger with demo people')
await page.getByRole('button', { name: /متأخر/ }).first().click(); await page.waitForTimeout(200)
await shot('dues-ledger')
await go('/dues?new=1')
await page.locator('select').first().selectOption(''); await page.getByPlaceholder('الاسم').fill('سامي'); await page.getByLabel('المبلغ').fill('900')
await page.getByText('تقسيط').click(); await page.getByLabel('عدد الأقساط').fill('3')
await shot('dues-new')
await page.getByRole('button', { name: 'حفظ' }).click(); await page.waitForTimeout(300)
await go('/dues?tab=ledger')
await page.getByRole('button', { name: /سامي/ }).last().click(); await page.waitForTimeout(300)
ok(await page.getByText('القسط 3').isVisible(), 'dues: installment schedule (3)')
await page.getByLabel('إغلاق').click()
await go('/dues?tab=will')
await page.getByRole('button', { name: 'زيادة الزوجة / الزوجات' }).click()
await page.getByRole('button', { name: 'زيادة الأبناء' }).click()
await page.getByRole('button', { name: 'زيادة البنات' }).click()
const fr = await page.getByTestId('faraid-result').innerText()
ok(fr.includes('1/8') && fr.includes('7/12') && fr.includes('7/24'), 'faraid: wife 1/8, son 7/12, daughter 7/24')
await shot('dues-will-heirs')
await page.getByLabel('الرمز', { exact: true }).fill('1234'); await page.getByLabel('تأكيد الرمز').fill('1234')
await page.getByRole('button', { name: 'فعّل القفل' }).click(); await page.waitForTimeout(400)
await page.getByRole('button', { name: 'اقفل الآن' }).click(); await page.waitForTimeout(200)
ok(await page.getByTestId('will-locked').isVisible(), 'will: locked after relock')
await shot('dues-will-locked')
await page.getByLabel('رمز الوصية').fill('9999'); await page.getByRole('button', { name: 'افتح' }).click(); await page.waitForTimeout(600)
ok(await page.getByText('الرمز غير صحيح').isVisible(), 'will: wrong PIN rejected')
await page.getByLabel('رمز الوصية').fill('1234'); await page.getByRole('button', { name: 'افتح' }).click(); await page.waitForTimeout(800)
ok(await page.getByText('إقراري').isVisible(), 'will: correct PIN unlocks')
await shot('dues-will')

// مركباتي
await go('/vehicles')
ok(await page.getByText('لاندكروزر (تجريبي)').isVisible() && await page.getByText('السكوتر (تجريبي)').isVisible() && await page.getByText('دبابي (تجريبي)').isVisible(), 'vehicles: car + moto + scooter listed')
await shot('vehicles-list')
await page.getByText('لاندكروزر (تجريبي)').click(); await page.waitForTimeout(600)
ok((await page.getByTestId('odometer').innerText()).includes('55,783'), 'car: odometer')
ok((await page.getByTestId('gauge-value').innerText()).includes('كم'), 'car: km-left-to-oil gauge')
await shot('vehicles-car')
await page.getByRole('tab', { name: 'الصيانة' }).click(); await page.waitForTimeout(300)
ok(await page.getByTestId('task-coolant').isVisible() && await page.getByTestId('task-ac').isVisible(), 'car: coolant + AC tasks')
await shot('vehicles-car-service')
await page.getByRole('tab', { name: 'الوقود' }).click(); await page.waitForTimeout(300)
ok(/لتر\/100كم/.test(await page.getByTestId('fuel-stats').innerText()), 'car: L/100km computed')
await shot('vehicles-car-fuel')
await page.getByRole('tab', { name: 'التجديدات' }).click(); await page.waitForTimeout(300)
ok(await page.getByText('الفحص الدوري').first().isVisible(), 'car: periodic inspection paper')
await shot('vehicles-car-papers')
await go('/vehicles?type=moto'); await page.getByText('دبابي (تجريبي)').click(); await page.waitForTimeout(400)
await page.getByRole('tab', { name: 'الصيانة' }).click(); await page.waitForTimeout(300)
ok(await page.getByTestId('task-chain_lube').isVisible() && await page.getByTestId('task-valves').isVisible(), 'moto: chain lube + valve check')
await shot('vehicles-moto-service')
await go('/vehicles?type=scooter'); await page.getByText('السكوتر (تجريبي)').click(); await page.waitForTimeout(400)
ok(!(await page.getByRole('tab', { name: 'الوقود' }).count()) && await page.getByRole('tab', { name: 'الشحن' }).isVisible(), 'scooter: charging tab, no fuel')
await shot('vehicles-scooter')
await page.getByRole('tab', { name: 'الصيانة' }).click(); await page.waitForTimeout(300)
ok(await page.getByTestId('task-firmware').isVisible() && !(await page.getByTestId('task-oil').count()), 'scooter: firmware task, no oil')
await page.getByRole('tab', { name: 'الشحن' }).click(); await page.waitForTimeout(300)
ok(/دورات الشحن/.test(await page.getByTestId('charge-stats').innerText()), 'scooter: charge cycles + range')
await shot('vehicles-scooter-charge')

// الأقسام القديمة ما زالت تعمل
for (const p of ['/places', '/agenda', '/kitchen', '/documents', '/cv', '/travel', '/appointments', '/settings', '/account']) { await go(p); ok(!(await page.getByText('الصفحة غير موجودة').count()) && page.url().includes(p), `existing page ${p}`) }

// سطح المكتب
if (SHOTS) {
  const desk = await browser.newContext({ ...base, viewport: { width: 1280, height: 860 } })
  const dp = await desk.newPage()
  dp.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`desktop ${m.type()}: ${m.text()}`) })
  dp.on('pageerror', (e) => errors.push(`desktop pageerror: ${e.message}`))
  for (const [p, n] of [['/', 'home'], ['/sakina', 'sakina'], ['/sakina?tab=adhkar&cat=masa', 'sakina-adhkar'], ['/dues', 'dues'], ['/dues?tab=will', 'dues-will'], ['/vehicles', 'vehicles']]) {
    await dp.goto(BASE + p, { waitUntil: 'networkidle' }); await dp.waitForTimeout(700); await dp.screenshot({ path: `${OUT}/v1.2-desktop-${n}.png` })
  }
  await dp.goto(BASE + '/vehicles', { waitUntil: 'networkidle' }); await dp.getByText('لاندكروزر (تجريبي)').click(); await dp.waitForTimeout(700); await dp.screenshot({ path: `${OUT}/v1.2-desktop-vehicles-car.png` })
}
const real = errors.filter((e) => !/Download the React DevTools|Service Worker registration blocked by Playwright/.test(e))
ok(!real.length, `no console errors/warnings${real.length ? ': ' + real.join(' | ') : ''}`)
await browser.close()
console.log(fails ? `${fails} FAILED` : 'ALL PASSED')
process.exit(fails ? 1 : 0)
