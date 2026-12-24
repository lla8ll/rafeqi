import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { House, Plus, Pencil, Wrench, Phone, ShieldCheck, ShieldAlert, ShieldOff } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Textarea, Chip, Empty, DeleteButton, Toast, PhotoPicker, BlobImage, cx } from '../../components/ui.jsx'
import { useCollection, useStore, uid, saveBlob, compressImage, deleteBlob } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtMoney, fmtDate, todayISO } from '../../core/format.js'
import {
  NS, ACCENT, ROOMS, normalizeItem, warrantyStatus, serviceStatus, advanceService,
  summary, logsOf, buildServiceTx, WARRANTY_LABELS,
} from './logic.js'

const useItems = () => useCollection(NS, 'items', [])
const useLogs = () => useCollection(NS, 'logs', [])
const useContacts = () => useCollection(NS, 'contacts', [])
function useCurrency() {
  const [s] = useStore('finance', 'settings', { currency: 'SAR' })
  return s?.currency || 'SAR'
}
const daysLabel = (d) => d == null ? '' : d < 0 ? `منذ ${-d} يوم` : d === 0 ? 'اليوم' : d === 1 ? 'غدًا' : `بعد ${d} يوم`

function ItemSheet({ open, onClose, initial, currency, onSave }) {
  const blank = { name: '', room: 'المطبخ', boughtAt: '', price: '', warrantyUntil: '', photoId: null, serviceEveryMonths: '', nextService: '', note: '' }
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    setF(initial ? { ...normalizeItem(initial), price: initial.price || '', serviceEveryMonths: initial.serviceEveryMonths || '' } : blank)
  }, [open, initial?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const save = () => {
    if (!f.name.trim()) return setErr('اكتب اسم الجهاز أو القطعة.')
    onSave(normalizeItem({ ...f, price: +f.price || 0, serviceEveryMonths: +f.serviceEveryMonths || null }))
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل عنصر' : 'عنصر جديد في البيت'}
      footer={<Button className="w-full" onClick={save} data-testid="home-save">حفظ</Button>}>
      <Field label="الاسم"><Input value={f.name} placeholder="مثال: مكيف المجلس" data-testid="home-name" onChange={(e) => set({ name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="المكان">
          <Select value={f.room} onChange={(e) => set({ room: e.target.value })}>
            {ROOMS.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
        </Field>
        <Field label="تاريخ الشراء (اختياري)"><Input type="date" dir="ltr" value={f.boughtAt} onChange={(e) => set({ boughtAt: e.target.value })} /></Field>
        <Field label={`السعر (${currency}، اختياري)`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.price} placeholder="0" onChange={(e) => set({ price: e.target.value })} /></Field>
        <Field label="الضمان حتى (اختياري)"><Input type="date" dir="ltr" value={f.warrantyUntil} data-testid="home-warranty" onChange={(e) => set({ warrantyUntil: e.target.value })} /></Field>
        <Field label="صيانة دورية كل (شهر، اختياري)"><Input type="number" min="1" max="120" dir="ltr" value={f.serviceEveryMonths} placeholder="مثال: 6" data-testid="home-every" onChange={(e) => set({ serviceEveryMonths: e.target.value })} /></Field>
        <Field label="الصيانة القادمة (اختياري)"><Input type="date" dir="ltr" value={f.nextService} data-testid="home-next" onChange={(e) => set({ nextService: e.target.value })} /></Field>
      </div>
      <Field label="صورة الجهاز أو الفاتورة (اختيارية، على جهازك)">
        <PhotoPicker photoId={f.photoId}
          onPick={async (file) => { const id = `homecare-${uid()}`; await saveBlob(id, await compressImage(file)); set({ photoId: id }) }}
          onClear={() => set({ photoId: null })} />
      </Field>
      <Field label="ملاحظة (اختياري)"><Textarea value={f.note} placeholder="موديل، رقم تسلسلي، مكان الفاتورة…" onChange={(e) => set({ note: e.target.value })} /></Field>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

function ServiceSheet({ open, onClose, item, currency, onSave }) {
  const [f, setF] = useState({ date: todayISO(), cost: '', note: '', recordFinance: false })
  const [err, setErr] = useState('')
  useEffect(() => { if (open) { setF({ date: todayISO(), cost: '', note: '', recordFinance: false }); setErr('') } }, [open])
  if (!item) return null
  const save = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return setErr('اختر تاريخ الصيانة.')
    onSave({ itemId: item.id, date: f.date, cost: +f.cost || 0, note: f.note }, f.recordFinance)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={`تسجيل صيانة — ${item.name}`}
      footer={<Button className="w-full" onClick={save} data-testid="svc-save">تسجيل</Button>}>
      <div className="grid grid-cols-2 gap-2">
        <Field label="التاريخ"><Input type="date" dir="ltr" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label={`الكلفة (${currency}، اختيارية)`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.cost} placeholder="0" data-testid="svc-cost" onChange={(e) => setF({ ...f, cost: e.target.value })} /></Field>
      </div>
      <Field label="ماذا تم؟ (اختياري)"><Input value={f.note} placeholder="مثال: تنظيف فلاتر" onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      {item.serviceEveryMonths && <p className="text-sm text-ink/60 mb-2">سيُقدَّم موعد الصيانة القادمة {item.serviceEveryMonths} شهرًا من هذا التاريخ.</p>}
      <label className="flex items-center gap-2 text-sm font-bold mb-2">
        <input type="checkbox" checked={f.recordFinance} data-testid="svc-finance"
          onChange={(e) => setF({ ...f, recordFinance: e.target.checked })} />
        سجّل الكلفة مصروفًا في «حساباتي»
      </label>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

function ContactSheet({ open, onClose, onSave }) {
  const [f, setF] = useState({ name: '', phone: '', note: '' })
  const [err, setErr] = useState('')
  useEffect(() => { if (open) { setF({ name: '', phone: '', note: '' }); setErr('') } }, [open])
  const save = () => {
    if (!f.name.trim()) return setErr('اكتب الاسم أو الجهة.')
    onSave(f); onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="جهة خدمة موثوقة"
      footer={<Button className="w-full" onClick={save} data-testid="contact-save">حفظ</Button>}>
      <Field label="الاسم / الجهة"><Input value={f.name} placeholder="مثال: أبو سالم — سباكة" data-testid="contact-name" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="رقم التواصل"><Input dir="ltr" inputMode="tel" value={f.phone} placeholder="05x xxx xxxx" onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      <Field label="ملاحظة (اختياري)"><Input value={f.note} placeholder="سعره، سرعته، تجربتك معه…" onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

export default function HomecarePage() {
  const items = useItems(); const logs = useLogs(); const contacts = useContacts()
  const txs = useCollection('finance', 'transactions', [])
  const currency = useCurrency()
  const [sheet, setSheet] = useState(null)
  const [svcFor, setSvcFor] = useState(null)
  const [contactOpen, setContactOpen] = useState(false)
  const [room, setRoom] = useState('all')
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])

  const today = todayISO()
  const sum = useMemo(() => summary(items.items, logs.items, today), [items.items, logs.items, today])
  const rooms = useMemo(() => [...new Set(items.items.map((i) => normalizeItem(i).room).filter(Boolean))], [items.items])
  const sorted = useMemo(() => items.items.map(normalizeItem)
    .filter((i) => room === 'all' || i.room === room)
    .sort((a, b) => (a.nextService || '9999').localeCompare(b.nextService || '9999')), [items.items, room])

  const saveService = (v, recordFinance) => {
    const saved = logs.add(v)
    const next = advanceService(svcFor, v.date)
    if (next) items.update(svcFor.id, { nextService: next })
    if (recordFinance && saved.cost > 0) {
      const tx = buildServiceTx(svcFor, saved)
      txs.setItems((l) => (l.some((t) => t.id === tx.id) ? l : [tx, ...l]))
      setToast('سُجّلت الصيانة وكلفتها في «حساباتي»')
    } else setToast(next ? `سُجّلت الصيانة، والقادمة ${fmtDate(next)}` : 'سُجّلت الصيانة')
  }

  return (
    <Page title="بيتي وصيانتي" subtitle="أجهزة البيت وضماناتها ومواعيد صيانتها" icon={House} accent={ACCENT} back="/"
      actions={<IconButton label="عنصر جديد" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <div className="space-y-3 pb-6">
        <Card className="p-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-xs text-ink/55 font-bold">عناصر البيت</p><p className="font-extrabold" data-testid="home-count">{sum.count}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">صيانة متأخرة</p><p className={cx('font-extrabold', sum.serviceOverdue && 'text-red-700')}>{sum.serviceOverdue}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">ضمان ينتهي قريبًا</p><p className={cx('font-extrabold', sum.expiring && 'text-amber-700')}>{sum.expiring}</p></div>
          </div>
          {sum.next && (
            <p className="text-sm mt-3 pt-3 border-t border-sand-200/70">
              أقرب موعد: <b>{sum.next.item.name}</b> — {sum.next.kind === 'service' ? 'صيانة' : 'انتهاء ضمان'} {fmtDate(sum.next.date)} ({daysLabel(sum.next.daysLeft)})
            </p>
          )}
          {sum.totalServiceCost > 0 && <p className="text-sm text-ink/60 mt-1">إجمالي كلف الصيانة المسجلة: {fmtMoney(sum.totalServiceCost, currency)}</p>}
        </Card>

        {rooms.length > 1 && (
          <div className="flex gap-1.5 flex-wrap" role="group" aria-label="تصفية بالمكان">
            <Chip active={room === 'all'} onClick={() => setRoom('all')}>الكل</Chip>
            {rooms.map((r) => <Chip key={r} active={room === r} onClick={() => setRoom(r)}>{r}</Chip>)}
          </div>
        )}

        {sorted.length === 0 && (
          <Empty icon={House} title="لا عناصر بعد" text="سجّل أجهزة بيتك وأثاثه: مكانها وضمانها وموعد صيانتها القادمة."
            action={<Button onClick={() => setSheet({})}><Plus size={18} />عنصر جديد</Button>} />
        )}

        {sorted.map((it) => {
          const w = warrantyStatus(it, today); const s = serviceStatus(it, today)
          const itemLogs = logsOf(logs.items, it.id)
          const WIcon = w.status === 'active' ? ShieldCheck : w.status === 'expired' ? ShieldOff : ShieldAlert
          return (
            <Card key={it.id} className="p-4" data-testid="home-card">
              <div className="flex items-start gap-3">
                {it.photoId
                  ? <BlobImage id={it.photoId} className="size-14 rounded-2xl object-cover shrink-0" alt="" />
                  : <span className="grid place-items-center size-11 rounded-2xl bg-sand-100 shrink-0" aria-hidden style={{ color: ACCENT }}><House size={22} /></span>}
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold truncate">{it.name}<span className="text-xs text-ink/50 font-bold"> · {it.room}</span></p>
                  <p className="text-sm text-ink/60">
                    {it.boughtAt && <>اشتري {fmtDate(it.boughtAt)}{it.price > 0 && ` بـ${fmtMoney(it.price, currency)}`} · </>}
                    <WIcon size={14} className="inline -mt-0.5" /> {WARRANTY_LABELS[w.status]}
                    {it.warrantyUntil && ` حتى ${fmtDate(it.warrantyUntil)} (${daysLabel(w.daysLeft)})`}
                  </p>
                  {it.nextService && (
                    <p className={cx('text-sm', s.status === 'overdue' ? 'text-red-700 font-bold' : 'text-ink/60')}>
                      الصيانة القادمة: {fmtDate(it.nextService)} ({daysLabel(s.daysLeft)})
                      {it.serviceEveryMonths && ` · كل ${it.serviceEveryMonths} شهر`}
                    </p>
                  )}
                  {it.note && <p className="text-sm text-ink/60 mt-1">{it.note}</p>}
                </div>
              </div>
              {itemLogs.length > 0 && (
                <ul className="text-sm text-ink/60 mt-2 space-y-0.5">
                  {itemLogs.slice(0, 3).map((l) => (
                    <li key={l.id} className="flex items-center gap-2">
                      <span>صيانة {fmtDate(l.date)}{l.cost > 0 && ` · ${fmtMoney(l.cost, currency)}`}{l.note && ` · ${l.note}`}</span>
                      <DeleteButton label="" onConfirm={() => logs.remove(l.id)} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-1.5 mt-3">
                <Button size="sm" onClick={() => setSvcFor(it)} data-testid="home-svc"><Wrench size={15} />تسجيل صيانة</Button>
                <Button size="sm" variant="ghost" onClick={() => setSheet(it)} aria-label={`تعديل ${it.name}`}><Pencil size={15} />تعديل</Button>
                <DeleteButton label="" onConfirm={() => { items.remove(it.id); itemLogs.forEach((l) => logs.remove(l.id)); if (it.photoId) deleteBlob(it.photoId) }} />
              </div>
            </Card>
          )
        })}

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-extrabold">أرقام خدمة موثوقة</h2>
            <Button size="sm" variant="soft" onClick={() => setContactOpen(true)}><Plus size={15} />جهة</Button>
          </div>
          {contacts.items.length === 0
            ? <p className="text-sm text-ink/60">احفظ أرقام السباك والكهربائي وفني المكيفات الذين جرّبتهم — على جهازك فقط دون مشاركة.</p>
            : (
              <ul className="space-y-2">
                {contacts.items.map((c) => (
                  <li key={c.id} className="flex items-center gap-2 border-b border-sand-200/60 pb-2 last:border-0">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{c.name}</p>
                      {c.note && <p className="text-sm text-ink/55">{c.note}</p>}
                    </div>
                    {c.phone && <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="flex items-center gap-1 text-sm font-bold" dir="ltr" style={{ color: ACCENT }}><Phone size={15} />{c.phone}</a>}
                    <DeleteButton label="" onConfirm={() => contacts.remove(c.id)} />
                  </li>
                ))}
              </ul>
            )}
        </Card>
        <p className="text-[11px] text-ink/50 px-1">بيانات بيتك وصور فواتيرك وأرقام خدمتك على جهازك فقط، تدخل نسختك الاحتياطية المشفّرة ولا تُشارك خارجيًا.</p>
      </div>
      <ItemSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        currency={currency} onSave={(v) => (sheet?.id ? items.update(sheet.id, v) : items.add(v))} />
      <ServiceSheet open={svcFor !== null} onClose={() => setSvcFor(null)} item={svcFor}
        currency={currency} onSave={saveService} />
      <ContactSheet open={contactOpen} onClose={() => setContactOpen(false)}
        onSave={(v) => { contacts.add(v); setToast('حُفظت جهة الخدمة') }} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function HomecareWidget() {
  const items = useItems(); const logs = useLogs()
  const nav = useNavigate()
  const sum = summary(items.items, logs.items, todayISO())
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/homecare')} data-testid="homecare-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <House size={18} style={{ color: ACCENT }} />بيتي وصيانتي
          {sum.serviceOverdue > 0 && <span className="text-xs text-red-700 font-bold">{sum.serviceOverdue} صيانة متأخرة</span>}
        </p>
        {sum.next
          ? <p className="text-sm">أقرب موعد: <b>{sum.next.item.name}</b> — {sum.next.kind === 'service' ? 'صيانة' : 'انتهاء ضمان'} {fmtDate(sum.next.date)} ({daysLabel(sum.next.daysLeft)})</p>
          : <p className="text-sm text-ink/60">{sum.count ? `${sum.count} عنصرًا في البيت، لا مواعيد قريبة` : 'سجّل أجهزة بيتك وضماناتها ومواعيد صيانتها'}</p>}
      </Card>
    </button>
  )
}
