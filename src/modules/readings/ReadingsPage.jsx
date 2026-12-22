import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  BookOpen, BookCheck, Bookmark, Pause, Play, Plus, Pencil, Search,
  Copy, Quote, Target, Check,
} from 'lucide-react'
import {
  Page, Card, Button, Chip, Sheet, Field, Input, Textarea, Select, Empty,
  DeleteButton, Toast, Tabs, Stars, PhotoPicker, BlobImage, cx,
} from '../../components/ui.jsx'
import { useCollection, useStore, saveBlob, deleteBlob, compressImage, uid } from '../../core/storage.js'
import { todayISO, fmtShortDate } from '../../core/format.js'
import {
  STATUSES, statusOf, normalizeBook, progressOf, applyProgress, finishBook, applyStatus,
  filterBooks, summarizeBooks, currentBook,
  normalizeQuote, filterQuotes, quoteCopyText,
  normalizeGoal, yearSummary, goalProgress,
} from './logic.js'

export const NS = 'readings'
export const ACCENT = '#7a1f2b'

const STATUS_ICONS = { reading: BookOpen, finished: BookCheck, want: Bookmark, paused: Pause }

function ProgressBar({ percent }) {
  if (percent == null) return null
  return (
    <div className="h-2 rounded-full bg-sand-200 overflow-hidden" role="progressbar"
      aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`التقدم ${percent}٪`}>
      <div className="h-full rounded-full bg-ember-500 transition-all" style={{ width: `${percent}%` }} />
    </div>
  )
}

function progressText(book) {
  const p = progressOf(book)
  if (p.total) return `صفحة ${p.current} من ${p.total} · ${p.percent}٪`
  if (p.current) return `وصلت إلى صفحة ${p.current}`
  return 'لم تبدأ بعد'
}

// ---------- بطاقة كتاب ----------
function BookCard({ book, quotesCount, onEdit, onDelete, onProgress, onFinish, onStatus, onQuote }) {
  const p = progressOf(book)
  const StatusIcon = STATUS_ICONS[book.status] || Bookmark
  return (
    <Card className="p-3 mb-2 flex gap-3">
      <div className="shrink-0 w-16 h-24 rounded-xl overflow-hidden bg-maroon-50 border border-sand-200 grid place-items-center">
        <BlobImage id={book.coverId} alt={`غلاف ${book.title}`} className="size-full object-cover"
          fallback={<BookOpen size={26} className="text-maroon-300" />} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-extrabold leading-snug break-words">{book.title}</p>
        {book.author && <p className="text-sm text-ink/60">{book.author}</p>}
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded-full bg-maroon-50 text-maroon-700 px-2 py-0.5 font-bold inline-flex items-center gap-1">
            <StatusIcon size={11} />{statusOf(book.status).label}
          </span>
          {book.startedAt && <span className="text-ink/50">بدأت {fmtShortDate(book.startedAt)}</span>}
          {book.status === 'finished' && book.finishedAt && (
            <span className="text-ink/50">· أنهيت {fmtShortDate(book.finishedAt)}</span>
          )}
          {!!quotesCount && <span className="text-ink/50">· {quotesCount} اقتباس</span>}
        </p>
        <div className="mt-2">
          <ProgressBar percent={p.percent} />
          <p className="text-xs font-bold text-ink/70 mt-1">{progressText(book)}
            {p.remaining > 0 && book.status === 'reading' ? ` · باقي ${p.remaining} صفحة` : ''}
          </p>
        </div>
        {book.rating > 0 && <div className="mt-1"><Stars value={book.rating} size={15} /></div>}
        {book.review && <p className="text-sm text-ink/70 mt-1 leading-relaxed">{book.review}</p>}
        <div className="flex flex-wrap gap-1.5 mt-2">
          {book.status === 'reading' && (
            <>
              <Button size="sm" variant="soft" onClick={() => onProgress(book)}
                aria-label={`تحديث تقدم ${book.title}`}>
                <BookOpen size={14} />تحديث التقدم
              </Button>
              <Button size="sm" variant="soft" onClick={() => onFinish(book)}
                aria-label={`إنهاء ${book.title}`}>
                <Check size={14} />أنهيته
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onStatus(book, 'paused')}
                aria-label={`إيقاف ${book.title} مؤقتًا`}>
                <Pause size={14} />توقفت
              </Button>
            </>
          )}
          {(book.status === 'want' || book.status === 'paused') && (
            <Button size="sm" variant="soft" onClick={() => onStatus(book, 'reading')}
              aria-label={`${book.status === 'want' ? 'بدء' : 'استئناف'} قراءة ${book.title}`}>
              <Play size={14} />{book.status === 'want' ? 'ابدأ القراءة' : 'استأنف'}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => onQuote(book)}
            aria-label={`إضافة اقتباس من ${book.title}`}>
            <Quote size={14} />اقتباس
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onEdit(book)} aria-label={`تعديل ${book.title}`}>
            <Pencil size={14} />تعديل
          </Button>
          <DeleteButton label="" onConfirm={() => onDelete(book)} />
        </div>
      </div>
    </Card>
  )
}

// ---------- نموذج كتاب ----------
const emptyBookForm = () => ({
  title: '', author: '', coverId: null, totalPages: '', currentPage: '',
  status: 'want', startedAt: '', finishedAt: '', rating: 0, review: '',
})

function BookSheet({ open, initial, onClose, onSave, notify }) {
  const [f, setF] = useState(emptyBookForm)
  const [error, setError] = useState('')
  const pickedRef = useRef([]) // أغلفة رُفعت في هذه الجلسة ولم تُحفظ بعد
  useEffect(() => {
    if (!open) return
    setError('')
    pickedRef.current = []
    setF(initial
      ? { ...emptyBookForm(), ...initial, totalPages: initial.totalPages ?? '', currentPage: initial.currentPage || '' }
      : emptyBookForm())
  }, [open, initial])

  const set = (patch) => setF((cur) => ({ ...cur, ...patch }))

  const onCover = async (file) => {
    try {
      // صورة محلية مضغوطة في IndexedDB — لا رفع لخادم، وتدخل النسخة الاحتياطية
      const id = `readings-${uid()}`
      await saveBlob(id, await compressImage(file, 900))
      pickedRef.current.push(id)
      set({ coverId: id })
    } catch {
      notify('تعذّرت إضافة الصورة — جرّب صورة أصغر')
    }
  }

  const close = () => {
    // تنظيف أغلفة رُفعت ثم أُلغي الحفظ حتى لا تبقى يتيمة في التخزين
    for (const id of pickedRef.current) if (id !== initial?.coverId) deleteBlob(id).catch(() => {})
    pickedRef.current = []
    onClose()
  }

  const save = () => {
    const data = normalizeBook(f, todayISO())
    if (!data) { setError('عنوان الكتاب لازم'); return }
    pickedRef.current = pickedRef.current.filter((id) => id === data.coverId)
    onSave(data)
    onClose()
  }

  return (
    <Sheet open={open} onClose={close} title={initial?.id ? 'تعديل الكتاب' : 'كتاب جديد'}
      footer={<Button className="w-full" disabled={!f.title.trim()} onClick={save}>حفظ</Button>}>
      <Field label="العنوان">
        <Input placeholder="عنوان الكتاب" value={f.title}
          onChange={(e) => { set({ title: e.target.value }); setError('') }} />
      </Field>
      <Field label="المؤلف (اختياري)">
        <Input placeholder="اسم المؤلف" value={f.author} onChange={(e) => set({ author: e.target.value })} />
      </Field>
      <Field label="الغلاف (اختياري)" hint="صورة من جهازك تُضغط وتُحفظ محليًا فقط، وتدخل النسخة الاحتياطية.">
        <PhotoPicker photoId={f.coverId} onPick={onCover} onClear={() => set({ coverId: null })} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="عدد الصفحات">
          <Input type="number" inputMode="numeric" min="0" placeholder="مثال: 320" value={f.totalPages}
            onChange={(e) => set({ totalPages: e.target.value })} />
        </Field>
        <Field label="الصفحة الحالية">
          <Input type="number" inputMode="numeric" min="0" placeholder="0" value={f.currentPage}
            onChange={(e) => set({ currentPage: e.target.value })} />
        </Field>
      </div>
      <Field label="الحالة" hint={f.status === 'finished' ? 'سيُضبط التقدم 100٪ وتاريخ الإنهاء اليوم إن تركته فارغًا.' : undefined}>
        <div className="flex gap-1.5 flex-wrap">
          {STATUSES.map((s) => (
            <Chip key={s.id} type="button" active={f.status === s.id}
              onClick={() => set({ status: s.id })}>{s.label}</Chip>
          ))}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="تاريخ البدء">
          <Input type="date" value={f.startedAt || ''} onChange={(e) => set({ startedAt: e.target.value })} />
        </Field>
        <Field label="تاريخ الإنهاء">
          <Input type="date" value={f.finishedAt || ''} disabled={f.status !== 'finished'}
            onChange={(e) => set({ finishedAt: e.target.value })} />
        </Field>
      </div>
      <Field label="تقييمك">
        <Stars value={f.rating} onChange={(rating) => set({ rating })} size={28} />
      </Field>
      <Field label="مراجعة قصيرة (اختياري)">
        <Textarea placeholder="انطباعك عن الكتاب في سطرين…" value={f.review}
          onChange={(e) => set({ review: e.target.value })} />
      </Field>
      {error && <p className="text-sm font-bold text-red-700" role="alert">{error}</p>}
    </Sheet>
  )
}

// ---------- تحديث التقدم ----------
function ProgressSheet({ book, onClose, onSave, onFinish }) {
  const [page, setPage] = useState('')
  useEffect(() => { if (book) setPage(String(book.currentPage || '')) }, [book])
  if (!book) return null
  const preview = progressOf(applyProgress(book, page))
  return (
    <Sheet open onClose={onClose} title={`تقدم «${book.title}»`}
      footer={(
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => { onSave(book, page); onClose() }}>حفظ التقدم</Button>
          <Button variant="soft" onClick={() => { onFinish(book); onClose() }}>
            <Check size={16} />أنهيت الكتاب
          </Button>
        </div>
      )}>
      <Field label="وصلت إلى صفحة" hint={book.totalPages ? `من أصل ${book.totalPages} صفحة — ما زاد عنها يُقصّ إليها.` : 'عدد صفحات الكتاب غير معروف، فلا نسبة مئوية.'}>
        <Input type="number" inputMode="numeric" min="0" autoFocus value={page}
          onChange={(e) => setPage(e.target.value)} aria-label="الصفحة الحالية" />
      </Field>
      <ProgressBar percent={preview.percent} />
      <p className="text-sm font-bold text-ink/70 mt-2">
        {preview.total
          ? `صفحة ${preview.current} من ${preview.total} · ${preview.percent}٪`
          : `وصلت إلى صفحة ${preview.current}`}
      </p>
    </Sheet>
  )
}

// ---------- نموذج اقتباس ----------
function QuoteSheet({ open, initial, books, presetBookId, onClose, onSave }) {
  const [f, setF] = useState({ bookId: '', text: '', page: '' })
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open) return
    setError('')
    setF(initial
      ? { bookId: initial.bookId, text: initial.text, page: initial.page ?? '' }
      : { bookId: presetBookId || books[0]?.id || '', text: '', page: '' })
  }, [open, initial, presetBookId, books])

  const save = () => {
    const data = normalizeQuote(f)
    if (!data) { setError('نص الاقتباس واختيار الكتاب لازمان'); return }
    onSave(data)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial?.id ? 'تعديل الاقتباس' : 'اقتباس جديد'}
      footer={<Button className="w-full" disabled={!f.text.trim() || !f.bookId} onClick={save}>حفظ الاقتباس</Button>}>
      <Field label="الكتاب">
        <Select value={f.bookId} onChange={(e) => setF({ ...f, bookId: e.target.value })} aria-label="كتاب الاقتباس">
          <option value="">اختر كتابًا…</option>
          {books.map((b) => <option key={b.id} value={b.id}>{b.title}{b.author ? ` — ${b.author}` : ''}</option>)}
        </Select>
      </Field>
      <Field label="نص الاقتباس">
        <Textarea rows={4} placeholder="اكتب الاقتباس كما ورد…" value={f.text}
          onChange={(e) => { setF({ ...f, text: e.target.value }); setError('') }} />
      </Field>
      <Field label="رقم الصفحة (اختياري)">
        <Input type="number" inputMode="numeric" min="0" placeholder="مثال: 42" value={f.page}
          onChange={(e) => setF({ ...f, page: e.target.value })} />
      </Field>
      {error && <p className="text-sm font-bold text-red-700" role="alert">{error}</p>}
    </Sheet>
  )
}

// ---------- الهدف السنوي والملخص ----------
function GoalCard({ books, goal, onSetGoal }) {
  const year = new Date().getFullYear()
  const summary = yearSummary(books, year)
  const gp = goalProgress(books, goal, year)
  const [target, setTarget] = useState('')
  const [editing, setEditing] = useState(false)
  const showForm = !gp || editing

  const save = () => {
    const g = normalizeGoal({ year, target })
    if (!g) return
    onSetGoal(g)
    setEditing(false)
    setTarget('')
  }

  return (
    <Card className="p-3 mb-3 border-maroon-100 bg-gradient-to-l from-maroon-50 to-white">
      <p className="font-extrabold flex items-center gap-1.5">
        <Target size={18} style={{ color: ACCENT }} />قراءاتي في {year}
      </p>
      <p className="text-sm text-ink/70 mt-1">
        أنهيتُ هذا العام <b>{summary.finishedCount}</b> {summary.finishedCount === 1 ? 'كتاب' : 'كتب'}
        {summary.pagesRead > 0 && <> · نحو <b>{summary.pagesRead}</b> صفحة مقروءة</>}
        {summary.avgRating != null && <> · متوسط تقييمي <b>{summary.avgRating}</b> من 5</>}
      </p>
      {gp && !editing && (
        <div className="mt-2">
          <ProgressBar percent={gp.percent} />
          <p className="text-xs font-bold text-ink/70 mt-1">
            الهدف السنوي: {gp.done} من {gp.target} كتاب · {gp.percent}٪
            {gp.remaining > 0 ? ` · باقي ${gp.remaining}` : ' · حققت الهدف 🎉'}
          </p>
          <Button size="sm" variant="ghost" className="mt-1"
            onClick={() => { setTarget(String(gp.target)); setEditing(true) }}>
            <Pencil size={13} />تعديل الهدف
          </Button>
        </div>
      )}
      {showForm && (
        <div className="flex gap-2 mt-2">
          <Input type="number" inputMode="numeric" min="1" className="flex-1"
            placeholder={`هدف ${year}: كم كتابًا؟`} value={target}
            onChange={(e) => setTarget(e.target.value)} aria-label="الهدف السنوي بعدد الكتب" />
          <Button disabled={!normalizeGoal({ year, target })} onClick={save}>حفظ الهدف</Button>
          {editing && <Button variant="ghost" onClick={() => setEditing(false)}>إلغاء</Button>}
        </div>
      )}
    </Card>
  )
}

// ---------- الصفحة ----------
export default function ReadingsPage({ module }) {
  const booksCol = useCollection(NS, 'books', [])
  const quotesCol = useCollection(NS, 'quotes', [])
  const [goal, setGoal] = useStore(NS, 'goal', null)
  const [params, setParams] = useSearchParams()
  const [bookSheet, setBookSheet] = useState(false)
  const [editingBook, setEditingBook] = useState(null)
  const [progressBook, setProgressBook] = useState(null)
  const [quoteSheet, setQuoteSheet] = useState(false)
  const [editingQuote, setEditingQuote] = useState(null)
  const [presetBookId, setPresetBookId] = useState(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [quoteQuery, setQuoteQuery] = useState('')
  const [toast, setToast] = useState('')
  const handledParams = useRef('')

  const summary = useMemo(() => summarizeBooks(booksCol.items), [booksCol.items])
  const shown = useMemo(
    () => filterBooks(booksCol.items, { query, status }),
    [booksCol.items, query, status],
  )
  const shownQuotes = useMemo(
    () => filterQuotes(quotesCol.items, booksCol.items, quoteQuery),
    [quotesCol.items, booksCol.items, quoteQuery],
  )
  const bookById = useMemo(
    () => new Map(booksCol.items.map((b) => [b.id, b])),
    [booksCol.items],
  )
  const quoteCountByBook = useMemo(() => {
    const m = new Map()
    for (const q of quotesCol.items) m.set(q.bookId, (m.get(q.bookId) || 0) + 1)
    return m
  }, [quotesCol.items])

  // ?new=1 من زر الإضافة السريعة
  useEffect(() => {
    const key = params.toString()
    if (!key || handledParams.current === key) return
    if (params.get('new')) {
      handledParams.current = key
      setEditingBook(null)
      setBookSheet(true)
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const saveBook = (data) => {
    if (editingBook?.id) {
      if (editingBook.coverId && editingBook.coverId !== data.coverId) {
        deleteBlob(editingBook.coverId).catch(() => {})
      }
      booksCol.update(editingBook.id, data)
      setToast('تم الحفظ ✓')
    } else {
      booksCol.add(data)
      setToast('أُضيف الكتاب ✓')
    }
    setEditingBook(null)
  }

  const deleteBook = (book) => {
    if (book.coverId) deleteBlob(book.coverId).catch(() => {})
    quotesCol.setItems((l) => l.filter((q) => q.bookId !== book.id))
    booksCol.remove(book.id)
    setToast('حُذف الكتاب واقتباساته')
  }

  const saveProgress = (book, page) => {
    booksCol.update(book.id, { currentPage: applyProgress(book, page).currentPage })
    setToast('حُفظ التقدم ✓')
  }

  const finish = (book) => {
    const { id, createdAt, updatedAt, ...data } = finishBook(book, todayISO())
    booksCol.update(book.id, data)
    setToast(`أنهيت «${book.title}» 🎉`)
  }

  const changeStatus = (book, next) => {
    const { id, createdAt, updatedAt, ...data } = applyStatus(book, next, todayISO())
    booksCol.update(book.id, data)
    setToast(next === 'reading' ? 'قراءة ممتعة 📖' : 'تم الحفظ ✓')
  }

  const saveQuote = (data) => {
    if (editingQuote?.id) { quotesCol.update(editingQuote.id, data); setToast('تم الحفظ ✓') }
    else { quotesCol.add(data); setToast('حُفظ الاقتباس ✓') }
    setEditingQuote(null)
    setPresetBookId(null)
  }

  const copyQuote = async (quote) => {
    const text = quoteCopyText(quote, bookById.get(quote.bookId))
    try {
      await navigator.clipboard.writeText(text)
      setToast('نُسخ الاقتباس ✓')
    } catch {
      // بديل للمتصفحات التي تحجب الحافظة خارج سياق آمن
      try {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        ta.remove()
        setToast('نُسخ الاقتباس ✓')
      } catch {
        setToast('تعذّر النسخ من هذا المتصفح')
      }
    }
  }

  return (
    <Page title={module.title} subtitle="كتبك واقتباساتك وهدفك السنوي" icon={BookOpen} accent={ACCENT}
      actions={(
        <Button size="sm" onClick={() => { setEditingBook(null); setBookSheet(true) }}>
          <Plus size={16} />كتاب
        </Button>
      )}>
      <GoalCard books={booksCol.items} goal={goal}
        onSetGoal={(g) => { setGoal(g); setToast('حُفظ الهدف السنوي ✓') }} />

      {!!booksCol.items.length && (
        <>
          <div className="relative mb-3">
            <Search size={17} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <Input className="ps-9" placeholder="ابحث بالعنوان أو المؤلف…"
              value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث في الكتب" />
          </div>
          <Tabs value={status} onChange={setStatus} tabs={[
            { id: 'all', label: 'الكل', count: summary.total },
            ...STATUSES.map((s) => ({ id: s.id, label: s.label, icon: STATUS_ICONS[s.id], count: summary[s.id] })),
          ]} />
        </>
      )}

      {!booksCol.items.length && (
        <Empty icon={BookOpen} title="لا كتب بعد"
          text="أضف كتابًا تقرأه أو تريد قراءته: غلاف وصفحات وتقدم ونجوم ومراجعة، واقتباسات برقم الصفحة، وهدفًا سنويًا بعدد الكتب."
          action={(
            <Button onClick={() => { setEditingBook(null); setBookSheet(true) }}>
              <Plus size={16} />أضف أول كتاب
            </Button>
          )} />
      )}
      {!!booksCol.items.length && !shown.length && (
        <p className="text-sm text-ink/55 mb-2">لا كتب مطابقة — جرّب كلمة أخرى أو غيّر الحالة.</p>
      )}
      {shown.map((b) => (
        <BookCard key={b.id} book={b} quotesCount={quoteCountByBook.get(b.id) || 0}
          onEdit={(x) => { setEditingBook(x); setBookSheet(true) }}
          onDelete={deleteBook}
          onProgress={setProgressBook}
          onFinish={finish}
          onStatus={changeStatus}
          onQuote={(x) => { setEditingQuote(null); setPresetBookId(x.id); setQuoteSheet(true) }} />
      ))}

      {!!booksCol.items.length && (
        <Card className="p-3 mt-4">
          <div className="flex items-center gap-2 mb-2">
            <p className="font-extrabold flex-1 flex items-center gap-1.5">
              <Quote size={17} style={{ color: ACCENT }} />اقتباساتي
              {!!quotesCol.items.length && (
                <span className="text-xs text-ink/50">({quotesCol.items.length})</span>
              )}
            </p>
            <Button size="sm" variant="soft"
              onClick={() => { setEditingQuote(null); setPresetBookId(null); setQuoteSheet(true) }}>
              <Plus size={14} />اقتباس
            </Button>
          </div>
          {!!quotesCol.items.length && (
            <div className="relative mb-2">
              <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" />
              <Input className="ps-9" placeholder="ابحث في الاقتباسات أو الكتاب أو الصفحة…"
                value={quoteQuery} onChange={(e) => setQuoteQuery(e.target.value)}
                aria-label="بحث في الاقتباسات" />
            </div>
          )}
          {!quotesCol.items.length && (
            <p className="text-sm text-ink/55">
              لا اقتباسات بعد — احفظ عبارة أعجبتك مع رقم صفحتها، وابحث فيها وانسخها بضغطة.
            </p>
          )}
          {!!quotesCol.items.length && !shownQuotes.length && (
            <p className="text-sm text-ink/55">لا اقتباسات مطابقة لبحثك.</p>
          )}
          {shownQuotes.map((q) => {
            const b = bookById.get(q.bookId)
            return (
              <div key={q.id} className="py-2.5 border-b border-sand-200/70 last:border-0">
                <p className="leading-relaxed">«{q.text}»</p>
                <p className="text-xs text-ink/55 mt-1">
                  {b?.title}{b?.author ? ` — ${b.author}` : ''}{q.page ? ` · ص ${q.page}` : ''}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  <Button size="sm" variant="soft" onClick={() => copyQuote(q)}
                    aria-label={`نسخ اقتباس من ${b?.title || 'كتاب'}`}>
                    <Copy size={14} />نسخ
                  </Button>
                  <Button size="sm" variant="ghost"
                    onClick={() => { setEditingQuote(q); setPresetBookId(null); setQuoteSheet(true) }}
                    aria-label="تعديل الاقتباس">
                    <Pencil size={14} />تعديل
                  </Button>
                  <DeleteButton label="" onConfirm={() => { quotesCol.remove(q.id); setToast('حُذف الاقتباس') }} />
                </div>
              </div>
            )
          })}
          <p className="text-[11px] text-ink/50 mt-2 leading-relaxed">
            كتبك واقتباساتك وأغلفة الكتب محفوظة على جهازك فقط وتدخل النسخة الاحتياطية والمزامنة الاختيارية.
          </p>
        </Card>
      )}

      <BookSheet open={bookSheet} initial={editingBook}
        onClose={() => { setBookSheet(false); setEditingBook(null) }}
        onSave={saveBook} notify={setToast} />
      <ProgressSheet book={progressBook} onClose={() => setProgressBook(null)}
        onSave={saveProgress} onFinish={finish} />
      <QuoteSheet open={quoteSheet} initial={editingQuote} books={booksCol.items}
        presetBookId={presetBookId}
        onClose={() => { setQuoteSheet(false); setEditingQuote(null); setPresetBookId(null) }}
        onSave={saveQuote} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function ReadingsWidget() {
  const booksCol = useCollection(NS, 'books', [])
  const nav = useNavigate()
  const book = currentBook(booksCol.items)
  if (!book) return null
  const p = progressOf(book)
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/readings')}>
      <Card className="p-3 border-maroon-100 bg-gradient-to-l from-maroon-50 to-white">
        <p className="font-extrabold flex items-center gap-1.5">
          <BookOpen size={18} style={{ color: ACCENT }} />
          <span className="truncate">أقرأ الآن: {book.title}</span>
        </p>
        {book.author && <p className="text-xs text-ink/60 mt-0.5 truncate">{book.author}</p>}
        <div className="mt-2"><ProgressBar percent={p.percent} /></div>
        <p className={cx('text-xs font-bold text-ink/70', p.percent != null && 'mt-1')}>
          {progressText(book)}
        </p>
      </Card>
    </button>
  )
}
