import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clapperboard, Plus, Pencil, Search, Play, Check } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Textarea, Chip, Empty, DeleteButton, Toast, Stars, PhotoPicker, BlobImage, cx } from '../../components/ui.jsx'
import { useCollection, uid, saveBlob, compressImage, deleteBlob } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, todayISO } from '../../core/format.js'
import {
  NS, ACCENT, KINDS, STATUSES, statusLabel, kindLabel, normalizeItem,
  nextEpisode, nextSeason, searchItems, allLists, allTags, summary,
} from './logic.js'

const useItems = () => useCollection(NS, 'items', [])

function ItemSheet({ open, onClose, initial, onSave }) {
  const blank = { title: '', kind: 'film', status: 'want', rating: 0, review: '', season: 1, episode: 0, tagsText: '', list: '', photoId: null }
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    if (initial) {
      const it = normalizeItem(initial)
      setF({ ...it, tagsText: it.tags.join('، ') })
    } else setF(blank)
  }, [open, initial?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const save = () => {
    if (!f.title.trim()) return setErr('اكتب عنوان العمل.')
    onSave(normalizeItem({
      ...f, season: +f.season || 1, episode: +f.episode || 0,
      tags: f.tagsText.split(/[،,]/),
      addedAt: initial?.addedAt || todayISO(),
      finishedAt: f.status === 'done' ? (initial?.finishedAt || todayISO()) : '',
    }))
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل عمل' : 'عمل جديد'}
      footer={<Button className="w-full" onClick={save} data-testid="watch-save">حفظ</Button>}>
      <Field label="العنوان"><Input value={f.title} placeholder="اسم الفيلم أو المسلسل" data-testid="watch-title" onChange={(e) => set({ title: e.target.value })} /></Field>
      <div className="flex gap-1.5 mb-3" role="group" aria-label="النوع">
        {KINDS.map((k) => <Chip key={k.id} active={f.kind === k.id} onClick={() => set({ kind: k.id })}>{k.label}</Chip>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="الحالة">
          <Select value={f.status} data-testid="watch-status" onChange={(e) => set({ status: e.target.value })}>
            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </Field>
        <Field label="قائمة مخصصة (اختياري)"><Input value={f.list} placeholder="سهرات، عائلي…" onChange={(e) => set({ list: e.target.value })} /></Field>
        {f.kind === 'series' && (
          <>
            <Field label="الموسم الحالي"><Input type="number" min="1" dir="ltr" value={f.season} data-testid="watch-season" onChange={(e) => set({ season: e.target.value })} /></Field>
            <Field label="آخر حلقة شاهدتها"><Input type="number" min="0" dir="ltr" value={f.episode} data-testid="watch-episode" onChange={(e) => set({ episode: e.target.value })} /></Field>
          </>
        )}
      </div>
      <Field label="تقييمك">
        <Stars value={f.rating} onChange={(v) => set({ rating: v })} />
      </Field>
      <Field label="مراجعة قصيرة (اختيارية)"><Textarea value={f.review} placeholder="رأيك بلا حرق…" onChange={(e) => set({ review: e.target.value })} /></Field>
      <Field label="وسوم (افصل بفاصلة)"><Input value={f.tagsText} placeholder="دراما، عائلي" onChange={(e) => set({ tagsText: e.target.value })} /></Field>
      <Field label="صورة محلية (اختيارية، من جهازك)">
        <PhotoPicker photoId={f.photoId}
          onPick={async (file) => { const id = `watch-${uid()}`; await saveBlob(id, await compressImage(file)); set({ photoId: id }) }}
          onClear={() => set({ photoId: null })} />
      </Field>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

export default function WatchPage() {
  const items = useItems()
  const [sheet, setSheet] = useState(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [kind, setKind] = useState('all')
  const [list, setList] = useState('all')
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])

  const today = todayISO()
  const sum = useMemo(() => summary(items.items, today), [items.items, today])
  const lists = useMemo(() => allLists(items.items), [items.items])
  const tags = useMemo(() => allTags(items.items), [items.items])
  const [tag, setTag] = useState('')
  const shown = useMemo(() => searchItems(items.items, { query, status, kind, list, tag }),
    [items.items, query, status, kind, list, tag])

  const finish = (it) => {
    items.update(it.id, { status: 'done', finishedAt: today })
    setToast(`أنهيت «${it.title}» — قيّمه من التعديل إن أردت`)
  }

  return (
    <Page title="مشاهداتي" subtitle="أفلام ومسلسلات بقائمتك وتقييمك" icon={Clapperboard} accent={ACCENT} back="/"
      actions={<IconButton label="عمل جديد" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <div className="space-y-3 pb-6">
        <Card className="p-4">
          <div className="grid grid-cols-4 gap-2 text-center">
            <div><p className="text-xs text-ink/55 font-bold">أريد</p><p className="font-extrabold">{sum.want}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">أشاهد</p><p className="font-extrabold" style={{ color: ACCENT }}>{sum.watching}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">أنهيت</p><p className="font-extrabold">{sum.done}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">أنهيت {today.slice(0, 4)}</p><p className="font-extrabold" data-testid="watch-year">{sum.finishedThisYear}</p></div>
          </div>
          {sum.avgRating > 0 && <p className="text-sm text-ink/60 mt-2">متوسط تقييمك: {sum.avgRating} من 5</p>}
        </Card>

        <div className="relative">
          <Search size={18} className="absolute top-1/2 -translate-y-1/2 start-3 text-ink/40" aria-hidden />
          <Input value={query} placeholder="بحث بالعنوان أو الوسم أو المراجعة…" className="ps-10" data-testid="watch-search"
            onChange={(e) => setQuery(e.target.value)} aria-label="بحث في المشاهدات" />
        </div>
        <div className="flex gap-1.5 flex-wrap" role="group" aria-label="تصفية بالحالة">
          <Chip active={status === 'all'} onClick={() => setStatus('all')}>الكل</Chip>
          {STATUSES.map((s) => <Chip key={s.id} active={status === s.id} onClick={() => setStatus(s.id)}>{s.label}</Chip>)}
          {KINDS.map((k) => <Chip key={k.id} active={kind === k.id} onClick={() => setKind(kind === k.id ? 'all' : k.id)}>{k.label}</Chip>)}
        </div>
        {(lists.length > 0 || tags.length > 0) && (
          <div className="flex gap-1.5 flex-wrap" role="group" aria-label="قوائم ووسوم">
            {lists.map((l) => <Chip key={l} active={list === l} onClick={() => setList(list === l ? 'all' : l)}>قائمة: {l}</Chip>)}
            {tags.map((t) => <Chip key={t} active={tag === t} onClick={() => setTag(tag === t ? '' : t)}>#{t}</Chip>)}
          </div>
        )}

        {shown.length === 0 && (
          <Empty icon={Clapperboard} title="لا أعمال هنا" text="أضف فيلمًا أو مسلسلًا يدويًا وتابع موسمك وحلقتك وتقييمك — دون أي خدمة خارجية."
            action={<Button onClick={() => setSheet({})}><Plus size={18} />عمل جديد</Button>} />
        )}

        {shown.map((it) => (
          <Card key={it.id} className={cx('p-4', it.status === 'stopped' && 'opacity-70')} data-testid="watch-card">
            <div className="flex items-start gap-3">
              {it.photoId
                ? <BlobImage id={it.photoId} className="w-12 h-16 rounded-xl object-cover shrink-0" alt="" />
                : <span className="grid place-items-center size-11 rounded-2xl bg-sand-100 shrink-0" aria-hidden style={{ color: ACCENT }}><Clapperboard size={22} /></span>}
              <div className="flex-1 min-w-0">
                <p className="font-extrabold truncate">{it.title}
                  <span className="text-xs text-ink/50 font-bold"> · {kindLabel(it.kind)} · {statusLabel(it.status)}</span>
                </p>
                {it.kind === 'series' && it.status !== 'done' && (
                  <p className="text-sm text-ink/60" data-testid="watch-progress">
                    الموسم {it.season} · آخر حلقة شاهدتها {it.episode} · التالية {it.episode + 1}
                  </p>
                )}
                {it.rating > 0 && <Stars value={it.rating} size={16} />}
                {it.review && <p className="text-sm text-ink/60 mt-0.5">{it.review}</p>}
                <p className="text-xs text-ink/45 mt-0.5">
                  {it.list && <>قائمة: {it.list} · </>}
                  {it.tags.map((t) => `#${t}`).join(' ')}
                  {it.status === 'done' && it.finishedAt && <> · أنهيته {fmtDate(it.finishedAt)}</>}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {it.kind === 'series' && it.status !== 'done' && (
                <>
                  <Button size="sm" onClick={() => items.update(it.id, nextEpisode(it))} data-testid="watch-next-ep">
                    <Play size={15} />شاهدت الحلقة {it.episode + 1}
                  </Button>
                  <Button size="sm" variant="soft" onClick={() => items.update(it.id, nextSeason(it))}>موسم جديد</Button>
                </>
              )}
              {it.status !== 'done' && (
                <Button size="sm" variant={it.kind === 'film' ? 'primary' : 'soft'} onClick={() => finish(it)}>
                  <Check size={15} />أنهيته
                </Button>
              )}
              {it.status === 'done' && (
                <Button size="sm" variant="soft" onClick={() => items.update(it.id, { status: 'watching', finishedAt: '' })}>إعادة مشاهدة</Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setSheet(it)} aria-label={`تعديل ${it.title}`}><Pencil size={15} />تعديل</Button>
              <DeleteButton label="" onConfirm={() => { items.remove(it.id); if (it.photoId) deleteBlob(it.photoId) }} />
            </div>
          </Card>
        ))}
        <p className="text-[11px] text-ink/50 px-1">إضافة يدوية كاملة على جهازك — لا اتصال بأي خدمة أفلام ولا ملصقات محمية، والصورة إن أضفتها من جهازك فقط.</p>
      </div>
      <ItemSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        onSave={(v) => (sheet?.id ? items.update(sheet.id, v) : items.add(v))} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function WatchWidget() {
  const items = useItems()
  const nav = useNavigate()
  const sum = summary(items.items, todayISO())
  if (!sum.total) return null
  const current = sum.currentlyWatching[0]
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/watch')} data-testid="watch-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Clapperboard size={18} style={{ color: ACCENT }} />مشاهداتي
        </p>
        <p className="text-sm">
          {current
            ? <>تشاهد <b>{current.title}</b>
              {current.kind === 'series' && <> · الموسم {current.season}، التالية الحلقة {current.episode + 1}</>}
              {sum.want > 0 && <> · {sum.want} في الانتظار</>}</>
            : `${sum.want} عملًا في قائمة المشاهدة · أنهيت ${sum.finishedThisYear} هذا العام`}
        </p>
      </Card>
    </button>
  )
}
