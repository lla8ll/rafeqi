// مساعدات مشتركة لأدوات «أدواتي» — كلها محلية في المتصفح.
import { useEffect, useRef } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Card } from '../../../components/ui.jsx'
import { MAX_IMAGE_DIMENSION } from '../logic.js'

export const ACCENT = '#7a1f2b'

export function LocalNote({ children }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-ink/60 leading-relaxed mb-3">
      <ShieldCheck size={15} className="shrink-0 mt-0.5 text-maroon-600" />
      <span>{children || 'تُعالج ملفاتك ونصوصك على جهازك فقط — لا تُرفع لأي خادم، ولا تُحفظ بعد إغلاق الأداة.'}</span>
    </p>
  )
}

export function ErrorBox({ message }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold px-3 py-2 mb-3">
      {message}
    </p>
  )
}

export function ToolCard({ children, className = '' }) {
  return <Card className={`p-4 mb-3 ${className}`}>{children}</Card>
}

/** تنزيل Blob محليًا */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/** نسخ للحافظة مع بديل للمتصفحات القديمة؛ يعيد true عند النجاح */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

/** فك ترميز صورة إلى bitmap مع احترام اتجاه EXIF؛ يرمي برسالة عربية */
export async function decodeImage(file) {
  let bitmap = null
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    bitmap = null
  }
  if (!bitmap) {
    const url = URL.createObjectURL(file)
    try {
      bitmap = await new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error('decode'))
        img.src = url
      })
    } catch {
      URL.revokeObjectURL(url)
      throw new Error('تعذّر قراءة هذه الصورة — قد تكون صيغتها غير مدعومة في متصفحك (مثل HEIC)؛ جرّب JPG أو PNG')
    }
    bitmap._objectUrl = url
  }
  const width = bitmap.width || bitmap.naturalWidth
  const height = bitmap.height || bitmap.naturalHeight
  if (!width || !height) throw new Error('تعذّر قراءة أبعاد الصورة')
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
    throw new Error(`أبعاد الصورة كبيرة جدًا (${width}×${height}) — الحد ${MAX_IMAGE_DIMENSION} بكسل للضلع`)
  }
  return { bitmap, width, height }
}

export function closeBitmap(bitmap) {
  try { bitmap?.close?.() } catch { /* ignore */ }
  if (bitmap?._objectUrl) URL.revokeObjectURL(bitmap._objectUrl)
}

/** رسم bitmap على canvas بالمقاس المطلوب وتحويله Blob */
export function renderToBlob(bitmap, width, height, type, quality, background) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) { reject(new Error('المتصفح لا يدعم معالجة الصور هنا')); return }
    if (background) {
      ctx.fillStyle = background
      ctx.fillRect(0, 0, width, height)
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('تعذّر إنشاء الملف — جرّب صيغة أو مقاسًا أصغر'))
    }, type, quality)
  })
}

/** تتبّع Object URLs وتنظيفها عند الاستبدال/الإغلاق */
export function useObjectUrl() {
  const ref = useRef(null)
  const set = (blob) => {
    if (ref.current) URL.revokeObjectURL(ref.current)
    ref.current = blob ? URL.createObjectURL(blob) : null
    return ref.current
  }
  useEffect(() => () => { if (ref.current) URL.revokeObjectURL(ref.current) }, [])
  return set
}

export const baseName = (name) => String(name || 'image').replace(/\.[^.]+$/, '') || 'image'
