import { useEffect, useMemo, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { Button, Field, Input, Textarea, Tabs } from '../../../components/ui.jsx'
import { buildVCard, qrPayloadError, MAX_QR_CHARS } from '../logic.js'
import { LocalNote, ErrorBox, ToolCard, downloadBlob } from './shared.jsx'

// مكتبة qrcode-generator (MIT، بلا تبعيات) تُحمَّل كسولًا مع هذه الأداة فقط،
// والتوليد كله محلي — لا خدمة خارجية ترى محتوى الرمز.
let qrLibPromise = null
export function loadQrLib() {
  if (!qrLibPromise) {
    qrLibPromise = import('qrcode-generator').then((m) => {
      const qrcode = m.default
      // The ESM build no longer exposes the legacy stringToBytesFuncs map.
      qrcode.stringToBytes = (text) => Array.from(new TextEncoder().encode(text))
      return qrcode
    })
  }
  return qrLibPromise
}

const QUIET = 4 // هامش صامت حول الرمز (وحدات)

function qrSvg(qr, size = 512) {
  const count = qr.getModuleCount()
  const total = count + QUIET * 2
  let path = ''
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) path += `M${c + QUIET} ${r + QUIET}h1v1h-1z`
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${path}" fill="#1a120b"/></svg>`
}

function qrPngBlob(qr, size = 1024) {
  return new Promise((resolve, reject) => {
    const count = qr.getModuleCount()
    const total = count + QUIET * 2
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) { reject(new Error('المتصفح لا يدعم إنشاء الصورة')); return }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = '#1a120b'
    const cell = size / total
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(Math.floor((c + QUIET) * cell), Math.floor((r + QUIET) * cell), Math.ceil(cell), Math.ceil(cell))
        }
      }
    }
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('تعذّر إنشاء PNG'))), 'image/png')
  })
}

export default function QrTool({ prefs, setPrefs, notify }) {
  const mode = ['text', 'link', 'vcard'].includes(prefs.qrMode) ? prefs.qrMode : 'link'
  const [text, setText] = useState('')
  const [link, setLink] = useState('')
  const [contact, setContact] = useState({ name: '', phone: '', email: '', org: '', url: '', note: '' })
  const [qr, setQr] = useState(null)
  const [error, setError] = useState('')
  const runRef = useRef(0)

  const payload = useMemo(() => {
    if (mode === 'text') return text
    if (mode === 'link') {
      const v = link.trim()
      if (!v) return ''
      return /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`
    }
    const hasAny = Object.values(contact).some((v) => v.trim())
    return hasAny ? buildVCard(contact) : ''
  }, [mode, text, link, contact])

  useEffect(() => {
    const run = ++runRef.current
    if (!payload.trim()) { setQr(null); setError(''); return }
    const payloadError = qrPayloadError(payload)
    if (payloadError) { setQr(null); setError(payloadError); return }
    const t = setTimeout(async () => {
      try {
        const qrcode = await loadQrLib()
        const gen = qrcode(0, 'M') // 0 = اختيار الحجم تلقائيًا
        gen.addData(payload, 'Byte')
        gen.make()
        if (run === runRef.current) { setQr(gen); setError('') }
      } catch {
        if (run === runRef.current) {
          setQr(null)
          setError('المحتوى أطول مما يتسع له رمز QR — قصّره وحاول مجددًا')
        }
      }
    }, 200)
    return () => clearTimeout(t)
  }, [payload])

  const setContactField = (k) => (e) => setContact((c) => ({ ...c, [k]: e.target.value }))

  return (
    <div>
      <LocalNote>يُولَّد الرمز على جهازك بمكتبة محلية — المحتوى لا يُرسل لأي خدمة ولا يُحفظ. الحد {MAX_QR_CHARS} حرف.</LocalNote>
      <ErrorBox message={error} />
      <Tabs
        tabs={[
          { id: 'link', label: 'رابط' },
          { id: 'text', label: 'نص' },
          { id: 'vcard', label: 'بيانات اتصال' },
        ]}
        value={mode}
        onChange={(id) => setPrefs({ qrMode: id })}
      />
      <ToolCard>
        {mode === 'link' && (
          <Field label="الرابط" hint="يُضاف https:// تلقائيًا إن لم تكتبه">
            <Input dir="ltr" inputMode="url" placeholder="example.com" aria-label="الرابط"
              value={link} onChange={(e) => setLink(e.target.value)} />
          </Field>
        )}
        {mode === 'text' && (
          <Field label="النص">
            <Textarea rows={4} placeholder="اكتب النص الذي سيظهر عند مسح الرمز…" aria-label="نص رمز QR"
              value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
        )}
        {mode === 'vcard' && (
          <>
            <Field label="الاسم"><Input aria-label="اسم جهة الاتصال" value={contact.name} onChange={setContactField('name')} /></Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
              <Field label="الجوال"><Input dir="ltr" inputMode="tel" aria-label="رقم الجوال" value={contact.phone} onChange={setContactField('phone')} /></Field>
              <Field label="البريد"><Input dir="ltr" inputMode="email" aria-label="البريد الإلكتروني" value={contact.email} onChange={setContactField('email')} /></Field>
              <Field label="الجهة / الشركة"><Input aria-label="الجهة" value={contact.org} onChange={setContactField('org')} /></Field>
              <Field label="الموقع"><Input dir="ltr" inputMode="url" aria-label="الموقع" value={contact.url} onChange={setContactField('url')} /></Field>
            </div>
            <Field label="ملاحظة"><Input aria-label="ملاحظة" value={contact.note} onChange={setContactField('note')} /></Field>
          </>
        )}
      </ToolCard>

      <ToolCard className="text-center">
        {qr ? (
          <>
            {/* SVG مولّد محليًا من وحدات الرمز — آمن للعرض المباشر */}
            <div className="mx-auto w-56 max-w-full [&>svg]:w-full [&>svg]:h-auto rounded-2xl border border-sand-200 p-2 bg-white"
              role="img" aria-label="رمز QR المولّد"
              dangerouslySetInnerHTML={{ __html: qrSvg(qr, 512) }} />
            <p className="text-xs text-ink/50 mt-2 break-all" dir="auto">{payload.length > 90 ? `${payload.slice(0, 90)}…` : payload}</p>
            <div className="flex gap-2 mt-3">
              <Button className="flex-1" onClick={async () => {
                try {
                  downloadBlob(await qrPngBlob(qr), 'rafeqi-qr.png')
                  notify('بدأ تنزيل PNG')
                } catch (e) { setError(e.message) }
              }}><Download size={17} />تنزيل PNG</Button>
              <Button className="flex-1" variant="soft" onClick={() => {
                downloadBlob(new Blob([qrSvg(qr, 1024)], { type: 'image/svg+xml' }), 'rafeqi-qr.svg')
                notify('بدأ تنزيل SVG')
              }}><Download size={17} />تنزيل SVG</Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-ink/50 py-8">اكتب المحتوى وسيظهر الرمز هنا فورًا</p>
        )}
      </ToolCard>
    </div>
  )
}
