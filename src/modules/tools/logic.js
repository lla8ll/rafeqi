// منطق «أدواتي» النقي — بلا DOM وبلا تخزين، قابل للاختبار.
// كل المعالجة محلية في متصفح المستخدم؛ لا شيء هنا يرسل بيانات لأي خادم.
import { toHijri, fromHijri, HIJRI_MONTHS } from '../../core/hijri.js'

// ---------- حدود واضحة (تظهر للمستخدم في الواجهة) ----------
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024 // 25MB للصورة الواحدة
export const MAX_PDF_IMAGES = 30
export const MAX_PDF_TOTAL_BYTES = 100 * 1024 * 1024 // 100MB مجموع صور PDF
export const MAX_IMAGE_DIMENSION = 12000 // بكسل لأي ضلع
export const MAX_QR_CHARS = 1500
export const MAX_TEXT_CHARS = 500000

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${Math.round(bytes)} بايت`
  const units = ['كيلوبايت', 'ميجابايت', 'جيجابايت']
  let v = bytes / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++ }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`
}

/** رسالة عربية إن تجاوز ملف صورة الحدود، وإلا null */
export function imageFileError(file) {
  if (!file) return 'اختر صورة أولًا'
  if (file.type && !file.type.startsWith('image/')) return 'هذا الملف ليس صورة — اختر ملف صورة (JPG أو PNG أو WebP…)'
  if (file.size > MAX_IMAGE_BYTES) return `الصورة أكبر من الحد (${formatBytes(MAX_IMAGE_BYTES)}) — اختر صورة أصغر`
  if (file.size === 0) return 'الملف فارغ'
  return null
}

// ---------- مقاسات الصور ----------
/** تصغير متناسب داخل صندوق، دون تكبير افتراضيًا */
export function fitDimensions(width, height, maxWidth, maxHeight = Infinity, allowUpscale = false) {
  const w = Math.max(1, Math.round(width) || 1)
  const h = Math.max(1, Math.round(height) || 1)
  const scaleX = maxWidth > 0 ? maxWidth / w : 1
  const scaleY = Number.isFinite(maxHeight) && maxHeight > 0 ? maxHeight / h : 1
  let scale = Math.min(scaleX, scaleY)
  if (!allowUpscale) scale = Math.min(scale, 1)
  if (!Number.isFinite(scale) || scale <= 0) scale = 1
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)), scale }
}

// ---------- عدّاد النصوص ----------
export function textStats(text) {
  const t = String(text ?? '')
  const trimmed = t.trim()
  const words = trimmed ? trimmed.split(/\s+/u).filter(Boolean).length : 0
  const lines = t === '' ? 0 : t.split('\n').length
  const nonEmptyLines = t.split('\n').filter((l) => l.trim() !== '').length
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/u).filter((p) => p.trim()).length : 0
  const sentences = trimmed ? (trimmed.match(/[^.!؟?…]+[.!؟?…]+/gu) || []).length || 1 : 0
  return {
    chars: [...t].length,
    charsNoSpaces: [...t.replace(/\s/gu, '')].length,
    words,
    lines,
    nonEmptyLines,
    paragraphs,
    sentences,
    readingMinutes: words / 200, // متوسط قراءة عربية/عامة تقريبي
    speakingMinutes: words / 130,
  }
}

export function formatMinutes(minutes) {
  if (!minutes || minutes <= 0) return '٠ دقيقة'.replace('٠', '0')
  if (minutes < 1) return `نحو ${Math.max(1, Math.round(minutes * 60))} ثانية`
  const m = Math.floor(minutes)
  const s = Math.round((minutes - m) * 60)
  if (s === 0 || s === 60) return `${s === 60 ? m + 1 : m} دقيقة`
  return `${m} دقيقة و${s} ثانية`
}

/** إزالة الأسطر المكررة مع الحفاظ على أول ظهور وترتيبه */
export function dedupeLines(text, { trim = true, caseSensitive = false } = {}) {
  const lines = String(text ?? '').split('\n')
  const seen = new Set()
  const kept = []
  let removed = 0
  for (const line of lines) {
    let key = trim ? line.trim() : line
    if (!caseSensitive) key = key.toLocaleLowerCase('ar')
    // الأسطر الفارغة المتكررة تُختصر إلى سطر فارغ واحد
    if (seen.has(key)) { removed++; continue }
    seen.add(key)
    kept.push(trim ? line.trimEnd() : line)
  }
  return { text: kept.join('\n'), removed, kept: kept.length }
}

export function sortLines(text, direction = 'asc') {
  const lines = String(text ?? '').split('\n')
  const collator = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' })
  const sorted = [...lines].sort((a, b) => collator.compare(a.trim(), b.trim()))
  if (direction === 'desc') sorted.reverse()
  return sorted.join('\n')
}

export function removeEmptyLines(text) {
  const lines = String(text ?? '').split('\n')
  const kept = lines.filter((l) => l.trim() !== '')
  return { text: kept.join('\n'), removed: lines.length - kept.length }
}

// ---------- كلمات المرور ----------
export const PASSWORD_GROUPS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?~',
}
const AMBIGUOUS = /[Il1O0o|`'"]/g

export function passwordPool(options = {}) {
  const { lower = true, upper = true, digits = true, symbols = true, excludeAmbiguous = false } = options
  const groups = []
  if (lower) groups.push(PASSWORD_GROUPS.lower)
  if (upper) groups.push(PASSWORD_GROUPS.upper)
  if (digits) groups.push(PASSWORD_GROUPS.digits)
  if (symbols) groups.push(PASSWORD_GROUPS.symbols)
  const cleaned = groups.map((g) => (excludeAmbiguous ? g.replace(AMBIGUOUS, '') : g)).filter(Boolean)
  return { groups: cleaned, pool: cleaned.join('') }
}

/**
 * توليد كلمة مرور بـ crypto.getRandomValues (قابل لحقن مصدر عشوائية للاختبار).
 * تضمن حرفًا واحدًا على الأقل من كل مجموعة مختارة، ثم تخلط المواضع.
 * لا تُحفظ أبدًا — المسؤولية على الواجهة ألا تخزّن الناتج.
 */
export function generatePassword(options = {}, randomBytes) {
  const length = Math.min(128, Math.max(4, Math.round(options.length) || 20))
  const { groups, pool } = passwordPool(options)
  if (!pool) throw new Error('اختر مجموعة أحرف واحدة على الأقل')
  const rand = randomBytes || ((n) => crypto.getRandomValues(new Uint8Array(n)))
  // اختيار منتظم دون انحياز modulo عبر رفض القيم فوق حد مضاعف
  const pick = (str) => {
    const limit = 256 - (256 % str.length)
    for (;;) {
      const [b] = rand(1)
      if (b < limit) return str[b % str.length]
    }
  }
  const chars = groups.slice(0, length).map((g) => pick(g))
  while (chars.length < length) chars.push(pick(pool))
  // خلط Fisher–Yates بنفس المصدر الآمن
  for (let i = chars.length - 1; i > 0; i--) {
    const limit = 256 - (256 % (i + 1))
    let b
    do { [b] = rand(1) } while (b >= limit)
    const j = b % (i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

export function passwordStrength(password, options) {
  const pw = String(password ?? '')
  let poolSize
  if (options) {
    poolSize = passwordPool(options).pool.length
  } else {
    poolSize = 0
    if (/[a-z]/.test(pw)) poolSize += 26
    if (/[A-Z]/.test(pw)) poolSize += 26
    if (/[0-9]/.test(pw)) poolSize += 10
    if (/[^a-zA-Z0-9]/.test(pw)) poolSize += PASSWORD_GROUPS.symbols.length
  }
  const bits = poolSize > 1 ? Math.round(pw.length * Math.log2(poolSize)) : 0
  const score = bits >= 110 ? 4 : bits >= 80 ? 3 : bits >= 60 ? 2 : bits >= 40 ? 1 : 0
  const labels = ['ضعيفة جدًا', 'ضعيفة', 'متوسطة', 'قوية', 'قوية جدًا']
  return { bits, score, label: labels[score], poolSize }
}

// ---------- QR / vCard ----------
const vcardEscape = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')

/** بناء vCard 3.0 من بيانات اتصال — يُضمَّن في QR محليًا */
export function buildVCard({ name = '', phone = '', email = '', org = '', url = '', note = '' } = {}) {
  const clean = (v) => String(v ?? '').trim()
  const lines = ['BEGIN:VCARD', 'VERSION:3.0']
  if (clean(name)) {
    lines.push(`FN:${vcardEscape(clean(name))}`)
    lines.push(`N:${vcardEscape(clean(name))};;;;`)
  }
  if (clean(phone)) lines.push(`TEL;TYPE=CELL:${vcardEscape(clean(phone))}`)
  if (clean(email)) lines.push(`EMAIL:${vcardEscape(clean(email))}`)
  if (clean(org)) lines.push(`ORG:${vcardEscape(clean(org))}`)
  if (clean(url)) lines.push(`URL:${vcardEscape(clean(url))}`)
  if (clean(note)) lines.push(`NOTE:${vcardEscape(clean(note))}`)
  lines.push('END:VCARD')
  return lines.join('\r\n')
}

export function qrPayloadError(payload) {
  const p = String(payload ?? '')
  if (!p.trim()) return 'اكتب نصًا أو رابطًا أولًا'
  if ([...p].length > MAX_QR_CHARS) return `المحتوى طويل على رمز QR (الحد ${MAX_QR_CHARS} حرف) — قصّره`
  return null
}

// ---------- التاريخ الهجري/الميلادي ----------
export { HIJRI_MONTHS }
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/

export function gregorianToHijri(iso) {
  if (!ISO_RE.test(String(iso ?? ''))) return null
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return null
  const h = toHijri(iso)
  return { ...h, label: `${h.d} ${HIJRI_MONTHS[h.m - 1]} ${h.y} هـ` }
}

export function hijriToGregorian(y, m, d) {
  const yy = Math.round(Number(y)); const mm = Math.round(Number(m)); const dd = Math.round(Number(d))
  if (!(yy >= 1 && yy <= 2000)) return { error: 'السنة الهجرية يجب أن تكون بين 1 و2000' }
  if (!(mm >= 1 && mm <= 12)) return { error: 'الشهر الهجري بين 1 و12' }
  if (!(dd >= 1 && dd <= 30)) return { error: 'اليوم الهجري بين 1 و30' }
  const iso = fromHijri(yy, mm, dd)
  if (!iso) return { error: 'تعذّر تحويل هذا التاريخ' }
  const back = toHijri(iso)
  const clamped = back.d !== dd // يوم 30 في شهر من 29
  return { iso, clamped, hijri: back }
}

/** أيام شهر هجري: [{ hijriDay, iso, gregDay, gregMonth, weekday }] weekday: 0=الأحد */
export function hijriMonthDays(y, m) {
  const yy = Math.round(Number(y)); const mm = Math.round(Number(m))
  if (!(yy >= 1) || !(mm >= 1 && mm <= 12)) return []
  const firstIso = fromHijri(yy, mm, 1)
  if (!firstIso) return []
  const days = []
  const base = new Date(`${firstIso}T12:00:00`)
  for (let i = 0; i < 31; i++) {
    const cur = new Date(base.getTime() + i * 86400000)
    const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`
    const h = toHijri(iso)
    if (h.y !== yy || h.m !== mm) break
    days.push({ hijriDay: h.d, iso, gregDay: cur.getDate(), gregMonth: cur.getMonth() + 1, weekday: cur.getDay() })
  }
  return days
}

export function shiftHijriMonth(y, m, delta) {
  const total = (Math.round(y) * 12 + (Math.round(m) - 1)) + delta
  return { y: Math.floor(total / 12), m: ((total % 12) + 12) % 12 + 1 }
}

// ---------- PDF يدوي (تضمين JPEG دون مكتبة) ----------
export const PAGE_SIZES = {
  a4: { label: 'A4', width: 595.28, height: 841.89 },
  letter: { label: 'Letter', width: 612, height: 792 },
  image: { label: 'حسب الصورة' },
}

/**
 * تخطيط صفحة: أبعاد الصفحة بالنقاط وموضع الصورة داخلها (احتواء متناسب، توسيط).
 * لوضع «حسب الصورة» الصفحة بأبعاد الصورة نفسها (مصغّرة إن تجاوزت 2000 نقطة).
 */
export function pageLayout(imgWidth, imgHeight, pageSize = 'a4', margin = 36) {
  const iw = Math.max(1, imgWidth); const ih = Math.max(1, imgHeight)
  if (pageSize === 'image') {
    const { width, height } = fitDimensions(iw, ih, 2000, 2000)
    return { pageWidth: width, pageHeight: height, x: 0, y: 0, width, height }
  }
  const size = PAGE_SIZES[pageSize] || PAGE_SIZES.a4
  // اتجاه الصفحة يتبع اتجاه الصورة حتى لا تُهدر المساحة
  const landscape = iw > ih
  const pageWidth = landscape ? size.height : size.width
  const pageHeight = landscape ? size.width : size.height
  const availW = Math.max(1, pageWidth - margin * 2)
  const availH = Math.max(1, pageHeight - margin * 2)
  const fit = fitDimensions(iw, ih, availW, availH, true)
  // fitDimensions يقرّب لبكسل؛ للنقاط نعيد الحساب بدقة عشرية
  const scale = Math.min(availW / iw, availH / ih)
  const width = iw * scale
  const height = ih * scale
  void fit
  return {
    pageWidth, pageHeight,
    x: (pageWidth - width) / 2,
    y: (pageHeight - height) / 2,
    width, height,
  }
}

const enc = new TextEncoder()
const num = (n) => (Math.round(n * 100) / 100).toString()

/**
 * بناء PDF من صفحات JPEG: [{ jpeg: Uint8Array, imgWidth, imgHeight, layout }]
 * بنية قياسية: Catalog/Pages/Page+Content+Image XObject لكل صفحة + xref دقيق.
 */
export function buildPdf(pages) {
  if (!Array.isArray(pages) || pages.length === 0) throw new Error('لا توجد صفحات لبناء PDF')
  const chunks = []
  const offsets = []
  let length = 0
  const push = (data) => {
    const bytes = typeof data === 'string' ? enc.encode(data) : data
    chunks.push(bytes)
    length += bytes.length
  }
  const obj = (id, body) => {
    offsets[id] = length
    push(`${id} 0 obj\n`)
    if (typeof body === 'function') body()
    else push(body)
    push('\nendobj\n')
  }

  // ترقيم الكائنات: 1 Catalog، 2 Pages، ثم لكل صفحة: Page, Content, Image
  const pageObjId = (i) => 3 + i * 3
  const totalObjects = 2 + pages.length * 3

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageObjId(i)} 0 R`).join(' ')}] >>`)
  pages.forEach((page, i) => {
    const { layout } = page
    const contentId = pageObjId(i) + 1
    const imageId = pageObjId(i) + 2
    obj(pageObjId(i),
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(layout.pageWidth)} ${num(layout.pageHeight)}] `
      + `/Resources << /XObject << /Im${i} ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`)
    // أصل إحداثيات PDF أسفل اليسار؛ layout.y محسوب من الأسفل كذلك (توسيط متماثل)
    const stream = `q\n${num(layout.width)} 0 0 ${num(layout.height)} ${num(layout.x)} ${num(layout.y)} cm\n/Im${i} Do\nQ`
    obj(contentId, () => {
      push(`<< /Length ${enc.encode(stream).length} >>\nstream\n${stream}\nendstream`)
    })
    obj(imageId, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${Math.round(page.imgWidth)} /Height ${Math.round(page.imgHeight)} `
        + `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`)
      push(page.jpeg)
      push('\nendstream')
    })
  })

  const xrefAt = length
  push(`xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`)
  for (let id = 1; id <= totalObjects; id++) {
    push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  }
  push(`trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`)

  const out = new Uint8Array(length)
  let pos = 0
  for (const c of chunks) { out.set(c, pos); pos += c.length }
  return out
}

/** نقل عنصر داخل قائمة (لترتيب صور PDF) — يعيد مصفوفة جديدة */
export function moveItem(list, index, delta) {
  const arr = [...list]
  const target = index + delta
  if (index < 0 || index >= arr.length || target < 0 || target >= arr.length) return arr
  ;[arr[index], arr[target]] = [arr[target], arr[index]]
  return arr
}
