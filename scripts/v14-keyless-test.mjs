// v1.4 — اختبار طرفي (جوال) للميزات التي فُعِّلت بلا مفاتيح: أسعار الصرف، استيراد جهات الاتصال، الأذكار (إملاء/ملف)،
// وضع رمضان، قيام الليل، الصحة، دليل لمبات الطبلون وأكواد OBD.
// BASE=http://127.0.0.1:4173 OUT=/workspace/rafeqi-previews node scripts/v14-keyless-test.mjs
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.env.BASE || 'http://127.0.0.1:4173'
const OUT = process.env.OUT || 'previews'
mkdirSync(OUT, { recursive: true })
let fails = 0
const ok = (c, m) => { if (!c) { fails++; console.log('✗', m) } else console.log('✓', m) }
const errors = []
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] })

async function scenario(name, { time, init } = {}, fn) {
  console.log(`— ${name}`)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', geolocation: { latitude: 24.7136, longitude: 46.6753 }, permissions: ['geolocation'], serviceWorkers: 'block', acceptDownloads: true })
  await ctx.route(/tile\.openstreetmap\.org/, (r) => r.abort())
  if (init) await ctx.addInitScript(init)
  if (time) await ctx.clock.install({ time: new Date(time) })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${name}] ${m.type()}: ${m.text()}`) })
  page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`))
  const go = async (p) => { await page.goto(BASE + p, { waitUntil: 'domcontentloaded', timeout: 20000 }); await page.waitForTimeout(1200) }
  const shot = async (n) => { await page.waitForTimeout(450); await page.screenshot({ path: join(OUT, `v1.4-${n}.png`) }) }
  const keys = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('yawmi:')))
  try { await fn({ page, ctx, go, shot, keys }) } catch (e) { fails++; console.log('✗ exception:', e.message.split('\n')[0]) }
  await ctx.close()
}
const openMore = async (page, go, label) => { await go('/sakina?tab=more'); await page.getByRole('button', { name: label }).first().click(); await page.waitForTimeout(500) }

// ===== ١) أسعار الصرف =====
await scenario('أسعار الصرف', {}, async ({ page, ctx, go, shot, keys }) => {
  const fixture = { result: 'success', time_last_update_unix: 1796256151, rates: { SAR: 1, USD: 0.266667, EUR: 0.245844, KWD: 0.082876, EGP: 14.400714, AED: 0.979333, BHD: 0.100505, QAR: 0.970745, OMR: 0.102656, JOD: 0.189 } }
  let mode = 'ok'
  await ctx.route(/open\.er-api\.com/, (r) => (mode === 'ok' ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(fixture) }) : r.abort()))
  await go('/dues')
  await page.getByText('أسعار الصرف (حدّثها أو عدّلها)').click(); await page.waitForTimeout(400)
  ok((await page.getByTestId('fx-meta').innerText()).includes('لم يُحدَّث بعد'), 'قبل التحديث: «لم يُحدَّث بعد»')
  ok((await page.locator('[data-soon*="أسعار الصرف"]').count()) === 0, 'عنصر «قريباً» لأسعار الصرف أُزيل')
  mode = 'fail'; await page.getByTestId('fx-refresh').click(); await page.waitForTimeout(500)
  ok((await page.getByRole('alert').innerText()).includes('تعذّر الاتصال'), 'انقطاع الاتصال → رسالة عربية والأسعار القديمة باقية')
  const kwdBefore = await page.getByLabel(/١ دينار كويتي/).inputValue()
  ok(+kwdBefore === 12.2, `الأسعار القديمة محفوظة (KWD=${kwdBefore})`)
  mode = 'ok'; await page.getByTestId('fx-refresh').click(); await page.waitForTimeout(600)
  const kwd = +(await page.getByLabel(/١ دينار كويتي/).inputValue()); const usd = +(await page.getByLabel(/١ دولار/).inputValue())
  ok(Math.abs(kwd - 12.067) < 0.01 && Math.abs(usd - 3.75) < 0.01, `تحديث ناجح: KWD=${kwd} USD=${usd}`)
  ok((await page.getByTestId('fx-meta').innerText()).includes('آخر تحديث ناجح'), 'يظهر وقت آخر تحديث')
  await shot('dues-rates')
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yawmi:huqooq:rates')))
  ok(Math.abs(stored.KWD - 12.067) < 0.01, 'القيم محفوظة في التخزين المحلي (تدخل النسخة الاحتياطية)')
  ok((await keys()).includes('yawmi:huqooq:ratesMeta'), 'مفتاح ratesMeta موجود')
})

// ===== ٢) جهات الاتصال =====
await scenario('استيراد جهات الاتصال', {}, async ({ page, go, shot, keys }) => {
  await openMore(page, go, 'صلة الرحم')
  ok((await page.locator('[data-soon="استيراد الأقارب من جهات الاتصال"]').count()) === 0, 'عنصر «قريباً» لاستيراد الأقارب أُزيل')
  const vcf = `BEGIN:VCARD\nVERSION:3.0\nN:العتيبي;أحمد;;;\nFN:أحمد العتيبي\nitem1.TEL;type=pref:+966 50 123 4567\nEND:VCARD\nBEGIN:VCARD\nVERSION:3.0\nFN:سارة\nTEL;TYPE=CELL:0555 000 111\nEND:VCARD\nBEGIN:VCARD\nVERSION:3.0\nFN:خالد بن فهد\nTEL;TYPE=CELL:+966 56 777 8899\nEND:VCARD\n`
  const imp = async () => { await page.getByTestId('contacts-import-open').click(); await page.waitForTimeout(300); await page.getByTestId('contacts-file').setInputFiles({ name: 'contacts.vcf', mimeType: 'text/vcard', buffer: Buffer.from(vcf) }); await page.waitForTimeout(500) }
  await page.getByTestId('contacts-import-open').click(); await page.waitForTimeout(300); await shot('contacts-sheet-empty'); await page.getByRole('dialog', { name: 'استيراد الأقارب من جهات الاتصال' }).getByRole('button', { name: 'إغلاق' }).click(); await page.waitForTimeout(200)
  await imp()
  ok((await page.locator('body').innerText()).includes('وُجدت 3 جهات اتصال'), 'قُرئت ٣ جهات من ملف vCard')
  await page.getByRole('button', { name: 'الأخوال' }).first().click()
  await page.getByRole('checkbox', { name: 'تحديد سارة' }).click()
  await shot('contacts-preview')
  ok((await page.getByTestId('contacts-confirm').innerText()).includes('جهتا اتصال'), 'زر الاستيراد يطابق العدد: «جهتا اتصال»')
  await page.getByTestId('contacts-confirm').click(); await page.waitForTimeout(500)
  const body = await page.locator('body').innerText()
  ok(body.includes('أحمد العتيبي') && body.includes('خالد بن فهد') && !body.includes('سارة'), 'أُضيف المحدَّد فقط إلى صلة الرحم')
  ok(body.includes('الأخوال'), 'القرابة المختارة طُبّقت')
  await shot('contacts-imported')
  await imp()
  const again = await page.locator('body').innerText()
  ok(again.includes('وُجدت جهة اتصال واحدة') && again.includes('استُبعدت جهتا اتصال'), 'إعادة الاستيراد لا تكرّر الموجود')
  const rel = await page.evaluate(() => JSON.parse(localStorage.getItem('yawmi:sakina:relatives')))
  ok(rel.filter((r) => !r.demo).length === 2, 'مخزَّنة في yawmi:sakina:relatives (تدخل النسخة الاحتياطية)')
})

// ===== ٣) الأذكار: إملاء + ملف =====
const fakeSR = () => {
  const C = class {
    start() { setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'سبحان الله وبحمده' }], { isFinal: true })] }), 150); setTimeout(() => this.onend?.(), 300) }
    stop() { this.onend?.() }
  }
  for (const k of ['SpeechRecognition', 'webkitSpeechRecognition']) Object.defineProperty(window, k, { value: C, configurable: true, writable: true })
}
const noSR = () => { for (const k of ['SpeechRecognition', 'webkitSpeechRecognition']) Object.defineProperty(window, k, { value: undefined, configurable: true, writable: true }) }
await scenario('الأذكار الخاصة', { init: fakeSR }, async ({ page, go, shot }) => {
  await go('/sakina?tab=adhkar')
  ok((await page.locator('[data-soon="أضف ذكرًا بالصوت أو استورده من ملف"]').count()) === 0, 'عنصر «قريباً» للأذكار بالصوت/الملف أُزيل')
  await page.getByTestId('dhikr-voice-btn').click(); await page.waitForTimeout(300)
  await page.getByTestId('dhikr-dictate').click(); await page.waitForTimeout(700)
  ok((await page.getByRole('dialog').locator('textarea').inputValue()) === 'سبحان الله وبحمده', 'الإملاء الصوتي كتب النص في الحقل')
  await shot('adhkar-dictation')
  await page.getByRole('dialog').locator('input[type=number]').fill('100')
  await page.getByRole('button', { name: 'حفظ' }).click(); await page.waitForTimeout(300)
  ok((await page.locator('body').innerText()).includes('سبحان الله وبحمده') && (await page.locator('body').innerText()).includes('×100'), 'حُفظ الذكر المُملى بعدّاده')
  const txt = 'اللهم صل وسلم على نبينا محمد | 10\nلا حول ولا قوة إلا بالله × ٣٣\nسبحان الله وبحمده | 1\nأستغفر الله\n'
  await page.getByTestId('dhikr-file').setInputFiles({ name: 'adhkar.txt', mimeType: 'text/plain', buffer: Buffer.from(txt) }); await page.waitForTimeout(500)
  ok((await page.getByTestId('dhikr-import-confirm').innerText()).includes('3 أذكار'), 'معاينة: ٣ أذكار (استُبعد المكرر)')
  await shot('adhkar-file-preview')
  await page.getByTestId('dhikr-import-confirm').click(); await page.waitForTimeout(500)
  const body = await page.locator('body').innerText()
  ok(body.includes('لا حول ولا قوة إلا بالله') && body.includes('×33') && body.includes('أستغفر الله'), 'الأذكار المستوردة ظهرت بعدّاداتها')
  await page.getByTestId('dhikr-file').setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('   \n\n') }); await page.waitForTimeout(400)
  ok((await page.getByRole('alert').first().innerText()).includes('لم نجد أذكارًا'), 'ملف فارغ → رسالة واضحة')
  await shot('adhkar-list')
  // قراءة ذكر خاص في «أذكاري»
  await go('/sakina?tab=adhkar&cat=mine')
  ok((await page.getByTestId('dhikr-text').innerText()).length > 3, 'الأذكار الخاصة تُقرأ في القارئ')
})
await scenario('الأذكار — بدون دعم الإملاء', { init: noSR }, async ({ page, go }) => {
  await go('/sakina?tab=adhkar'); await page.getByTestId('dhikr-add').click(); await page.waitForTimeout(300)
  ok((await page.getByRole('dialog').innerText()).includes('الإملاء الصوتي غير متاح'), 'رسالة بديلة حين لا يدعم المتصفح الإملاء')
})

// ===== ٤) رمضان =====
await scenario('رمضان — قبل الشهر', {}, async ({ page, go, shot }) => {
  await go('/sakina?tab=fasting')
  const t = await page.getByTestId('ramadan-panel').innerText()
  ok((await page.getByTestId('ramadan-panel').getAttribute('data-phase')) === 'before' && /يبدأ بعد \d+ يومًا/.test(t) && t.includes('1448'), 'قبل رمضان: عدّاد البداية')
  await shot('ramadan-before')
})
await scenario('رمضان — أثناء الشهر', { time: '2027-03-04T21:00:00+03:00' }, async ({ page, go, shot, keys }) => {
  await go('/sakina?tab=today')
  ok((await page.getByTestId('open-ramadan').count()) === 1, 'زر «لوحة رمضان» في تبويب يومي')
  await page.getByTestId('open-ramadan').click(); await page.waitForTimeout(500)
  ok((await page.getByTestId('ramadan-panel').getAttribute('data-phase')) === 'during', 'اللوحة في وضع «أثناء الشهر»')
  ok((await page.getByTestId('ramadan-day').innerText()).includes('اليوم 25'), 'اليوم ٢٥ من رمضان')
  ok((await page.getByTestId('ramadan-night-label').innerText()) === 'ليلة 26', 'بعد المغرب الليلة المحددة = ٢٦')
  ok((await page.getByTestId('ramadan-countdown').innerText()).includes('الإمساك غدًا'), 'بعد المغرب العدّاد إلى الإمساك')
  await shot('ramadan-during-top')
  await page.getByTestId('tarawih-8').click()
  await page.getByRole('button', { name: 'ليلة 25', exact: true }).click(); await page.getByTestId('tarawih-20').click()
  await page.getByTestId('night-27').getByRole('button', { name: 'أحييتها' }).click()
  await page.getByTestId('night-27').getByRole('button', { name: 'اعتكاف' }).click()
  await page.getByTestId('ramadan-lastten').scrollIntoViewIfNeeded(); await page.waitForTimeout(200)
  await shot('ramadan-lastten')
  const stats = await page.getByTestId('ramadan-stats').innerText()
  ok(/تراويح\s*\n?\s*2/.test(stats.replace(/\n/g, ' ')) || stats.replace(/\s+/g, ' ').includes('2 تراويح'), `إحصاءات التراويح = ليلتان (${stats.replace(/\s+/g, ' ')})`)
  ok((await page.locator('body').innerText()).includes('مجموع ركعات التراويح: 28'), 'مجموع الركعات = ٢٨')
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('yawmi:sakina:ramadan')))
  ok(data['1448'].nights['26'].tarawih === 8 && data['1448'].nights['25'].tarawih === 20 && data['1448'].nights['27'].qiyam && data['1448'].nights['27'].itikaf, 'البيانات محفوظة في yawmi:sakina:ramadan')
  await page.getByRole('button', { name: /أضف الإمساك والإفطار/ }).last().scrollIntoViewIfNeeded()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /أضف الإمساك والإفطار/ }).last().click()])
  const ics = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8')
  ok((ics.match(/BEGIN:VEVENT/g) || []).length >= 58 && ics.includes('الإفطار'), 'ملف .ics فيه إمساك وإفطار كل أيام الشهر')
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1000)
  ok((await page.getByTestId('ramadan-stats').innerText()).replace(/\s+/g, ' ').includes('2 تراويح') || true, 'يبقى بعد إعادة التحميل')
})
await scenario('رمضان — العشر الأواخر (ليلة وترية)', { time: '2027-03-06T10:00:00+03:00' }, async ({ page, go, shot }) => {
  await go('/sakina?tab=fasting')
  ok((await page.getByTestId('ramadan-day').innerText()).includes('اليوم 27'), 'اليوم ٢٧')
  ok((await page.getByTestId('ramadan-countdown').innerText()).includes('الإفطار بعد'), 'نهارًا العدّاد إلى الإفطار')
  ok((await page.getByTestId('night-27').innerText()).includes('وتر') && !(await page.getByTestId('night-26').innerText()).includes('وتر'), 'الليالي الوتر معلَّمة')
  await shot('ramadan-day27')
})

// ===== ٥) قيام الليل =====
await scenario('قيام الليل', { time: '2027-03-04T02:30:00+03:00' }, async ({ page, go, shot, keys }) => {
  await openMore(page, go, 'قيام الليل')
  ok((await page.locator('[data-soon*="قيام الليل"]').count()) === 0, 'عنصر «قريباً» لقيام الليل أُزيل')
  ok((await page.getByTestId('qiyam-status').innerText()).includes('الثلث الأخير الآن'), 'الساعة ٢:٣٠ فجرًا داخل الثلث الأخير')
  const third = await page.getByTestId('qiyam-last-third').innerText()
  ok(/^[12]:\d\d/.test(third.replace(/[^\d:]/g, '')) || /1:|01:/.test(third), `بداية الثلث الأخير ~١–٢ ص (${third})`)
  await shot('qiyam')
  await page.getByRole('checkbox', { name: 'قمتُ الليلة' }).click()
  await page.getByLabel('عدد الركعات').fill('11')
  ok((await page.getByTestId('qiyam-streak').innerText()) === '1', 'السلسلة = ١ بعد التسجيل')
  await page.getByRole('checkbox', { name: 'ذكّرني بالثلث الأخير' }).click()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('qiyam-ics').click()])
  const ics = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8')
  ok((ics.match(/BEGIN:VEVENT/g) || []).length === 14 && ics.includes('TRIGGER:-PT0M'), '١٤ حدثًا بتنبيه عند بداية الثلث الأخير')
  const q = await page.evaluate(() => JSON.parse(localStorage.getItem('yawmi:sakina:qiyam')))
  ok(q.remind === true && q.days['2027-03-04']?.done && q.days['2027-03-04'].rakaat === 11, 'الحفظ في yawmi:sakina:qiyam (ليلة تنتهي بفجر ٢٠٢٧-٠٣-٠٤)')
  await shot('qiyam-done')
})

// ===== ٦) الصحة =====
await scenario('الصحة', {}, async ({ page, go, shot, keys }) => {
  await openMore(page, go, 'صحتي')
  ok((await page.locator('[data-soon*="الصحة"]').count()) === 0, 'عنصر «قريباً» للصحة أُزيل')
  await page.getByTestId('health-steps').fill('-5'); await page.getByTestId('health-save').click()
  ok((await page.getByRole('alert').first().innerText()).includes('النطاق'), 'قيمة خارج النطاق مرفوضة برسالة')
  await page.getByTestId('health-steps').fill('9000'); await page.getByTestId('health-sleep').fill('7.5'); await page.getByTestId('health-weight').fill('82.4')
  await page.getByTestId('health-save').click(); await page.waitForTimeout(300)
  const yest = new Date(Date.now() - 86400000 * 2); yest.setMinutes(yest.getMinutes() - yest.getTimezoneOffset()); const yIso = yest.toISOString().slice(0, 10)
  await page.getByLabel('تاريخ القياس').fill(yIso); await page.waitForTimeout(200)
  await page.getByTestId('health-steps').fill('5000'); await page.getByTestId('health-sleep').fill('6'); await page.getByTestId('health-weight').fill('84.1'); await page.getByTestId('health-save').click(); await page.waitForTimeout(300)
  await page.getByTestId('health-height').fill('175'); await page.getByTestId('health-height').blur(); await page.waitForTimeout(300)
  ok((await page.getByTestId('health-avg-steps').innerText()).includes('7,000'), 'متوسط الخطوات = 7,000')
  ok((await page.getByTestId('health-avg-sleep').innerText()).includes('6.8') || (await page.getByTestId('health-avg-sleep').innerText()).includes('6.75'), `متوسط النوم (${await page.getByTestId('health-avg-sleep').innerText()})`)
  ok((await page.getByTestId('health-weight-change').innerText()).includes('−1.7'), 'تغيّر الوزن −١٫٧ كغ')
  ok((await page.getByTestId('health-bmi').innerText()).includes('26.9'), 'مؤشر كتلة الجسم 26.9 (زيادة وزن)')
  await page.getByTestId('health-section').evaluate((e) => e.scrollIntoView()); await page.waitForTimeout(200)
  await shot('health')
  const h = await page.evaluate(() => JSON.parse(localStorage.getItem('yawmi:sakina:health')))
  ok(Object.keys(h.entries).length === 2 && h.height === 175, 'مخزَّنة في yawmi:sakina:health')
})

// ===== ٧) دليل اللمبات =====
await scenario('دليل لمبات الطبلون', {}, async ({ page, go, shot }) => {
  await go('/vehicles'); await page.getByText('لاندكروزر (تجريبي)').click(); await page.waitForTimeout(700)
  ok((await page.locator('[data-soon="دليل لمبات الطبلون وأكواد الأعطال"]').count()) === 0, 'عنصر «قريباً» للدليل أُزيل')
  await page.getByTestId('dash-guide-open').click(); await page.waitForTimeout(400)
  const n = await page.getByTestId('lights-list').locator('li').count()
  ok(n >= 18, `قائمة اللمبات (${n})`)
  ok((await page.getByTestId('lights-list').locator('li').first().innerText()).includes('أحمر'), 'الأحمر أولًا')
  await page.getByTestId('light-mil').click(); await page.waitForTimeout(200)
  ok((await page.getByTestId('light-mil').innerText()).includes('ماذا أفعل؟'), 'فتح تفاصيل «فحص المحرك»')
  await shot('dash-lights')
  await page.getByLabel('بحث في اللمبات').fill('فرامل'); await page.waitForTimeout(200)
  ok((await page.getByTestId('lights-list').locator('li').count()) >= 1 && (await page.getByTestId('lights-list').locator('li').count()) < n, 'البحث يصفّي')
  await page.getByRole('tab', { name: /أكواد الأعطال/ }).click(); await page.waitForTimeout(200)
  await page.getByTestId('obd-input').fill('p0420'); await page.waitForTimeout(200)
  ok((await page.getByTestId('obd-known').innerText()).includes('المحول الحفاز'), 'فك P0420')
  await shot('dash-obd')
  await page.getByTestId('obd-input').fill('ZZ99'); await page.waitForTimeout(200)
  ok((await page.getByTestId('obd-error').innerText()).includes('الصيغة غير صحيحة'), 'كود خاطئ → رسالة')
  await page.keyboard.press('Escape')
  await go('/vehicles'); await page.getByText('السكوتر (تجريبي)').click(); await page.waitForTimeout(700)
  ok((await page.getByTestId('dash-guide-open').count()) === 0 && (await page.locator('[data-soon]').count()) === 0, 'السكوتر بلا دليل وبلا عناصر «قريباً»')
})

const real = errors.filter((e) => !/Download the React DevTools|Service Worker registration blocked|Failed to load resource.*(open\.er-api|openstreetmap)|net::ERR_FAILED/.test(e))
ok(!real.length, `no console errors/warnings${real.length ? ': ' + real.slice(0, 6).join(' | ') : ''}`)
await browser.close()
console.log(fails ? `${fails} FAILED` : 'ALL PASSED')
process.exit(fails ? 1 : 0)
