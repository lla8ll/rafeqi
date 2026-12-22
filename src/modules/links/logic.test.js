import { describe, it, expect } from 'vitest'
import {
  normalizeUrl, dedupeKey, domainOf, domainInitial, titleFromUrl, parseTags,
  sanitizeLink, filterLinks, allTags, summarize, removeFolder, findDuplicate,
  extractSharedLink, extractTitleFromHtml, exportJSON, parseImportJSON,
  exportBookmarksHTML, parseBookmarksHTML, parseImport, mergeImport,
} from './logic.js'

const item = (over = {}) => ({
  id: '1', url: 'https://example.com/a', title: 'مقال', description: '',
  tags: [], folderId: null, status: 'later', ...over,
})

describe('normalizeUrl', () => {
  it('يكمل https ويطبّع المضيف والمنفذ الافتراضي والشرطة الأخيرة', () => {
    expect(normalizeUrl('Example.COM/Path/')).toBe('https://example.com/Path')
    expect(normalizeUrl('https://example.com:443/a')).toBe('https://example.com/a')
    expect(normalizeUrl('http://example.com:80/a')).toBe('http://example.com/a')
    expect(normalizeUrl('https://example.com')).toBe('https://example.com/')
  })
  it('يرفض المخططات غير http/https والمسافات والاعتماد المضمّن', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd',
      'ftp://example.com', 'https://exa mple.com', 'https://user:pass@example.com/',
      '', '  ', null, 42, 'https://nodot']) {
      expect(normalizeUrl(bad)).toBeNull()
    }
  })
})

describe('dedupeKey ومنع التكرار', () => {
  it('يتجاهل www وhttp/https والتتبع وترتيب البارامترات', () => {
    const a = dedupeKey('http://www.example.com/a/?utm_source=x&b=2&a=1')
    const b = dedupeKey('https://example.com/a?a=1&b=2&fbclid=zzz')
    expect(a).toBe(b)
    expect(dedupeKey('https://example.com/b')).not.toBe(b)
  })
  it('findDuplicate يستثني العنصر نفسه عند التعديل', () => {
    const items = [item()]
    expect(findDuplicate(items, 'https://www.example.com/a?utm_medium=m')?.id).toBe('1')
    expect(findDuplicate(items, 'https://example.com/a', '1')).toBeNull()
    expect(findDuplicate(items, 'https://example.com/other')).toBeNull()
  })
})

describe('نطاق وعنوان احتياطي ووسوم', () => {
  it('domainOf وdomainInitial وtitleFromUrl', () => {
    expect(domainOf('https://www.bbc.com/news')).toBe('bbc.com')
    expect(domainInitial('https://www.bbc.com/news')).toBe('B')
    expect(titleFromUrl('https://example.com/blog/my-great-post.html')).toBe('my great post')
    expect(titleFromUrl('https://example.com/123')).toBe('example.com')
    expect(titleFromUrl('https://example.com/')).toBe('example.com')
  })
  it('parseTags ينظّف ويزيل التكرار', () => {
    expect(parseTags('#تقنية, مقالات، تقنية')).toEqual(['تقنية', 'مقالات'])
    expect(parseTags([' a ', 'A', ''])).toEqual(['a'])
  })
  it('sanitizeLink يرفض الرابط غير الصالح ويصلح الحالة', () => {
    expect(sanitizeLink({ url: 'javascript:x' })).toBeNull()
    expect(sanitizeLink({ url: 'example.com', status: 'bogus' }).status).toBe('later')
    expect(sanitizeLink({ url: 'example.com' }).title).toBe('example.com')
  })
})

describe('بحث وتصفية وملخص', () => {
  const items = [
    item({ id: '1', title: 'مقال عن الذكاء', tags: ['تقنية'], status: 'later', folderId: 'f1' }),
    item({ id: '2', url: 'https://news.site/x', title: 'خبر', description: 'وصف مهم', status: 'read' }),
    item({ id: '3', url: 'https://blog.dev/y', title: 'تدوينة', tags: ['برمجة'], status: 'favorite' }),
  ]
  it('يبحث بالعنوان والوسم والنطاق والوصف', () => {
    expect(filterLinks(items, { query: 'ذكاء' }).map((i) => i.id)).toEqual(['1'])
    expect(filterLinks(items, { query: 'تقنيه' }).map((i) => i.id)).toEqual(['1']) // ة/ه
    expect(filterLinks(items, { query: 'news.site' }).map((i) => i.id)).toEqual(['2'])
    expect(filterLinks(items, { query: 'مهم' }).map((i) => i.id)).toEqual(['2'])
    expect(filterLinks(items, { query: 'برمجة تدوينة' }).map((i) => i.id)).toEqual(['3'])
  })
  it('يصفي بالحالة والمجلد (null = بدون مجلد)', () => {
    expect(filterLinks(items, { status: 'favorite' }).map((i) => i.id)).toEqual(['3'])
    expect(filterLinks(items, { folderId: 'f1' }).map((i) => i.id)).toEqual(['1'])
    expect(filterLinks(items, { folderId: null }).map((i) => i.id)).toEqual(['2', '3'])
  })
  it('allTags وsummarize', () => {
    expect(allTags(items)).toEqual([{ tag: 'برمجة', count: 1 }, { tag: 'تقنية', count: 1 }].sort((a, b) => a.tag.localeCompare(b.tag, 'ar')))
    const s = summarize(items)
    expect(s).toMatchObject({ total: 3, later: 1, read: 1, favorite: 1 })
    expect(s.nextLater.id).toBe('1')
    expect(summarize([]).nextLater).toBeNull()
  })
  it('حذف مجلد لا يحذف روابطه', () => {
    const r = removeFolder(items, [{ id: 'f1', name: 'قراءة' }], 'f1')
    expect(r.folders).toEqual([])
    expect(r.items).toHaveLength(3)
    expect(r.items[0].folderId).toBeNull()
  })
})

describe('مشاركة أندرويد وعنوان HTML', () => {
  it('يستخرج الرابط من url أو من داخل text', () => {
    expect(extractSharedLink({ url: 'https://a.com/x', title: 'عنوان' }))
      .toMatchObject({ url: 'https://a.com/x', title: 'عنوان' })
    const fromText = extractSharedLink({ text: 'شاهد هذا https://b.com/y?z=1 رائع', title: '' })
    expect(fromText.url).toBe('https://b.com/y?z=1')
    expect(fromText.description).toContain('شاهد هذا')
    expect(extractSharedLink({ text: 'لا رابط هنا' })).toBeNull()
    expect(extractSharedLink({ url: 'javascript:alert(1)' })).toBeNull()
  })
  it('extractTitleFromHtml يفك الكيانات ويرجع og:title', () => {
    expect(extractTitleFromHtml('<html><head><title>أ &amp; ب</title></head>')).toBe('أ & ب')
    expect(extractTitleFromHtml('<meta property="og:title" content="عنوان &quot;جميل&quot;">')).toBe('عنوان "جميل"')
    expect(extractTitleFromHtml('<p>لا عنوان</p>')).toBe('')
  })
})

describe('تصدير/استيراد JSON', () => {
  const folders = [{ id: 'f1', name: 'قراءة' }]
  const items = [item({ folderId: 'f1', tags: ['تقنية'], description: 'وصف' })]
  it('جولة كاملة تصدير ثم تحليل', () => {
    const parsed = parseImportJSON(exportJSON(items, folders))
    expect(parsed.error).toBeNull()
    expect(parsed.folders).toEqual([{ id: 'f1', name: 'قراءة' }])
    expect(parsed.links[0]).toMatchObject({ url: 'https://example.com/a', title: 'مقال', tags: ['تقنية'] })
  })
  it('يرفض التالف ويعدّ غير الصالح', () => {
    expect(parseImportJSON('{oops').error).toBeTruthy()
    const p = parseImportJSON(JSON.stringify([{ url: 'javascript:x' }, { url: 'a.com' }]))
    expect(p.invalid).toBe(1)
    expect(p.links).toHaveLength(1)
  })
})

describe('إشارات مرجعية HTML (Netscape)', () => {
  const folders = [{ id: 'f1', name: 'قراءة & بحث' }]
  const items = [
    item({ id: '1', folderId: 'f1', title: 'مقال <مهم>', tags: ['تقنية'], description: 'وصف المقال' }),
    item({ id: '2', url: 'https://other.com/', title: 'آخر' }),
  ]
  it('تصدير بصيغة المتصفحات مع هروب HTML، وإعادة استيراد تحفظ المجلد والوسوم والوصف', () => {
    const html = exportBookmarksHTML(items, folders)
    expect(html).toContain('<!DOCTYPE NETSCAPE-Bookmark-file-1>')
    expect(html).toContain('مقال &lt;مهم&gt;')
    const parsed = parseBookmarksHTML(html)
    expect(parsed.error).toBeNull()
    expect(parsed.links).toHaveLength(2)
    expect(parsed.links[0]).toMatchObject({
      title: 'مقال <مهم>', folderName: 'قراءة & بحث', tags: ['تقنية'], description: 'وصف المقال',
    })
    expect(parsed.links[1].folderName).toBeNull() // غلاف «روابطي» لا يصبح مجلدًا
  })
  it('يحلّل ملف متصفح نموذجي بمجلدات متداخلة ويعدّ غير الصالح', () => {
    const html = `<DL><p>
      <DT><H3>Bookmarks Bar</H3><DL><p>
        <DT><H3>Tech</H3><DL><p>
          <DT><A HREF="https://dev.to/x" ADD_DATE="1700000000">Dev &amp; Co</A>
          <DT><A HREF="javascript:bad()">Bad</A>
        </DL><p>
        <DT><A HREF="https://root.com/">Root</A>
      </DL><p></DL><p>`
    const p = parseBookmarksHTML(html)
    expect(p.invalid).toBe(1)
    expect(p.links.map((l) => [l.title, l.folderName])).toEqual([
      ['Dev & Co', 'Tech'], ['Root', 'Bookmarks Bar'],
    ])
    expect(p.links[0].createdAt).toBe(new Date(1700000000 * 1000).toISOString())
  })
  it('parseImport يكتشف الصيغة من المحتوى', () => {
    expect(parseImport('[{"url":"a.com"}]').links).toHaveLength(1)
    expect(parseImport(exportBookmarksHTML(items, folders)).links).toHaveLength(2)
    expect(parseImport('نص عادي').error).toBeTruthy()
  })
})

describe('mergeImport — دمج آمن', () => {
  it('يضيف الجديد فقط، يمنع التكرار، يطابق المجلد بالاسم وينشئ الناقص', () => {
    let n = 0
    const existing = [item({ id: 'e1', folderId: 'f1' })]
    const folders = [{ id: 'f1', name: 'قراءة' }]
    const incoming = parseImportJSON(JSON.stringify({
      folders: [{ id: 'x1', name: 'قراءة' }, { id: 'x2', name: 'جديد' }],
      links: [
        { url: 'https://www.example.com/a?utm_source=z', title: 'مكرر' },
        { url: 'https://new.com/1', title: 'جديد 1', folderId: 'x1' },
        { url: 'https://new.com/2', title: 'جديد 2', folderId: 'x2' },
        { url: 'https://new.com/1/', title: 'مكرر داخل الملف' },
      ],
    }))
    const r = mergeImport(existing, folders, incoming, () => `id-${++n}`)
    expect(r.addedCount).toBe(2)
    expect(r.duplicates).toBe(2)
    expect(r.newFolders).toBe(1)
    expect(r.items).toHaveLength(3)
    expect(r.items.find((i) => i.title === 'جديد 1').folderId).toBe('f1') // طوبق بالاسم
    expect(r.folders.map((f) => f.name)).toEqual(['قراءة', 'جديد'])
    expect(existing).toHaveLength(1) // لم يُمسّ الموجود
  })
})
