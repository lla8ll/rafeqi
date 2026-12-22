import { describe, it, expect } from 'vitest'
import {
  textStats, dedupeLines, sortLines, removeEmptyLines, formatBytes, formatMinutes,
  generatePassword, passwordStrength, passwordPool,
  buildVCard, qrPayloadError,
  gregorianToHijri, hijriToGregorian, hijriMonthDays, shiftHijriMonth,
  fitDimensions, pageLayout, buildPdf, moveItem, imageFileError,
  MAX_IMAGE_BYTES,
} from './logic.js'

describe('عدّاد النصوص', () => {
  it('يحسب كلمات وحروفًا وأسطرًا وزمن قراءة', () => {
    const s = textStats('مرحبا بالعالم\nسطر ثانٍ هنا')
    expect(s.words).toBe(5)
    expect(s.lines).toBe(2)
    expect(s.nonEmptyLines).toBe(2)
    expect(s.chars).toBe([...'مرحبا بالعالم\nسطر ثانٍ هنا'].length)
    expect(s.charsNoSpaces).toBeLessThan(s.chars)
    expect(s.readingMinutes).toBeCloseTo(5 / 200)
  })
  it('نص فارغ = أصفار', () => {
    const s = textStats('')
    expect(s).toMatchObject({ words: 0, chars: 0, lines: 0, readingMinutes: 0 })
  })
  it('formatMinutes بالعربية', () => {
    expect(formatMinutes(0.5)).toContain('ثانية')
    expect(formatMinutes(2)).toBe('2 دقيقة')
    expect(formatMinutes(1.5)).toContain('1 دقيقة')
  })
})

describe('إزالة التكرار والفرز', () => {
  it('يزيل المكرر ويحافظ على أول ظهور', () => {
    const r = dedupeLines('أ\nب\nأ\nج\nب')
    expect(r.text).toBe('أ\nب\nج')
    expect(r.removed).toBe(2)
  })
  it('يتجاهل حالة الأحرف والمسافات افتراضيًا', () => {
    expect(dedupeLines('Hello\n hello \nHELLO').removed).toBe(2)
    expect(dedupeLines('Hello\nhello', { caseSensitive: true }).removed).toBe(0)
  })
  it('فرز تصاعدي وتنازلي بأرقام طبيعية', () => {
    expect(sortLines('ب\nأ\nج')).toBe('أ\nب\nج')
    expect(sortLines('أ\nج\nب', 'desc')).toBe('ج\nب\nأ')
    expect(sortLines('item10\nitem2')).toBe('item2\nitem10')
  })
  it('إزالة الأسطر الفارغة', () => {
    expect(removeEmptyLines('أ\n\n  \nب')).toEqual({ text: 'أ\nب', removed: 2 })
  })
})

describe('كلمات المرور', () => {
  // مصدر عشوائية حتمي للاختبار (LCG) — في الإنتاج crypto.getRandomValues
  const seeded = (seed = 42) => {
    let s = seed
    return (n) => Uint8Array.from({ length: n }, () => { s = (s * 1103515245 + 12345) % 256; return s })
  }
  it('الطول المطلوب ويضم كل المجموعات المختارة', () => {
    const pw = generatePassword({ length: 20 }, seeded())
    expect(pw).toHaveLength(20)
    expect(pw).toMatch(/[a-z]/)
    expect(pw).toMatch(/[A-Z]/)
    expect(pw).toMatch(/[0-9]/)
    expect(pw).toMatch(/[^a-zA-Z0-9]/)
  })
  it('يحترم إيقاف المجموعات واستبعاد الملتبسة', () => {
    const pw = generatePassword(
      { length: 16, upper: false, symbols: false, excludeAmbiguous: true }, seeded(7),
    )
    expect(pw).toMatch(/^[a-z0-9]+$/)
    expect(pw).not.toMatch(/[Il1O0o]/)
  })
  it('يقيّد الطول ويرفض بلا مجموعات', () => {
    expect(generatePassword({ length: 2 }, seeded())).toHaveLength(4)
    expect(generatePassword({ length: 999 }, seeded())).toHaveLength(128)
    expect(() => generatePassword({ lower: false, upper: false, digits: false, symbols: false }, seeded()))
      .toThrow(/مجموعة/)
  })
  it('مقياس القوة بالإنتروبيا', () => {
    expect(passwordStrength('abc').score).toBe(0)
    const strong = passwordStrength(generatePassword({ length: 20 }, seeded()), {})
    expect(strong.bits).toBeGreaterThan(110)
    expect(strong.label).toBe('قوية جدًا')
    expect(passwordPool({ symbols: false }).pool).not.toMatch(/[^a-zA-Z0-9]/)
  })
})

describe('vCard وQR', () => {
  it('يبني vCard 3.0 بهروب صحيح', () => {
    const v = buildVCard({ name: 'عبدالله; عياش', phone: '+966500000000', email: 'a@b.com', org: '3bot' })
    expect(v).toContain('BEGIN:VCARD\r\nVERSION:3.0')
    expect(v).toContain('FN:عبدالله\\; عياش')
    expect(v).toContain('TEL;TYPE=CELL:+966500000000')
    expect(v).toContain('EMAIL:a@b.com')
    expect(v.endsWith('END:VCARD')).toBe(true)
  })
  it('يحذف الحقول الفارغة', () => {
    const v = buildVCard({ name: 'سارة' })
    expect(v).not.toContain('TEL')
    expect(v).not.toContain('EMAIL')
  })
  it('تحقق حمولة QR', () => {
    expect(qrPayloadError('')).toBeTruthy()
    expect(qrPayloadError('https://example.com')).toBeNull()
    expect(qrPayloadError('x'.repeat(2000))).toBeTruthy()
  })
})

describe('تحويل التاريخ', () => {
  it('ميلادي → هجري والعكس (ذهاب وإياب)', () => {
    const h = gregorianToHijri('2026-12-22')
    expect(h).toBeTruthy()
    expect(h.label).toContain('هـ')
    const back = hijriToGregorian(h.y, h.m, h.d)
    expect(back.iso).toBe('2026-12-22')
    expect(back.clamped).toBe(false)
  })
  it('يرفض قيمًا خارج النطاق', () => {
    expect(hijriToGregorian(1447, 13, 1).error).toBeTruthy()
    expect(hijriToGregorian(1447, 1, 31).error).toBeTruthy()
    expect(gregorianToHijri('ليس تاريخًا')).toBeNull()
  })
  it('تقويم الشهر الهجري 29 أو 30 يومًا متسلسلة', () => {
    const h = gregorianToHijri('2026-12-22')
    const days = hijriMonthDays(h.y, h.m)
    expect([29, 30]).toContain(days.length)
    expect(days[0].hijriDay).toBe(1)
    expect(days[days.length - 1].hijriDay).toBe(days.length)
    expect(days.some((d) => d.iso === '2026-12-22')).toBe(true)
    // أيام أسبوع متسلسلة
    for (let i = 1; i < days.length; i++) {
      expect(days[i].weekday).toBe((days[i - 1].weekday + 1) % 7)
    }
  })
  it('إزاحة الشهر عبر حدود السنة', () => {
    expect(shiftHijriMonth(1447, 12, 1)).toEqual({ y: 1448, m: 1 })
    expect(shiftHijriMonth(1447, 1, -1)).toEqual({ y: 1446, m: 12 })
  })
})

describe('مقاسات الصور والصفحات', () => {
  it('تصغير متناسب دون تكبير', () => {
    expect(fitDimensions(4000, 3000, 1000)).toEqual({ width: 1000, height: 750, scale: 0.25 })
    expect(fitDimensions(400, 300, 1000).width).toBe(400)
    expect(fitDimensions(400, 300, 1000, 1000, true).width).toBe(1000)
  })
  it('تخطيط A4 يوسّط ويحتوي، والاتجاه يتبع الصورة', () => {
    const portrait = pageLayout(1000, 2000, 'a4')
    expect(portrait.pageWidth).toBeLessThan(portrait.pageHeight)
    expect(portrait.width).toBeLessThanOrEqual(portrait.pageWidth - 72 + 0.01)
    expect(portrait.x).toBeCloseTo((portrait.pageWidth - portrait.width) / 2)
    const landscape = pageLayout(2000, 1000, 'a4')
    expect(landscape.pageWidth).toBeGreaterThan(landscape.pageHeight)
    const letter = pageLayout(1000, 1000, 'letter')
    expect(Math.max(letter.pageWidth, letter.pageHeight)).toBe(792)
  })
  it('وضع حسب الصورة: الصفحة بأبعاد الصورة', () => {
    const l = pageLayout(800, 600, 'image')
    expect(l).toMatchObject({ pageWidth: 800, pageHeight: 600, x: 0, y: 0, width: 800, height: 600 })
  })
})

describe('بناء PDF يدويًا', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9])
  const page = (w = 800, h = 600) => ({
    jpeg: fakeJpeg, imgWidth: w, imgHeight: h, layout: pageLayout(w, h, 'a4'),
  })
  it('ترويسة وعدد صفحات وبنية xref سليمة', () => {
    const pdf = buildPdf([page(), page(600, 800), page()])
    const text = new TextDecoder('latin1').decode(pdf)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/Count 3')
    expect(text.match(/\/Type \/Page[^s]/g)).toHaveLength(3)
    expect(text.match(/\/DCTDecode/g)).toHaveLength(3)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    // كل إزاحة xref تشير فعلًا إلى بداية كائنها
    const xref = text.slice(text.indexOf('\nxref\n'))
    const entries = [...xref.matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]))
    expect(entries).toHaveLength(2 + 3 * 3)
    entries.forEach((off, i) => {
      expect(text.slice(off, off + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`)
    })
    // startxref يشير إلى xref
    const startxref = Number(text.match(/startxref\n(\d+)/)[1])
    expect(text.slice(startxref, startxref + 4)).toBe('xref')
  })
  it('يرفض بلا صفحات', () => {
    expect(() => buildPdf([])).toThrow()
  })
})

describe('مساعدات', () => {
  it('formatBytes', () => {
    expect(formatBytes(500)).toContain('بايت')
    expect(formatBytes(2048)).toContain('كيلوبايت')
    expect(formatBytes(5 * 1024 * 1024)).toContain('ميجابايت')
  })
  it('moveItem يعيد ترتيبًا دون تعديل الأصل', () => {
    const list = ['أ', 'ب', 'ج']
    expect(moveItem(list, 0, 1)).toEqual(['ب', 'أ', 'ج'])
    expect(moveItem(list, 0, -1)).toEqual(list)
    expect(list).toEqual(['أ', 'ب', 'ج'])
  })
  it('حدود ملف الصورة برسائل عربية', () => {
    expect(imageFileError({ type: 'image/png', size: 1000 })).toBeNull()
    expect(imageFileError({ type: 'application/pdf', size: 1000 })).toContain('ليس صورة')
    expect(imageFileError({ type: 'image/png', size: MAX_IMAGE_BYTES + 1 })).toContain('الحد')
  })
})
