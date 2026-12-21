import { expect, it, vi } from 'vitest'
import { getPosition } from '../../core/geo.js'
import { parseMapLink, pickPlace } from './store.js'

it('يقرأ روابط الخرائط ويتحقق من نطاق الإحداثيات', () => {
  for (const link of ['@24.7000,46.6000', '?ll=24.7,46.6', '?mlat=24.7&mlon=46.6']) {
    expect(parseMapLink(link)).toEqual({ lat: 24.7, lng: 46.6 })
  }
  expect(parseMapLink('?q=95.12,180.05')).toBeNull()
  expect(parseMapLink('invalid')).toBeNull()
})

it('يصفّي الأماكن القريبة بحسب القائمة', () => {
  const near = { id: 1, status: 'wish', lat: 24, lng: 46 }
  const far = { ...near, id: 2, lat: 25 }
  expect(pickPlace([near, far], near, { maxKm: 2, status: 'wish' }).place.id).toBe(1)
  expect(pickPlace([near, far], near, { maxKm: 2, exclude: [1] })).toBeNull()
})

it('يعيد موقعًا افتراضيًا واضحًا عند رفض الإذن', async () => {
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (_, reject) => reject({ code: 1 }) } })
  try {
    expect(await getPosition()).toMatchObject({ fallback: true, reason: 'لم يُسمح بالوصول للموقع' })
  } finally { vi.unstubAllGlobals() }
})

it('تسمح سياسة الصور بمصدر خريطة الأماكن الفعلي', async () => {
  const { readFile } = await import('node:fs/promises')
  const config = JSON.parse(await readFile('vercel.json', 'utf8'))
  const headers = config.headers.find((rule) => rule.source === '/(.*)').headers
  const csp = headers.find((h) => h.key === 'Content-Security-Policy').value
  expect(csp.split(';').find((rule) => rule.trim().startsWith('img-src')).split(' ')).toContain('https://tile.openstreetmap.org')
})

it('يسمح للعامل بجلب بلاطات الخريطة عند التحكم بالصفحة', async () => {
  const { readFile } = await import('node:fs/promises')
  const config = JSON.parse(await readFile('vercel.json', 'utf8'))
  const headers = config.headers.find((rule) => rule.source === '/(.*)').headers
  const csp = headers.find((h) => h.key === 'Content-Security-Policy').value
  const connections = csp.split(';').find((rule) => rule.trim().startsWith('connect-src'))
  expect(connections.split(' ')).toContain('https://tile.openstreetmap.org')
})
