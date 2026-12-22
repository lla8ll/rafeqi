// منطق «روابطي» النقي — بلا React وبلا تخزين وبلا شبكة، قابل للاختبار مباشرة.
// الرابط: { id, url, title, description, tags:[], folderId|null,
//           status:'later'|'read'|'favorite', createdAt, updatedAt }
// المجلد: { id, name }
// الخصوصية: لا جلب favicon ولا أي خدمة وسيطة؛ جلب العنوان (اختياري وبضغطة
// المستخدم) يحدث في الواجهة بـ fetch مباشر إلى الموقع نفسه، وهنا فقط تحليل HTML.

export const STATUSES = [
  { id: 'later', label: 'للقراءة لاحقًا' },
  { id: 'read', label: 'مقروء' },
  { id: 'favorite', label: 'مفضلة' },
]
export const statusOf = (id) => STATUSES.find((s) => s.id === id) || STATUSES[0]

// ---------- تطبيع الرابط والتحقق ----------

const TRACKING_PARAMS = /^(utm_\w+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|ref_src|spm)$/i

/**
 * يتحقق من رابط ويطبّعه، أو يعيد null.
 * يقبل http/https فقط (يُكمل https:// إن غاب المخطط)، ويرفض أي مخطط آخر
 * (javascript: وdata: وfile:…) والمسافات وبيانات الاعتماد المضمّنة.
 */
export function normalizeUrl(input) {
  if (typeof input !== 'string') return null
  let s = input.trim()
  if (!s || /\s/.test(s)) return null
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`
  let u
  try { u = new URL(s) } catch { return null }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  if (!u.hostname || !u.hostname.includes('.') && u.hostname !== 'localhost') return null
  if (u.username || u.password) return null
  u.hostname = u.hostname.toLowerCase()
  if ((u.protocol === 'https:' && u.port === '443') || (u.protocol === 'http:' && u.port === '80')) u.port = ''
  if (u.pathname.length > 1 && u.pathname.endsWith('/')) u.pathname = u.pathname.replace(/\/+$/, '')
  return u.toString()
}

export const isValidUrl = (input) => normalizeUrl(input) != null

/**
 * مفتاح منع التكرار: يتجاهل www. وhttp/https والشرطة الأخيرة وبارامترات
 * التتبع وترتيب البارامترات، حتى لا يُحفظ الرابط نفسه مرتين بصور مختلفة.
 */
export function dedupeKey(input) {
  const norm = normalizeUrl(input)
  if (!norm) return null
  const u = new URL(norm)
  const host = u.hostname.replace(/^www\./, '')
  const params = [...u.searchParams.entries()]
    .filter(([k]) => !TRACKING_PARAMS.test(k))
    .sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv))
  const qs = params.length ? `?${new URLSearchParams(params).toString()}` : ''
  const path = u.pathname === '/' ? '' : u.pathname
  return `${host}${u.port ? `:${u.port}` : ''}${path}${qs}${u.hash || ''}`
}

/** النطاق المعروض (بدون www.) أو '' */
export function domainOf(input) {
  const norm = normalizeUrl(input)
  if (!norm) return ''
  return new URL(norm).hostname.replace(/^www\./, '')
}

/** حرف أيقونة النطاق النصية (لا جلب favicon خارجي حفاظًا على الخصوصية) */
export function domainInitial(input) {
  const d = domainOf(input)
  return d ? d[0].toUpperCase() : '؟'
}

/** عنوان احتياطي من الرابط نفسه حين يتعذّر جلب عنوان الصفحة */
export function titleFromUrl(input) {
  const norm = normalizeUrl(input)
  if (!norm) return ''
  const u = new URL(norm)
  const seg = u.pathname.split('/').filter(Boolean).pop()
  if (seg) {
    try {
      const pretty = decodeURIComponent(seg).replace(/[-_]+/g, ' ').replace(/\.(html?|php|aspx?)$/i, '').trim()
      if (pretty && !/^\d+$/.test(pretty)) return pretty
    } catch { /* ترميز تالف: نكتفي بالنطاق */ }
  }
  return domainOf(norm)
}

// ---------- وسوم وتنظيف ----------

export function parseTags(input) {
  const parts = Array.isArray(input) ? input : String(input || '').split(/[,،\n]/)
  const seen = new Set()
  const out = []
  for (const p of parts) {
    const t = String(p || '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 40)
    if (!t || seen.has(t.toLowerCase())) continue
    seen.add(t.toLowerCase())
    out.push(t)
    if (out.length >= 12) break
  }
  return out
}

const cleanText = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** ينظّف رابطًا خامًا (من نموذج أو استيراد) أو يعيد null إن كان رابطه غير صالح */
export function sanitizeLink(raw) {
  if (!raw || typeof raw !== 'object') return null
  const url = normalizeUrl(raw.url ?? raw.href ?? '')
  if (!url) return null
  return {
    url,
    title: cleanText(raw.title, 300) || titleFromUrl(url),
    description: cleanText(raw.description ?? raw.note, 1000),
    tags: parseTags(raw.tags),
    folderId: raw.folderId || null,
    folderName: cleanText(raw.folderName, 80) || null,
    status: STATUSES.some((s) => s.id === raw.status) ? raw.status : 'later',
  }
}

export function sanitizeFolder(raw) {
  const name = cleanText(typeof raw === 'string' ? raw : raw?.name, 80)
  return name ? { id: raw?.id || null, name } : null
}

// ---------- بحث وتصفية وملخص ----------

const normSearch = (s) => String(s || '')
  .toLowerCase()
  .replace(/[ً-ٰٟ]/g, '') // تشكيل
  .replace(/ـ/g, '') // تطويل
  .replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')

/**
 * بحث فوري بالعنوان والوسم والنطاق والوصف والرابط، مع تصفية بالحالة والمجلد.
 * folderId: undefined = الكل، null = بدون مجلد، غير ذلك معرّف مجلد.
 */
export function filterLinks(items, { query = '', status = 'all', folderId = undefined } = {}) {
  const q = normSearch(query.trim())
  return (items || []).filter((it) => {
    if (!it || !normalizeUrl(it.url)) return false
    if (status !== 'all' && it.status !== status) return false
    if (folderId !== undefined && (it.folderId || null) !== folderId) return false
    if (!q) return true
    const hay = normSearch([it.title, it.description, it.url, domainOf(it.url), ...(it.tags || [])].join(' '))
    return q.split(/\s+/).every((w) => hay.includes(w))
  })
}

export function allTags(items) {
  const counts = new Map()
  for (const it of items || []) for (const t of it.tags || []) counts.set(t, (counts.get(t) || 0) + 1)
  return [...counts.entries()].map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ar'))
}

export function summarize(items) {
  const list = (items || []).filter((it) => it && normalizeUrl(it.url))
  return {
    total: list.length,
    later: list.filter((i) => i.status === 'later').length,
    read: list.filter((i) => i.status === 'read').length,
    favorite: list.filter((i) => i.status === 'favorite').length,
    nextLater: list.find((i) => i.status === 'later') || null,
  }
}

/** حذف مجلد لا يحذف روابطه: تعود روابطه إلى «بدون مجلد» */
export function removeFolder(items, folders, folderId) {
  return {
    folders: (folders || []).filter((f) => f.id !== folderId),
    items: (items || []).map((it) => (it.folderId === folderId ? { ...it, folderId: null } : it)),
  }
}

/** هل يوجد رابط آخر بنفس مفتاح التكرار؟ (excludeId عند التعديل) */
export function findDuplicate(items, url, excludeId = null) {
  const key = dedupeKey(url)
  if (!key) return null
  return (items || []).find((it) => it.id !== excludeId && dedupeKey(it.url) === key) || null
}

// ---------- مشاركة أندرويد (share_target) ----------

/**
 * يستخرج رابطًا من بارامترات المشاركة {url,title,text}: بعض التطبيقات ترسل
 * الرابط داخل text مع كلام حوله، وبعضها في url مباشرة.
 */
export function extractSharedLink({ url = '', title = '', text = '' } = {}) {
  const findIn = (s) => {
    const m = String(s || '').match(/https?:\/\/[^\s<>"']+/i)
    return m ? normalizeUrl(m[0].replace(/[)\].,،؛]+$/, '')) : null
  }
  const found = normalizeUrl(String(url || '').trim()) || findIn(text) || findIn(title) || findIn(url)
  if (!found) return null
  const cleanTitle = cleanText(title, 300)
  const cleanTextVal = cleanText(String(text || '').replace(found, '').replace(/https?:\/\/[^\s<>"']+/gi, ''), 1000)
  return {
    url: found,
    title: cleanTitle && !findIn(cleanTitle) ? cleanTitle : titleFromUrl(found),
    description: cleanTextVal && cleanTextVal !== cleanTitle ? cleanTextVal : '',
  }
}

// ---------- عنوان الصفحة من HTML (بعد fetch مباشر اختياري) ----------

export function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

export function extractTitleFromHtml(html) {
  const m = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i)
    || String(html || '').match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i)
    || String(html || '').match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:title["']/i)
  if (!m) return ''
  return cleanText(decodeEntities(m[1].replace(/<[^>]*>/g, ' ')), 300)
}

// ---------- تصدير/استيراد JSON ----------

export function exportJSON(items, folders, now = new Date().toISOString()) {
  return JSON.stringify({
    app: 'rafeqi', section: 'links', version: 1, exportedAt: now,
    folders: (folders || []).map((f) => ({ id: f.id, name: f.name })),
    links: (items || []).filter((i) => normalizeUrl(i.url)).map((i) => ({
      url: i.url, title: i.title, description: i.description || '',
      tags: i.tags || [], folderId: i.folderId || null,
      status: i.status || 'later', createdAt: i.createdAt || null,
    })),
  }, null, 2)
}

/** يحلّل JSON مستوردًا (صيغتنا أو مصفوفة روابط) → {links, folders, invalid} */
export function parseImportJSON(text) {
  let data
  try { data = JSON.parse(text) } catch { return { links: [], folders: [], invalid: 0, error: 'ملف JSON غير صالح' } }
  const rawLinks = Array.isArray(data) ? data : (data?.links || data?.items || [])
  const rawFolders = Array.isArray(data) ? [] : (data?.folders || [])
  if (!Array.isArray(rawLinks)) return { links: [], folders: [], invalid: 0, error: 'لا روابط في الملف' }
  const links = []
  let invalid = 0
  for (const r of rawLinks) {
    const s = sanitizeLink(r)
    if (s) links.push({ ...s, createdAt: r?.createdAt || null })
    else invalid++
  }
  const folders = (Array.isArray(rawFolders) ? rawFolders : []).map(sanitizeFolder).filter(Boolean)
  return { links, folders, invalid, error: links.length ? null : 'لا روابط صالحة في الملف' }
}

// ---------- تصدير/استيراد إشارات مرجعية HTML (Netscape) ----------

const escapeHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function exportBookmarksHTML(items, folders, now = Date.now()) {
  const valid = (items || []).filter((i) => normalizeUrl(i.url))
  const line = (i) => {
    const add = Math.floor((Date.parse(i.createdAt) || now) / 1000)
    const tags = (i.tags || []).length ? ` TAGS="${escapeHtml(i.tags.join(','))}"` : ''
    const desc = i.description ? `\n        <DD>${escapeHtml(i.description)}` : ''
    return `        <DT><A HREF="${escapeHtml(i.url)}" ADD_DATE="${add}"${tags}>${escapeHtml(i.title || titleFromUrl(i.url))}</A>${desc}`
  }
  const parts = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<!-- This is an automatically generated file. It will be read and overwritten. DO NOT EDIT! -->',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>Bookmarks</TITLE>',
    '<H1>Bookmarks</H1>',
    '<DL><p>',
    '    <DT><H3>روابطي — رفيقي</H3>',
    '    <DL><p>',
  ]
  for (const f of folders || []) {
    const inFolder = valid.filter((i) => i.folderId === f.id)
    if (!inFolder.length) continue
    parts.push(`        <DT><H3>${escapeHtml(f.name)}</H3>`, '        <DL><p>',
      ...inFolder.map(line), '        </DL><p>')
  }
  parts.push(...valid.filter((i) => !i.folderId || !(folders || []).some((f) => f.id === i.folderId)).map(line))
  parts.push('    </DL><p>', '</DL><p>', '')
  return parts.join('\n')
}

/**
 * يحلّل ملف إشارات مرجعية HTML بصيغة المتصفحات (Netscape) دون DOM،
 * فيعمل في الاختبارات أيضًا. المجلدات المتداخلة تُسطَّح بأسمائها (آخر مستوى).
 */
export function parseBookmarksHTML(text) {
  const src = String(text || '')
  if (!/<A\s[^>]*HREF=/i.test(src)) {
    return { links: [], folders: [], invalid: 0, error: 'لا إشارات مرجعية في الملف' }
  }
  const token = /<H3[^>]*>([\s\S]*?)<\/H3>|<A\s([^>]*)>([\s\S]*?)<\/A>|<DD>([^\n<]*)|<DL\b[^>]*>|<\/DL>/gi
  const stack = [] // أسماء المجلدات المفتوحة (null للجذر)
  let pendingFolder = undefined // H3 بانتظار DL يليه
  const links = []
  const folderNames = new Set()
  let invalid = 0
  let m
  while ((m = token.exec(src)) !== null) {
    const [whole, h3, aAttrs, aText, dd] = m
    if (h3 !== undefined) {
      pendingFolder = cleanText(decodeEntities(h3.replace(/<[^>]*>/g, ' ')), 80) || null
    } else if (/^<DL/i.test(whole)) {
      stack.push(pendingFolder === undefined ? null : pendingFolder)
      pendingFolder = undefined
    } else if (/^<\/DL>/i.test(whole)) {
      stack.pop()
    } else if (aAttrs !== undefined) {
      const href = aAttrs.match(/HREF\s*=\s*"([^"]*)"/i)?.[1] ?? aAttrs.match(/HREF\s*=\s*'([^']*)'/i)?.[1] ?? ''
      const tagsAttr = aAttrs.match(/TAGS\s*=\s*"([^"]*)"/i)?.[1] || ''
      const addDate = +(aAttrs.match(/ADD_DATE\s*=\s*"?(\d+)"?/i)?.[1] || 0)
      // غلاف تصديرنا نفسه لا يتحول لمجلد عند إعادة الاستيراد
      const folderName = [...stack].reverse().find((n) => n && n !== 'روابطي — رفيقي') || null
      const s = sanitizeLink({
        url: decodeEntities(href),
        title: cleanText(decodeEntities((aText || '').replace(/<[^>]*>/g, ' ')), 300),
        tags: tagsAttr ? tagsAttr.split(',') : [],
        folderName,
      })
      if (s) {
        if (folderName) folderNames.add(folderName)
        links.push({ ...s, createdAt: addDate ? new Date(addDate * 1000).toISOString() : null })
      } else invalid++
    } else if (dd !== undefined && links.length) {
      const desc = cleanText(decodeEntities(dd), 1000)
      if (desc && !links[links.length - 1].description) links[links.length - 1].description = desc
    }
  }
  return {
    links,
    folders: [...folderNames].map((name) => ({ id: null, name })),
    invalid,
    error: links.length ? null : 'لا روابط صالحة في الملف',
  }
}

/** يكتشف صيغة الملف المستورد من محتواه (لا من امتداده فقط) */
export function parseImport(text) {
  const t = String(text || '').trimStart()
  return t.startsWith('{') || t.startsWith('[') ? parseImportJSON(text) : parseBookmarksHTML(text)
}

// ---------- دمج آمن عند الاستيراد ----------

/**
 * يدمج روابط/مجلدات واردة في الموجود دون حذف أو تعديل أي موجود،
 * ويمنع التكرار بالرابط المطبع (داخل الملف نفسه أيضًا). المجلدات تُطابَق
 * بالاسم (غير حساسة لحالة الأحرف) وتُنشأ عند الحاجة فقط إن وصلها رابط جديد.
 * يعيد النتيجة كاملة + إحصاء للمعاينة قبل التأكيد.
 */
export function mergeImport(existingItems, existingFolders, incoming, makeId) {
  let seq = 0
  const id = makeId || (() => `imported-${++seq}`)
  const folders = [...(existingFolders || [])]
  const folderByName = new Map(folders.map((f) => [f.name.trim().toLowerCase(), f]))
  const incomingFolderName = new Map(
    (incoming?.folders || []).filter((f) => f?.id).map((f) => [f.id, f.name]),
  )
  const seen = new Set((existingItems || []).map((i) => dedupeKey(i.url)).filter(Boolean))
  const added = []
  let duplicates = 0
  let newFolders = 0
  for (const raw of incoming?.links || []) {
    const s = sanitizeLink(raw)
    if (!s) continue
    const key = dedupeKey(s.url)
    if (seen.has(key)) { duplicates++; continue }
    seen.add(key)
    const folderName = s.folderName || incomingFolderName.get(s.folderId) || null
    let folderId = null
    if (folderName) {
      const k = folderName.trim().toLowerCase()
      if (!folderByName.has(k)) {
        const f = { id: id(), name: folderName.trim() }
        folders.push(f)
        folderByName.set(k, f)
        newFolders++
      }
      folderId = folderByName.get(k).id
    }
    const { folderName: _drop, ...link } = s
    added.push({ ...link, folderId, id: id(), createdAt: raw.createdAt || null })
  }
  return {
    items: [...added, ...(existingItems || [])],
    folders,
    added,
    addedCount: added.length,
    duplicates,
    invalid: incoming?.invalid || 0,
    newFolders,
  }
}
