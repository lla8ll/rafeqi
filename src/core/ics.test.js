import { it, expect } from 'vitest'
import { buildIcs } from './ics.js'

it('يحافظ على معرّف التقويم عند تغيير الهوية وعلى نهاية اليوم', () => {
  const file = buildIcs([{ uid: 'appointment', title: 'يومي\r\nموعد', allDay: true, start: '2024-02-29' }])
  expect(file).toContain('PRODID:-//Rafiqi//AR')
  expect(file).toContain('UID:appointment@yawmi')
  expect(file).toContain('SUMMARY:يومي\\nموعد')
  expect(file).toContain('DTEND;VALUE=DATE:20240301')
})
