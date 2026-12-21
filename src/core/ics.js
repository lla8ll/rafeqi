// إنشاء ملفات تقويم .ics (تعمل مع تقويم آيفون وقوقل) مع تنبيهات VALARM
const pad = (n) => String(n).padStart(2, '0')
const utc = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`
const day = (iso) => iso.replaceAll('-', '')
const esc = (s = '') => String(s).replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\r\n?|\n/g, '\\n')

/**
 * events: [{ uid, title, description, location, start: Date|'YYYY-MM-DD', end?, allDay?, alarmsMinutes?: number[] }]
 */
export function buildIcs(events) {
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rafiqi//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  // ثبات UID يمنع تكرار الأحداث المستوردة قبل تغيير الهوية.
  for (const e of events) {
    out.push('BEGIN:VEVENT', `UID:${e.uid}@yawmi`, `DTSTAMP:${utc(new Date())}`)
    if (e.allDay) {
      const next = new Date(`${e.start}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1)
      out.push(`DTSTART;VALUE=DATE:${day(e.start)}`, `DTEND;VALUE=DATE:${utc(next).slice(0, 8)}`)
    } else {
      out.push(`DTSTART:${utc(e.start)}`, `DTEND:${utc(e.end || new Date(e.start.getTime() + 3600000))}`)
    }
    out.push(`SUMMARY:${esc(e.title)}`)
    if (e.location) out.push(`LOCATION:${esc(e.location)}`)
    if (e.description) out.push(`DESCRIPTION:${esc(e.description)}`)
    for (const m of e.alarmsMinutes || []) {
      out.push('BEGIN:VALARM', `TRIGGER:-PT${m}M`, 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, 'END:VALARM')
    }
    out.push('END:VEVENT')
  }
  out.push('END:VCALENDAR')
  return out.join('\r\n')
}

export function downloadFile(name, content, type = 'text/calendar;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const downloadIcs = (name, events) => downloadFile(`${name}.ics`, buildIcs(events))
