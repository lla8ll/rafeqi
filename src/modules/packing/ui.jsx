import { Siblings, SharedPacking } from '../unified/Shared.jsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Luggage, Plus, Pencil, Copy, Share2, Printer, RotateCcw, ChevronRight, Check } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Chip, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { useCollection, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, todayISO } from '../../core/format.js'
import {
  NS, ACCENT, GROUPS, TEMPLATES, normalizeList, itemsOf, readiness,
  instantiateTemplate, duplicateList, groupItems, listToText, summary,
} from './logic.js'

const useLists = () => useCollection(NS, 'lists', [])
const useItems = () => useCollection(NS, 'items', [])

function ListSheet({ open, onClose, initial, onSave }) {
  const [f, setF] = useState({ title: '', date: '', linkedLabel: '' })
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    setF(initial ? normalizeList(initial) : { title: '', date: '', linkedLabel: '' })
  }, [open, initial?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!f.title.trim()) return setErr('اكتب عنوان القائمة.')
    onSave(normalizeList({ ...f, templateId: initial?.templateId || null, createdAt: initial?.createdAt || todayISO() }))
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل قائمة' : 'قائمة تجهيز جديدة'}
      footer={<Button className="w-full" onClick={save} data-testid="list-save">حفظ</Button>}>
      <Field label="العنوان"><Input value={f.title} placeholder="مثال: رحلة جدة" data-testid="list-title" onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="تاريخ الرحلة/المناسبة (اختياري)"><Input type="date" dir="ltr" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="مرتبطة بـ (اختياري)"><Input value={f.linkedLabel} placeholder="رحلة أو مناسبة…" onChange={(e) => setF({ ...f, linkedLabel: e.target.value })} /></Field>
      </div>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

export default function PackingPage() {
  const lists = useLists(); const items = useItems()
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get('list'))
  const [sheet, setSheet] = useState(null)
  const [itemDraft, setItemDraft] = useState({ label: '', group: 'أخرى' })
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])

  const sum = useMemo(() => summary(lists.items, items.items), [lists.items, items.items])
  const sorted = useMemo(() => lists.items.map(normalizeList)
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999')
      || (b.createdAt || '').localeCompare(a.createdAt || '')), [lists.items])
  const selected = sorted.find((l) => l.id === selectedId) || null

  const createFromTemplate = (templateId) => {
    const made = instantiateTemplate(templateId, uid)
    if (!made) return
    lists.setItems((l) => [{ ...made.list, date: '', linkedLabel: '', createdAt: todayISO() }, ...l])
    items.setItems((l) => [...made.items, ...l])
    setSelectedId(made.list.id)
    setToast('أُنشئت القائمة من القالب — عدّلها كما تشاء، الأصل لا يتغير')
  }

  const duplicate = (list) => {
    const copy = duplicateList(list, items.items, uid)
    lists.setItems((l) => [{ ...copy.list, date: '', createdAt: todayISO() }, ...l])
    items.setItems((l) => [...copy.items, ...l])
    setToast('نُسخت القائمة بتأشير مصفّر')
  }

  const shareText = async (list) => {
    const text = listToText(list, items.items)
    try {
      if (navigator.share) { await navigator.share({ title: list.title, text }); return }
      await navigator.clipboard.writeText(text)
      setToast('نُسخت القائمة نصًا — الصقها أين تشاء')
    } catch { /* أُلغيت المشاركة */ }
  }

  if (selected) {
    const listItems = itemsOf(items.items, selected.id)
    const r = readiness(items.items, selected.id)
    return (
      <Page title={selected.title} subtitle={selected.date ? fmtDate(selected.date) : 'قائمة تجهيز'}
        icon={Luggage} accent={ACCENT} back="/packing"
        actions={<IconButton label="رجوع للقوائم" onClick={() => setSelectedId(null)}><ChevronRight size={22} /></IconButton>}>
        <div className="space-y-3 pb-6">
          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="font-extrabold">الجاهزية <span data-testid="pack-pct">{r.pct}٪</span>
                <span className="text-sm text-ink/55 font-bold"> · {r.done} من {r.total}</span>
              </p>
              {r.complete && <span className="text-sm font-bold text-emerald-700 flex items-center gap-1"><Check size={16} />جاهز تمامًا</span>}
            </div>
            <div className="h-2.5 rounded-full bg-sand-100 overflow-hidden" role="progressbar" aria-valuenow={r.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`جاهزية ${r.pct}٪`}>
              <div className="h-full rounded-full transition-all" style={{ width: `${r.pct}%`, background: ACCENT }} />
            </div>
            {selected.linkedLabel && <p className="text-sm text-ink/60 mt-2">مرتبطة بـ: {selected.linkedLabel}</p>}
            <div className="flex flex-wrap gap-1.5 mt-3">
              <Button size="sm" variant="soft" onClick={() => shareText(selected)}><Share2 size={15} />مشاركة نصية</Button>
              <Button size="sm" variant="soft" onClick={() => window.print()}><Printer size={15} />طباعة</Button>
              <Button size="sm" variant="ghost" onClick={() => items.setItems((l) => l.map((i) => i.listId === selected.id ? { ...i, done: false } : i))}>
                <RotateCcw size={15} />تصفير التأشير
              </Button>
            </div>
          </Card>

          {groupItems(listItems).map(({ group, items: gi }) => (
            <Card key={group} className="p-4">
              <h2 className="font-extrabold mb-2">{group}</h2>
              <ul className="space-y-1.5">
                {gi.map((i) => (
                  <li key={i.id} className="flex items-center gap-2">
                    <label className="flex items-center gap-2 flex-1 text-sm cursor-pointer">
                      <input type="checkbox" checked={i.done} data-testid="pack-item"
                        onChange={() => items.update(i.id, { done: !i.done })} />
                      <span className={cx(i.done && 'line-through text-ink/45')}>{i.label}</span>
                    </label>
                    <DeleteButton label="" onConfirm={() => items.remove(i.id)} />
                  </li>
                ))}
              </ul>
            </Card>
          ))}

          <Card className="p-4">
            <div className="flex gap-1.5">
              <div className="flex-1">
                <Input value={itemDraft.label} placeholder="عنصر جديد…" data-testid="pack-new-item"
                  onChange={(e) => setItemDraft({ ...itemDraft, label: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || !itemDraft.label.trim()) return
                    items.add({ listId: selected.id, label: itemDraft.label.trim(), group: itemDraft.group, done: false })
                    setItemDraft({ ...itemDraft, label: '' })
                  }} />
              </div>
              <div className="w-36">
                <Select value={itemDraft.group} onChange={(e) => setItemDraft({ ...itemDraft, group: e.target.value })} aria-label="مجموعة العنصر">
                  {GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </Select>
              </div>
              <Button onClick={() => {
                if (!itemDraft.label.trim()) return
                items.add({ listId: selected.id, label: itemDraft.label.trim(), group: itemDraft.group, done: false })
                setItemDraft({ ...itemDraft, label: '' })
              }}><Plus size={16} />إضافة</Button>
            </div>
          </Card>
        </div>
        <Toast message={toast} onDone={() => setToast('')} />
      </Page>
    )
  }

  return (
    <Page title="تجهيزاتي" subtitle="قوائم تجهيز جاهزة للسفر والمناسبات" icon={Luggage} accent={ACCENT} back="/"
      actions={<IconButton label="قائمة جديدة" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <Siblings ids={['travel']} />
      <SharedPacking trips />
      <div className="space-y-3 pb-6">
        <Card className="p-4">
          <h2 className="font-extrabold mb-2">ابدأ من قالب جاهز</h2>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATES.map((t) => (
              <Chip key={t.id} onClick={() => createFromTemplate(t.id)} data-testid={`template-${t.id}`}>
                <span aria-hidden>{t.icon}</span> {t.title}
              </Chip>
            ))}
          </div>
          <p className="text-sm text-ink/55 mt-2">القالب يُنسخ لقائمة جديدة تعدّلها بحرية دون أن يتغير الأصل، وتعمل دون اتصال في الطائرة.</p>
        </Card>

        {sorted.length === 0 && (
          <Empty icon={Luggage} title="لا قوائم بعد" text="اختر قالبًا أعلاه أو أنشئ قائمة فارغة، وأشّر العناصر أثناء التجهيز."
            action={<Button onClick={() => setSheet({})}><Plus size={18} />قائمة جديدة</Button>} />
        )}

        {sorted.map((l) => {
          const r = readiness(items.items, l.id)
          return (
            <Card key={l.id} className="p-4" data-testid="pack-card">
              <button type="button" className="w-full text-start" onClick={() => setSelectedId(l.id)}>
                <p className="font-extrabold truncate">{l.title}
                  {l.date && <span className="text-xs text-ink/50 font-bold"> · {fmtDate(l.date)}</span>}
                </p>
                <p className="text-sm text-ink/60">
                  الجاهزية <b>{r.pct}٪</b> · {r.done} من {r.total} عنصرًا
                  {r.complete && <span className="text-emerald-700 font-bold"> · مكتملة ✅</span>}
                  {l.linkedLabel && <> · {l.linkedLabel}</>}
                </p>
                <div className="h-2 rounded-full bg-sand-100 mt-2 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${r.pct}%`, background: ACCENT }} />
                </div>
              </button>
              <div className="flex flex-wrap gap-1.5 mt-3">
                <Button size="sm" onClick={() => setSelectedId(l.id)}>فتح القائمة</Button>
                <Button size="sm" variant="ghost" onClick={() => duplicate(l)}><Copy size={15} />نسخ</Button>
                <Button size="sm" variant="ghost" onClick={() => shareText(l)}><Share2 size={15} />مشاركة</Button>
                <Button size="sm" variant="ghost" onClick={() => setSheet(l)} aria-label={`تعديل ${l.title}`}><Pencil size={15} />تعديل</Button>
                <DeleteButton label="" onConfirm={() => {
                  lists.remove(l.id)
                  itemsOf(items.items, l.id).forEach((i) => items.remove(i.id))
                }} />
              </div>
            </Card>
          )
        })}
        <p className="text-[11px] text-ink/50 px-1">قوائمك على جهازك وتعمل دون اتصال؛ المشاركة النصية بضغطتك فقط.</p>
      </div>
      <ListSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        onSave={(v) => (sheet?.id ? lists.update(sheet.id, v) : lists.add(v))} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function PackingWidget() {
  const lists = useLists(); const items = useItems()
  const nav = useNavigate()
  const sum = summary(lists.items, items.items)
  if (!sum.count) return null
  const nearest = sum.nearest
  const r = nearest ? readiness(items.items, nearest.id) : null
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/packing')} data-testid="packing-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Luggage size={18} style={{ color: ACCENT }} />تجهيزاتي
        </p>
        <p className="text-sm">
          {nearest
            ? <>{nearest.title} · الجاهزية <b>{r.pct}٪</b>{nearest.date && <> · {fmtDate(nearest.date)}</>}</>
            : `${sum.count} قائمة تجهيز · كلها مكتملة`}
        </p>
      </Card>
    </button>
  )
}
