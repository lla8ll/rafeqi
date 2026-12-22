import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Link2, Plus, Pencil, Search, Clock, BookmarkCheck, Star, Folder, FolderPlus,
  Download, Upload, Copy, ExternalLink, Globe, RefreshCw,
} from 'lucide-react'
import {
  Page, Card, Button, Chip, Sheet, Field, Input, Textarea, Select, Empty,
  DeleteButton, Toast, Checkbox, Tabs, cx,
} from '../../components/ui.jsx'
import { useCollection, useStore, uid } from '../../core/storage.js'
import {
  STATUSES, normalizeUrl, domainOf, domainInitial, titleFromUrl, parseTags,
  filterLinks, allTags, summarize, removeFolder, findDuplicate, extractSharedLink,
  extractTitleFromHtml, exportJSON, exportBookmarksHTML, parseImport, mergeImport,
} from './logic.js'

export const NS = 'links'
export const ACCENT = '#7a1f2b'

const STATUS_ICONS = { later: Clock, read: BookmarkCheck, favorite: Star }
const AVATAR_COLORS = ['#7a1f2b', '#d85a10', '#0f766e', '#1d4ed8', '#7c3aed', '#b45309', '#be185d']

function avatarColor(domain) {
  let h = 0
  for (const c of domain) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/**
 * جلب عنوان الصفحة بـ fetch مباشر من متصفح المستخدم إلى الموقع نفسه فقط —
 * بلا خادم وسيط وبلا أي خدمة خارجية. غالبًا يمنعه CORS، وعندها يبقى العنوان
 * اليدوي أو المستنتج من النطاق. لا يُستدعى إلا بضغطة المستخدم أو بتفعيله الخيار.
 */
async function fetchPageTitle(url) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 6000)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { Accept: 'text/html' },
    })
    if (!res.ok || !res.body) return ''
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let html = ''
    while (html.length < 200000) {
      const { done, value } = await reader.read()
      if (done) break
      html += decoder.decode(value, { stream: true })
      if (/<\/title>/i.test(html)) break
    }
    reader.cancel().catch(() => {})
    return extractTitleFromHtml(html)
  } catch {
    return ''
  } finally {
    clearTimeout(timer)
  }
}

// ---------- بطاقة رابط ----------
function LinkCard({ link, folderName, onEdit, onDelete, onStatus, onTag, onCopy }) {
  const domain = domainOf(link.url)
  return (
    <Card className="p-3 mb-2 flex gap-3">
      {/* أيقونة نطاق حرفية محلية — لا جلب favicon خارجي حفاظًا على الخصوصية */}
      <div aria-hidden className="shrink-0 size-11 rounded-2xl grid place-items-center text-white font-extrabold text-lg"
        style={{ background: avatarColor(domain) }}>{domainInitial(link.url)}</div>
      <div className="flex-1 min-w-0">
        <a href={link.url} target="_blank" rel="noopener noreferrer"
          className="font-extrabold leading-snug hover:text-maroon-700 break-words">
          {link.title}<ExternalLink size={13} className="inline ms-1 -mt-0.5 text-ink/40" />
        </a>
        <p className="text-xs text-ink/55 mt-0.5 flex items-center gap-1" dir="ltr" style={{ textAlign: 'right' }}>
          <Globe size={12} className="shrink-0" /><span className="truncate">{domain}</span>
        </p>
        {link.description && <p className="text-sm text-ink/70 mt-1 leading-relaxed">{link.description}</p>}
        <p className="text-xs mt-1.5 flex flex-wrap gap-1">
          {folderName && (
            <span className="rounded-full bg-sand-100 px-2 py-0.5 font-bold text-ink/70 inline-flex items-center gap-1">
              <Folder size={11} />{folderName}
            </span>
          )}
          {(link.tags || []).map((t) => (
            <button key={t} type="button" onClick={() => onTag(t)}
              className="rounded-full bg-maroon-50 text-maroon-700 px-2 py-0.5 font-bold">#{t}</button>
          ))}
        </p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {STATUSES.map((s) => {
            const Icon = STATUS_ICONS[s.id]
            const active = link.status === s.id
            return (
              <Button key={s.id} size="sm" variant={active ? 'primary' : 'soft'}
                aria-label={`تعيين حالة «${link.title}»: ${s.label}`} aria-pressed={active}
                onClick={() => onStatus(link, s.id)}>
                <Icon size={14} />{s.label}
              </Button>
            )
          })}
          <Button size="sm" variant="ghost" onClick={() => onCopy(link)} aria-label={`نسخ رابط ${link.title}`}>
            <Copy size={14} />نسخ
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onEdit(link)} aria-label={`تعديل ${link.title}`}>
            <Pencil size={14} />تعديل
          </Button>
          <DeleteButton label="" onConfirm={() => onDelete(link.id)} />
        </div>
      </div>
    </Card>
  )
}

// ---------- نموذج إضافة/تعديل ----------
const emptyForm = () => ({
  url: '', title: '', description: '', tags: '', folderId: '', newFolder: '', status: 'later',
})

function LinkSheet({ open, initial, folders, items, autoFetch, setAutoFetch, onClose, onSave, notify }) {
  const [f, setF] = useState(emptyForm)
  const [fetching, setFetching] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open) return
    setError('')
    setF(initial
      ? { ...emptyForm(), ...initial, tags: (initial.tags || []).join('، '), folderId: initial.folderId || '' }
      : emptyForm())
  }, [open, initial])

  const normalized = normalizeUrl(f.url)
  const duplicate = normalized ? findDuplicate(items, normalized, initial?.id || null) : null

  const tryFetchTitle = async (url) => {
    const norm = normalizeUrl(url)
    if (!norm || fetching) return
    setFetching(true)
    const title = await fetchPageTitle(norm)
    setFetching(false)
    if (title) { setF((cur) => ({ ...cur, title })); notify('جُلب عنوان الصفحة ✓') }
    else notify('تعذّر جلب العنوان (يمنعه الموقع غالبًا) — اكتبه يدويًا أو اتركه وسيُستنتج من النطاق')
  }

  const save = () => {
    if (!normalized) { setError('رابط غير صالح — يلزم رابط http أو https صحيح'); return }
    if (duplicate) { setError(`هذا الرابط محفوظ أصلًا: «${duplicate.title}»`); return }
    onSave({
      url: normalized,
      title: f.title.trim() || titleFromUrl(normalized),
      description: f.description.trim(),
      tags: parseTags(f.tags),
      folderId: f.folderId || null,
      newFolder: f.newFolder.trim(),
      status: f.status,
    })
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial?.id ? 'تعديل الرابط' : 'رابط جديد'}
      footer={<Button className="w-full" disabled={!f.url.trim()} onClick={save}>حفظ</Button>}>
      <Field label="الرابط" hint="http أو https فقط. يُحفظ على جهازك ولا يُرسل لأي خدمة.">
        <Input dir="ltr" inputMode="url" placeholder="https://example.com/article" value={f.url}
          onChange={(e) => { setF({ ...f, url: e.target.value }); setError('') }}
          onBlur={() => { if (autoFetch && !f.title.trim()) tryFetchTitle(f.url) }} />
      </Field>
      <div className="flex items-center gap-2 mb-3">
        <Button type="button" size="sm" variant="soft" disabled={!normalized || fetching}
          onClick={() => tryFetchTitle(f.url)}>
          <RefreshCw size={14} className={fetching ? 'animate-spin' : ''} />
          {fetching ? 'جارٍ الجلب…' : 'جلب عنوان الصفحة'}
        </Button>
        <span className="text-[11px] text-ink/55 leading-snug">
          اتصال مباشر من متصفحك بالموقع نفسه فقط، بلا خادم وسيط — وغالبًا يمنعه الموقع (CORS).
        </span>
      </div>
      <div className="flex items-center gap-2 mb-3">
        <Checkbox checked={!!autoFetch} onChange={setAutoFetch} label="جلب العنوان تلقائيًا" />
        <span className="text-sm font-bold">جلب العنوان تلقائيًا عند إدخال الرابط</span>
      </div>
      <Field label="العنوان" hint="اتركه فارغًا ليُستنتج من الرابط أو النطاق.">
        <Input placeholder="عنوان المقال أو الصفحة" value={f.title}
          onChange={(e) => setF({ ...f, title: e.target.value })} />
      </Field>
      <Field label="وصف (اختياري)">
        <Textarea placeholder="لماذا حفظته؟ ملخص قصير…" value={f.description}
          onChange={(e) => setF({ ...f, description: e.target.value })} />
      </Field>
      <Field label="وسوم (اختياري)" hint="افصل بينها بفاصلة.">
        <Input placeholder="تقنية، مقالات، للعمل" value={f.tags}
          onChange={(e) => setF({ ...f, tags: e.target.value })} />
      </Field>
      <Field label="المجلد">
        <Select value={f.folderId} onChange={(e) => setF({ ...f, folderId: e.target.value, newFolder: '' })}>
          <option value="">بدون مجلد</option>
          {folders.map((fo) => <option key={fo.id} value={fo.id}>{fo.name}</option>)}
        </Select>
      </Field>
      <Field label="أو مجلد جديد">
        <Input placeholder="اسم مجلد جديد (يُنشأ عند الحفظ)" value={f.newFolder}
          onChange={(e) => setF({ ...f, newFolder: e.target.value, folderId: '' })} />
      </Field>
      <Field label="الحالة">
        <div className="flex gap-1.5 flex-wrap">
          {STATUSES.map((s) => (
            <Chip key={s.id} type="button" active={f.status === s.id}
              onClick={() => setF({ ...f, status: s.id })}>{s.label}</Chip>
          ))}
        </div>
      </Field>
      {duplicate && !error && (
        <p className="text-sm font-bold text-ember-600">تنبيه: هذا الرابط محفوظ أصلًا: «{duplicate.title}»</p>
      )}
      {error && <p className="text-sm font-bold text-red-700" role="alert">{error}</p>}
    </Sheet>
  )
}

// ---------- إدارة المجلدات ----------
function FoldersSheet({ open, folders, items, onClose, onCreate, onDelete }) {
  const [name, setName] = useState('')
  return (
    <Sheet open={open} onClose={onClose} title="مجلدات روابطي">
      <div className="flex gap-2 mb-3">
        <Input placeholder="اسم مجلد جديد" value={name} onChange={(e) => setName(e.target.value)} />
        <Button disabled={!name.trim()} onClick={() => { onCreate(name.trim()); setName('') }}>
          <FolderPlus size={16} />إنشاء
        </Button>
      </div>
      {!folders.length && <p className="text-sm text-ink/55">لا مجلدات بعد — أنشئ أول مجلد لتنظيم روابطك.</p>}
      {folders.map((fo) => (
        <div key={fo.id} className="flex items-center gap-2 py-2 border-b border-sand-200/70">
          <Folder size={17} className="text-maroon-600" />
          <span className="flex-1 font-bold">{fo.name}</span>
          <span className="text-xs text-ink/50">{items.filter((i) => i.folderId === fo.id).length} رابط</span>
          <DeleteButton label="" onConfirm={() => onDelete(fo.id)} />
        </div>
      ))}
      <p className="text-[11px] text-ink/50 mt-3">حذف مجلد لا يحذف روابطه — تعود إلى «بدون مجلد».</p>
    </Sheet>
  )
}

// ---------- معاينة الاستيراد ----------
function ImportSheet({ preview, onClose, onConfirm }) {
  if (!preview) return null
  const { parsed, result } = preview
  return (
    <Sheet open onClose={onClose} title="معاينة الاستيراد"
      footer={(
        <Button className="w-full" disabled={!result.addedCount} onClick={onConfirm}>
          دمج {result.addedCount} رابط جديد
        </Button>
      )}>
      <ul className="text-sm leading-loose">
        <li>روابط صالحة في الملف: <b>{parsed.links.length}</b></li>
        <li>جديدة ستُضاف: <b>{result.addedCount}</b></li>
        <li>مكررة ستُتخطى: <b>{result.duplicates}</b></li>
        {result.invalid > 0 && <li>غير صالحة ستُتخطى: <b>{result.invalid}</b></li>}
        {result.newFolders > 0 && <li>مجلدات جديدة ستُنشأ: <b>{result.newFolders}</b></li>}
      </ul>
      <p className="text-xs text-ink/55 mt-1">الدمج آمن: لا يُحذف ولا يُعدَّل أي رابط موجود.</p>
      {!!result.added.length && (
        <div className="mt-3">
          <p className="text-sm font-extrabold mb-1">أمثلة مما سيُضاف:</p>
          {result.added.slice(0, 10).map((l) => (
            <p key={l.id} className="text-sm text-ink/70 truncate">• {l.title} <span className="text-ink/45">({domainOf(l.url)})</span></p>
          ))}
          {result.added.length > 10 && <p className="text-xs text-ink/50">…و{result.added.length - 10} غيرها</p>}
        </div>
      )}
    </Sheet>
  )
}

// ---------- الصفحة ----------
export default function LinksPage({ module }) {
  const links = useCollection(NS, 'items', [])
  const foldersCol = useCollection(NS, 'folders', [])
  const [autoFetch, setAutoFetch] = useStore(NS, 'autoFetchTitle', false)
  const [params, setParams] = useSearchParams()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [foldersOpen, setFoldersOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [folderFilter, setFolderFilter] = useState(undefined) // undefined=الكل، null=بدون مجلد
  const [preview, setPreview] = useState(null)
  const [toast, setToast] = useState('')
  const fileRef = useRef(null)
  const handledParams = useRef('')

  const summary = useMemo(() => summarize(links.items), [links.items])
  const shown = useMemo(
    () => filterLinks(links.items, { query, status, folderId: folderFilter }),
    [links.items, query, status, folderFilter],
  )
  const tags = useMemo(() => allTags(links.items), [links.items])
  const folderName = (id) => foldersCol.items.find((f) => f.id === id)?.name || null

  // ?new=1 للإضافة السريعة، وبارامترات مشاركة أندرويد (share_target):
  // /links?url=…&title=…&text=… — تُفتح ورقة الحفظ معبّأة ولا يُحفظ شيء إلا بتأكيد المستخدم
  useEffect(() => {
    const key = params.toString()
    if (!key || handledParams.current === key) return
    const shared = extractSharedLink({
      url: params.get('url') || '', title: params.get('title') || '', text: params.get('text') || '',
    })
    if (shared) {
      handledParams.current = key
      setEditing({ ...shared, description: shared.description, tags: [], folderId: null, status: 'later', _shared: true })
      setSheetOpen(true)
      setParams({}, { replace: true })
    } else if (params.get('new')) {
      handledParams.current = key
      setEditing(null)
      setSheetOpen(true)
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const save = (v) => {
    let folderId = v.folderId
    if (v.newFolder) {
      const existing = foldersCol.items.find(
        (f) => f.name.trim().toLowerCase() === v.newFolder.toLowerCase(),
      )
      folderId = existing ? existing.id : foldersCol.add({ name: v.newFolder }).id
    }
    const { newFolder: _drop, ...data } = { ...v, folderId }
    if (editing?.id) { links.update(editing.id, data); setToast('تم الحفظ ✓') }
    else { links.add(data); setToast('حُفظ الرابط ✓') }
    setEditing(null)
  }

  const createFolder = (name) => {
    if (foldersCol.items.some((f) => f.name.trim().toLowerCase() === name.toLowerCase())) {
      setToast('يوجد مجلد بهذا الاسم أصلًا')
      return
    }
    foldersCol.add({ name })
    setToast('أُنشئ المجلد ✓')
  }
  const deleteFolder = (id) => {
    const r = removeFolder(links.items, foldersCol.items, id)
    foldersCol.setItems(r.folders)
    links.setItems(r.items)
    if (folderFilter === id) setFolderFilter(undefined)
    setToast('حُذف المجلد وبقيت روابطه')
  }

  const copy = async (link) => {
    try { await navigator.clipboard.writeText(link.url); setToast('نُسخ الرابط ✓') }
    catch { setToast('تعذّر النسخ من هذا المتصفح') }
  }

  const onImportFile = async (file) => {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { setToast('الملف أكبر من 10MB'); return }
    const parsed = parseImport(await file.text())
    if (parsed.error) { setToast(parsed.error); return }
    let n = 0
    const result = mergeImport(links.items, foldersCol.items, parsed, () => `preview-${++n}`)
    setPreview({ parsed, result })
  }
  const confirmImport = () => {
    const result = mergeImport(links.items, foldersCol.items, preview.parsed, uid)
    const now = new Date().toISOString()
    links.setItems(result.items.map((i) => (i.createdAt ? i : { ...i, createdAt: now, updatedAt: now })))
    foldersCol.setItems(result.folders)
    setPreview(null)
    setToast(`استُورد ${result.addedCount} رابط جديد ✓`)
  }

  return (
    <Page title={module.title} subtitle="روابطك ومقالاتك المحفوظة" icon={Link2} accent={ACCENT}
      actions={(
        <Button size="sm" onClick={() => { setEditing(null); setSheetOpen(true) }}>
          <Plus size={16} />رابط
        </Button>
      )}>
      {!!links.items.length && (
        <>
          <div className="relative mb-3">
            <Search size={17} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <Input className="ps-9" placeholder="ابحث بالعنوان أو الوسم أو النطاق أو الوصف…"
              value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في الروابط" />
          </div>
          <Tabs value={status} onChange={setStatus} tabs={[
            { id: 'all', label: 'الكل', count: summary.total },
            ...STATUSES.map((s) => ({ id: s.id, label: s.id === 'later' ? 'لاحقًا' : s.label, icon: STATUS_ICONS[s.id], count: summary[s.id] })),
          ]} />
          <div className="flex gap-1.5 flex-wrap mb-3">
            <Chip type="button" active={folderFilter === undefined} onClick={() => setFolderFilter(undefined)}>كل المجلدات</Chip>
            <Chip type="button" active={folderFilter === null} onClick={() => setFolderFilter(null)}>بدون مجلد</Chip>
            {foldersCol.items.map((fo) => (
              <Chip key={fo.id} type="button" active={folderFilter === fo.id}
                onClick={() => setFolderFilter(fo.id)}>{fo.name}</Chip>
            ))}
            <Chip type="button" onClick={() => setFoldersOpen(true)}>
              <span className="inline-flex items-center gap-1"><FolderPlus size={14} />المجلدات</span>
            </Chip>
          </div>
          {!!tags.length && (
            <div className="flex gap-1.5 flex-wrap mb-3">
              {tags.slice(0, 12).map(({ tag, count }) => (
                <button key={tag} type="button" onClick={() => setQuery(tag)}
                  className={cx('text-xs font-bold rounded-full px-2 py-1',
                    query === tag ? 'bg-maroon-700 text-white' : 'bg-maroon-50 text-maroon-700')}>
                  #{tag} ({count})
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {!links.items.length && (
        <Empty icon={Link2} title="لا روابط محفوظة بعد"
          text="احفظ رابط مقال أو صفحة بعنوان ووسوم ومجلد، وعلّمه للقراءة لاحقًا أو مقروءًا أو مفضلة. على أندرويد يمكنك مشاركة رابط من أي تطبيق إلى رفيقي بعد تثبيته."
          action={<Button onClick={() => setSheetOpen(true)}><Plus size={16} />احفظ أول رابط</Button>} />
      )}
      {!!links.items.length && !shown.length && (
        <p className="text-sm text-ink/55 mb-2">لا نتائج مطابقة — جرّب كلمة أخرى أو غيّر التصفية.</p>
      )}
      {shown.map((l) => (
        <LinkCard key={l.id} link={l} folderName={folderName(l.folderId)}
          onEdit={(x) => { setEditing(x); setSheetOpen(true) }}
          onDelete={(id) => { links.remove(id); setToast('حُذف الرابط') }}
          onStatus={(x, s) => links.update(x.id, { status: s })}
          onTag={(t) => setQuery(t)}
          onCopy={copy} />
      ))}

      <Card className="p-3 mt-4">
        <p className="font-extrabold text-sm mb-2">تصدير واستيراد</p>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="soft" disabled={!links.items.length}
            onClick={() => download('rafeqi-links.json', exportJSON(links.items, foldersCol.items), 'application/json')}>
            <Download size={14} />تصدير JSON
          </Button>
          <Button size="sm" variant="soft" disabled={!links.items.length}
            onClick={() => download('rafeqi-bookmarks.html', exportBookmarksHTML(links.items, foldersCol.items), 'text/html')}>
            <Download size={14} />إشارات مرجعية HTML
          </Button>
          <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload size={14} />استيراد…
          </Button>
          <input ref={fileRef} type="file" accept=".json,.html,.htm,application/json,text/html" className="hidden"
            aria-label="ملف استيراد الروابط"
            onChange={(e) => { onImportFile(e.target.files?.[0]); e.target.value = '' }} />
        </div>
        <p className="text-[11px] text-ink/50 mt-2 leading-relaxed">
          الاستيراد يقبل JSON من رفيقي وملف إشارات مرجعية HTML من المتصفحات، مع معاينة قبل الدمج ومنع تكرار.
          روابطك محفوظة على جهازك ولا تُرسل لأي خدمة؛ جلب عنوان الصفحة اختياري ويتصل من متصفحك بالموقع نفسه مباشرة فقط.
        </p>
      </Card>

      <LinkSheet open={sheetOpen} initial={editing?.id || editing?._shared ? editing : null}
        folders={foldersCol.items} items={links.items}
        autoFetch={autoFetch} setAutoFetch={setAutoFetch}
        onClose={() => { setSheetOpen(false); setEditing(null) }} onSave={save} notify={setToast} />
      <FoldersSheet open={foldersOpen} folders={foldersCol.items} items={links.items}
        onClose={() => setFoldersOpen(false)} onCreate={createFolder} onDelete={deleteFolder} />
      <ImportSheet preview={preview} onClose={() => setPreview(null)} onConfirm={confirmImport} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function LinksWidget() {
  const links = useCollection(NS, 'items', [])
  const nav = useNavigate()
  const summary = summarize(links.items)
  if (!summary.later) return null
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/links')}>
      <Card className="p-3 border-maroon-100 bg-gradient-to-l from-maroon-50 to-white">
        <p className="font-extrabold flex items-center gap-1.5">
          <Clock size={18} style={{ color: ACCENT }} />
          {summary.later} {summary.later === 1 ? 'رابط' : 'روابط'} للقراءة لاحقًا
        </p>
        {summary.nextLater && (
          <p className="text-xs text-ink/60 mt-0.5 truncate">
            أحدثها: {summary.nextLater.title} ({domainOf(summary.nextLater.url)})
          </p>
        )}
      </Card>
    </button>
  )
}
