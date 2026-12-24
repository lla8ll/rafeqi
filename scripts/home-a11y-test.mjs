// Guest-only mobile regression for home map navigation and text contrast.
// Run after build/preview: BASE=http://localhost:4173 CHROME=/path/to/chromium node scripts/home-a11y-test.mjs
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const base = new URL(process.env.BASE || 'http://localhost:4173')
if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Run only against a disposable local preview')
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] })
try {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  await ctx.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())
  const page = await ctx.newPage()
  await page.goto(base.href, { waitUntil: 'domcontentloaded' })
  const press = name => page.getByRole('button', { name, exact: true }).click()
  const cards = () => page.locator('[data-widget]').evaluateAll(els => els.map(el => el.dataset.widget))
  const shortcuts = () => page.getByRole('navigation', { name: 'التنقل الرئيسي' }).getByRole('link').allTextContents()
  await page.locator('[data-widget]').nth(2).waitFor()
  assert.deepEqual(await cards(), ['tasks', 'agenda', 'appointments'])
  await press('تخصيص ملخّص يومك')
  await press('تقديم المواعيد')
  await press('إزالة مهامي')
  await press('إضافة أماكني')
  await press('إضافة اشتراكاتي')
  await press('حفظ')
  await page.getByRole('link', { name: 'الإعدادات', exact: true }).click()
  await press('تخصيص الشريط السفلي')
  await press('إزالة حولي')
  await press('إضافة مهامي')
  await press('تقديم مهامي')
  await press('حفظ')
  await page.goto(base.href)
  await page.locator('[data-widget]').nth(3).waitFor()
  assert.deepEqual(await cards(), ['appointments', 'agenda', 'places', 'subscriptions'])
  assert.deepEqual(await shortcuts(), ['الرئيسية', 'أماكني', 'مهامي', 'أريد زيارته'])
  await page.getByRole('navigation').getByRole('link', { name: 'مهامي' }).click()
  assert.equal(new URL(page.url()).pathname, '/tasks')
  await page.goto(base.href)
  await page.getByRole('link', { name: 'الإعدادات', exact: true }).click()
  await press('تخصيص الشريط السفلي')
  await press('استعادة الافتراضي')
  await press('حفظ')
  assert.deepEqual(await shortcuts(), ['الرئيسية', 'أماكني', 'أريد زيارته', 'حولي'])
  await page.goto(base.href)
  await press('تخصيص ملخّص يومك')
  await press('استعادة الافتراضي')
  await press('إضافة أماكني')
  await press('إضافة اشتراكاتي')
  await press('حفظ')
  const map = page.getByRole('button', { name: 'فتح أماكني' })
  await map.waitFor()
  await page.locator('[data-testid="subs-widget"]').waitFor()
  await page.locator('[data-testid="tasks-widget"]').waitFor()
  const directory = page.getByRole('region', { name: 'أقسامي' })
  const categories = directory.locator('button[aria-haspopup="dialog"]')
  assert.equal(await categories.count(), 8)
  const paths = []
  for (const category of await categories.all()) {
    await category.click()
    const dialog = page.getByRole('dialog')
    paths.push(...await dialog.getByRole('link').evaluateAll(links => links.map(link => link.pathname)))
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  assert.equal(paths.length, 32)
  assert.equal(new Set(paths).size, paths.length)
  const search = directory.getByRole('searchbox')
  await search.fill('اذكاري')
  assert.equal(await directory.getByRole('link', { name: 'أذكاري' }).getAttribute('href'), '/adhkar')
  await search.clear()
  const defects = []
  const nested = await map.locator('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])').count()
  if (nested) defects.push(`Map button has ${nested} nested interactive elements`)
  const attribution = page.locator('.leaflet-control-attribution a[href*="openstreetmap.org"]').first()
  if (!await attribution.isVisible()) defects.push('OpenStreetMap attribution missing')
  else {
    await attribution.scrollIntoViewIfNeeded()
    if (!await attribution.evaluate(el => { const r=el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)) })) defects.push('Map attribution is obscured')
  }
  const checks = [
    ['demo action', page.getByRole('button', { name: 'مسحها' })],
    ['backup action', page.getByRole('link', { name: 'صدّر الآن' })],
    ['subscriptions empty state', page.locator('[data-testid="subs-widget"] p.text-sm')],
    ['map wish count', page.locator('.bg-ember-50').filter({ hasText: /^أريد زيارته \d+$/ })],
    ['tasks empty state', page.locator('[data-testid="tasks-widget"] > p.text-sm')],
    ['agenda due dates', page.locator('.first-of-type\\:border-0 > span:last-child').filter({ hasText: /\S/ })],
    ['half widget labels', page.locator('button.text-start.w-full > .p-3.h-full > p:last-child')],
  ]
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme }, theme)
  for (const [label, locator] of checks) {
    const count = await locator.count()
    if (!count) { defects.push(`${label}: fixture not found`); continue }
    for (let i = 0; i < count; i++) {
      const ratio = await locator.nth(i).evaluate(el => {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
        const c = canvas.getContext('2d', { willReadFrequently: true })
        const rgba = color => { c.clearRect(0,0,1,1); c.fillStyle=color; c.fillRect(0,0,1,1); return [...c.getImageData(0,0,1,1).data] }
        const composite = (a,b) => a.slice(0,3).map((v,i)=>v*(a[3]/255)+b[i]*(1-a[3]/255))
        const backgrounds=[]; for(let n=el; n; n=n.parentElement) backgrounds.unshift(rgba(getComputedStyle(n).backgroundColor))
        const bg=backgrounds.reduce((b,a)=>composite(a,b),[255,255,255]); const fg=composite(rgba(getComputedStyle(el).color),bg)
        const luma = v => v.map(x=>x/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0)
        const a=luma(fg), b=luma(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
      })
      console.log(`${theme} ${label}: ${ratio.toFixed(2)}:1`)
      if (ratio < 4.5) defects.push(`${theme} ${label} contrast ${ratio.toFixed(2)}:1 below 4.5:1`)
    }
  }
  }
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
  await page.setViewportSize({ width: 320, height: 640 })
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) defects.push('Horizontal overflow at 320px')
  await map.focus()
  await map.press('Enter')
  await page.waitForURL('**/places')
  assert.equal(new URL(page.url()).pathname, '/places')
  assert.deepEqual(defects, [], `Home accessibility regression: ${defects.join('; ')}`)
  console.log('Home mobile map navigation and WCAG AA text contrast passed')
} finally { await browser.close() }
