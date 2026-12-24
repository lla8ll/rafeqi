// usage: node /tmp/check.mjs <route> <scriptFile>
import { chromium } from 'playwright-core'
import { execSync } from 'node:child_process'
const exe = execSync("find ~/.cache/ms-playwright/chromium_headless_shell-1255 -name chrome-headless-shell | head -1").toString().trim()
const browser = await chromium.launch({ executablePath: exe })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto(`http://localhost:4173${process.argv[2]}`, { waitUntil: 'networkidle' })
const fn = (await import(process.argv[3])).default
await fn(page)
console.log('ERRORS:', JSON.stringify(errors))
await browser.close()
