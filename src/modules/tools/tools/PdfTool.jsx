import { useEffect, useRef, useState } from 'react'
import { FileDown, Upload, ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import { Button, Field, Select } from '../../../components/ui.jsx'
import {
  formatBytes, fitDimensions, imageFileError, moveItem, pageLayout, buildPdf,
  PAGE_SIZES, MAX_PDF_IMAGES, MAX_PDF_TOTAL_BYTES,
} from '../logic.js'
import { LocalNote, ErrorBox, ToolCard, downloadBlob, decodeImage, closeBitmap, renderToBlob } from './shared.jsx'

let seq = 0

export default function PdfTool({ prefs, setPrefs, notify }) {
  const [items, setItems] = useState([]) // { id, file, bitmap, width, height, url }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const fileRef = useRef(null)
  const itemsRef = useRef(items)
  itemsRef.current = items

  useEffect(() => () => {
    for (const it of itemsRef.current) { closeBitmap(it.bitmap); URL.revokeObjectURL(it.url) }
  }, [])

  const pageSize = PAGE_SIZES[prefs.pdfPageSize] ? prefs.pdfPageSize : 'a4'
  const totalBytes = items.reduce((s, it) => s + it.file.size, 0)

  const onPick = async (files) => {
    setError('')
    const picked = [...files]
    if (items.length + picked.length > MAX_PDF_IMAGES) {
      setError(`الحد ${MAX_PDF_IMAGES} صورة في الملف الواحد — اختر عددًا أقل`)
      return
    }
    if (totalBytes + picked.reduce((s, f) => s + f.size, 0) > MAX_PDF_TOTAL_BYTES) {
      setError(`مجموع الصور تجاوز الحد (${formatBytes(MAX_PDF_TOTAL_BYTES)})`)
      return
    }
    setBusy('جارٍ قراءة الصور…')
    const added = []
    const errors = []
    for (const file of picked) {
      const err = imageFileError(file)
      if (err) { errors.push(`${file.name}: ${err}`); continue }
      try {
        const { bitmap, width, height } = await decodeImage(file)
        added.push({ id: ++seq, file, bitmap, width, height, url: URL.createObjectURL(file) })
      } catch (e) {
        errors.push(`${file.name}: ${e.message}`)
      }
    }
    setItems((cur) => [...cur, ...added])
    if (errors.length) setError(errors.join(' · '))
    setBusy('')
  }

  const remove = (id) => setItems((cur) => {
    const it = cur.find((x) => x.id === id)
    if (it) { closeBitmap(it.bitmap); URL.revokeObjectURL(it.url) }
    return cur.filter((x) => x.id !== id)
  })

  const generate = async () => {
    if (!items.length) { setError('أضف صورة واحدة على الأقل'); return }
    setError('')
    try {
      const pages = []
      for (let i = 0; i < items.length; i++) {
        setBusy(`جارٍ تجهيز الصفحة ${i + 1} من ${items.length}…`)
        const it = items[i]
        // سقف أبعاد التضمين حتى لا يتضخم PDF: 2480px لأطول ضلع
        const dims = fitDimensions(it.width, it.height, 2480, 2480)
        const blob = await renderToBlob(it.bitmap, dims.width, dims.height, 'image/jpeg', 0.88, '#ffffff')
        const jpeg = new Uint8Array(await blob.arrayBuffer())
        pages.push({
          jpeg,
          imgWidth: dims.width,
          imgHeight: dims.height,
          layout: pageLayout(dims.width, dims.height, pageSize),
        })
      }
      setBusy('جارٍ بناء ملف PDF…')
      const pdf = buildPdf(pages)
      downloadBlob(new Blob([pdf], { type: 'application/pdf' }), 'rafeqi-images.pdf')
      notify(`تم إنشاء PDF من ${items.length} ${items.length === 1 ? 'صفحة' : 'صفحات'} (${formatBytes(pdf.length)})`)
    } catch (e) {
      setError(e.message || 'تعذّر إنشاء PDF — جرّب صورًا أقل أو أصغر')
    } finally {
      setBusy('')
    }
  }

  return (
    <div>
      <LocalNote>
        تُبنى صفحات PDF على جهازك وتُضمَّن الصور فيها مباشرة — لا رفع لأي خادم ولا حفظ.
        الحد {MAX_PDF_IMAGES} صورة وبمجموع {formatBytes(MAX_PDF_TOTAL_BYTES)}.
      </LocalNote>
      <ErrorBox message={error} />
      <ToolCard>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" aria-label="اختيار صور لملف PDF"
          onChange={(e) => { if (e.target.files?.length) onPick(e.target.files); e.target.value = '' }} />
        <Button className="w-full" variant={items.length ? 'soft' : 'primary'} disabled={!!busy}
          onClick={() => fileRef.current?.click()}>
          <Upload size={18} />{items.length ? 'إضافة صور أخرى' : 'اختيار الصور'}
        </Button>
        <div className="mt-3">
          <Field label="مقاس الصفحة">
            <Select aria-label="مقاس صفحة PDF" value={pageSize}
              onChange={(e) => setPrefs({ pdfPageSize: e.target.value })}>
              {Object.entries(PAGE_SIZES).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
            </Select>
          </Field>
        </div>
        {!!items.length && (
          <p className="text-xs text-ink/60">{items.length} صورة · مجموعها {formatBytes(totalBytes)} — رتّبها بالأسهم، فالترتيب هنا هو ترتيب الصفحات.</p>
        )}
      </ToolCard>

      {!!items.length && (
        <ToolCard>
          <ol className="space-y-2">
            {items.map((it, i) => (
              <li key={it.id} className="flex items-center gap-3 rounded-xl border border-sand-200 bg-white p-2">
                <span className="grid place-items-center size-7 shrink-0 rounded-full bg-maroon-50 text-maroon-700 text-sm font-extrabold">{i + 1}</span>
                <img src={it.url} alt="" className="size-14 shrink-0 rounded-lg object-cover bg-sand-100" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate" dir="auto">{it.file.name}</p>
                  <p className="text-xs text-ink/50">{it.width}×{it.height} · {formatBytes(it.file.size)}</p>
                </div>
                <div className="flex shrink-0">
                  <button type="button" aria-label={`نقل ${it.file.name} لأعلى`} disabled={i === 0}
                    className="grid place-items-center size-9 rounded-full hover:bg-sand-200 disabled:opacity-30"
                    onClick={() => setItems((cur) => moveItem(cur, i, -1))}><ArrowUp size={17} /></button>
                  <button type="button" aria-label={`نقل ${it.file.name} لأسفل`} disabled={i === items.length - 1}
                    className="grid place-items-center size-9 rounded-full hover:bg-sand-200 disabled:opacity-30"
                    onClick={() => setItems((cur) => moveItem(cur, i, 1))}><ArrowDown size={17} /></button>
                  <button type="button" aria-label={`حذف ${it.file.name}`}
                    className="grid place-items-center size-9 rounded-full text-red-600 hover:bg-red-50"
                    onClick={() => remove(it.id)}><Trash2 size={17} /></button>
                </div>
              </li>
            ))}
          </ol>
          <Button className="w-full mt-3" disabled={!!busy} onClick={generate}>
            <FileDown size={18} />{busy || `إنشاء وتنزيل PDF (${items.length} ${items.length === 1 ? 'صفحة' : 'صفحات'})`}
          </Button>
        </ToolCard>
      )}
      {!items.length && busy && <p className="text-sm text-ink/60 text-center">{busy}</p>}
    </div>
  )
}
