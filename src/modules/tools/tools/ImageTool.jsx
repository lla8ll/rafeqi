import { useCallback, useEffect, useRef, useState } from 'react'
import { ImageDown, Upload } from 'lucide-react'
import { Button, Field, Input, Select, Chip } from '../../../components/ui.jsx'
import { formatBytes, fitDimensions, imageFileError, MAX_IMAGE_BYTES } from '../logic.js'
import { LocalNote, ErrorBox, ToolCard, downloadBlob, decodeImage, closeBitmap, renderToBlob, baseName } from './shared.jsx'

const FORMATS = [
  { id: 'image/jpeg', label: 'JPG', ext: 'jpg' },
  { id: 'image/png', label: 'PNG', ext: 'png' },
  { id: 'image/webp', label: 'WebP', ext: 'webp' },
]
const WIDTH_PRESETS = [0, 1920, 1280, 800, 400] // 0 = الأصلي

export default function ImageTool({ prefs, setPrefs, notify }) {
  const [source, setSource] = useState(null) // { file, bitmap, width, height, url }
  const [result, setResult] = useState(null) // { blob, url, width, height }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)
  const runRef = useRef(0)

  const format = FORMATS.some((f) => f.id === prefs.imageFormat) ? prefs.imageFormat : 'image/jpeg'
  const quality = Math.min(100, Math.max(10, prefs.imageQuality ?? 82))
  const maxWidth = prefs.imageMaxWidth ?? 1920
  const customWidth = prefs.imageCustomWidth ?? ''

  const clearSource = useCallback(() => {
    setSource((cur) => {
      if (cur) { closeBitmap(cur.bitmap); URL.revokeObjectURL(cur.url) }
      return null
    })
    setResult((cur) => { if (cur) URL.revokeObjectURL(cur.url); return null })
  }, [])

  useEffect(() => () => {
    // تنظيف عند إغلاق الأداة — لا شيء يبقى محفوظًا
    setSource((cur) => { if (cur) { closeBitmap(cur.bitmap); URL.revokeObjectURL(cur.url) } return cur })
  }, [])

  const onPick = async (file) => {
    setError('')
    const err = imageFileError(file)
    if (err) { setError(err); return }
    setBusy(true)
    try {
      const { bitmap, width, height } = await decodeImage(file)
      clearSource()
      setSource({ file, bitmap, width, height, url: URL.createObjectURL(file) })
    } catch (e) {
      setError(e.message || 'تعذّرت قراءة الصورة')
    } finally {
      setBusy(false)
    }
  }

  // إعادة المعالجة تلقائيًا عند تغيير أي إعداد
  useEffect(() => {
    if (!source) return
    const run = ++runRef.current
    const t = setTimeout(async () => {
      setBusy(true)
      try {
        const targetW = Number(customWidth) > 0 ? Number(customWidth) : maxWidth
        const dims = targetW > 0
          ? fitDimensions(source.width, source.height, targetW, Infinity, Number(customWidth) > 0)
          : { width: source.width, height: source.height }
        const blob = await renderToBlob(
          source.bitmap, dims.width, dims.height, format,
          format === 'image/png' ? undefined : quality / 100,
          format === 'image/jpeg' ? '#ffffff' : null,
        )
        if (run !== runRef.current) return
        if (blob.type !== format) {
          setError('متصفحك لا يدعم إخراج هذه الصيغة — جرّب JPG أو PNG')
        } else setError('')
        setResult((cur) => {
          if (cur) URL.revokeObjectURL(cur.url)
          return { blob, url: URL.createObjectURL(blob), width: dims.width, height: dims.height }
        })
      } catch (e) {
        if (run === runRef.current) setError(e.message || 'تعذّرت معالجة الصورة')
      } finally {
        if (run === runRef.current) setBusy(false)
      }
    }, 250)
    return () => clearTimeout(t)
  }, [source, format, quality, maxWidth, customWidth])

  const saving = source && result ? Math.round((1 - result.blob.size / source.file.size) * 100) : null
  const ext = FORMATS.find((f) => f.id === format)?.ext || 'jpg'

  return (
    <div>
      <LocalNote>ضغط وتغيير مقاس وتحويل صيغة على جهازك فقط — الصورة لا تُرفع لأي خادم ولا تُحفظ. الحد {formatBytes(MAX_IMAGE_BYTES)} للصورة.</LocalNote>
      <ErrorBox message={error} />
      <ToolCard>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="اختيار صورة"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = '' }} />
        <Button className="w-full" variant={source ? 'soft' : 'primary'} onClick={() => fileRef.current?.click()}>
          <Upload size={18} />{source ? 'اختيار صورة أخرى' : 'اختيار صورة'}
        </Button>
        {source && (
          <p className="text-xs text-ink/60 mt-2 break-all" dir="auto">
            {source.file.name} · {source.width}×{source.height} · {formatBytes(source.file.size)}
          </p>
        )}
      </ToolCard>

      {source && (
        <>
          <ToolCard>
            <Field label="أقصى عرض (بكسل)">
              <div className="flex flex-wrap gap-1.5 mb-2">
                {WIDTH_PRESETS.map((w) => (
                  <Chip key={w} active={!customWidth && maxWidth === w}
                    onClick={() => setPrefs({ imageMaxWidth: w, imageCustomWidth: '' })}>
                    {w === 0 ? 'الأصلي' : w}
                  </Chip>
                ))}
              </div>
              <Input type="number" inputMode="numeric" min="16" max="12000" placeholder="أو عرض مخصص…"
                aria-label="عرض مخصص بالبكسل" value={customWidth}
                onChange={(e) => setPrefs({ imageCustomWidth: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="الصيغة">
                <Select aria-label="صيغة الإخراج" value={format}
                  onChange={(e) => setPrefs({ imageFormat: e.target.value })}>
                  {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </Select>
              </Field>
              <Field label={`الجودة ${quality}٪`} hint={format === 'image/png' ? 'PNG بلا فقد — الجودة لا تؤثر' : undefined}>
                <input type="range" min="10" max="100" step="1" value={quality} disabled={format === 'image/png'}
                  aria-label="جودة الضغط" className="w-full accent-[#7a1f2b] h-11 disabled:opacity-40"
                  onChange={(e) => setPrefs({ imageQuality: Number(e.target.value) })} />
              </Field>
            </div>
          </ToolCard>

          <ToolCard>
            <div className="grid grid-cols-2 gap-3">
              <figure>
                <img src={source.url} alt="الصورة قبل المعالجة" className="w-full h-40 object-contain rounded-xl bg-sand-100 border border-sand-200" />
                <figcaption className="text-xs font-bold text-center mt-1.5">
                  قبل · {source.width}×{source.height}<br />{formatBytes(source.file.size)}
                </figcaption>
              </figure>
              <figure>
                {result
                  ? <img src={result.url} alt="الصورة بعد المعالجة" className="w-full h-40 object-contain rounded-xl bg-sand-100 border border-sand-200" />
                  : <div className="w-full h-40 grid place-items-center rounded-xl bg-sand-100 border border-sand-200 text-sm text-ink/50">جارٍ المعالجة…</div>}
                <figcaption className="text-xs font-bold text-center mt-1.5">
                  {result ? <>بعد · {result.width}×{result.height}<br />{formatBytes(result.blob.size)}
                    {saving != null && (saving > 0
                      ? <span className="text-emerald-700"> · أصغر بـ{saving}٪</span>
                      : saving < 0 && <span className="text-ember-600"> · أكبر بـ{Math.abs(saving)}٪</span>)}</> : '—'}
                </figcaption>
              </figure>
            </div>
            <Button className="w-full mt-3" disabled={!result || busy}
              onClick={() => {
                downloadBlob(result.blob, `${baseName(source.file.name)}-rafeqi.${ext}`)
                notify('بدأ تنزيل الصورة المعالجة')
              }}>
              <ImageDown size={18} />{busy ? 'جارٍ المعالجة…' : `تنزيل ${ext.toUpperCase()}`}
            </Button>
          </ToolCard>
        </>
      )}
    </div>
  )
}
