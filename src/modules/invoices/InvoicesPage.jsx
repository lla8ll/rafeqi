import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ReceiptText, FileText, Plus, Search, Pencil, Printer, Check, Send,
  ArrowLeftRight, Wallet, Building2, Trash2, AlertTriangle, Eye,
} from 'lucide-react'
import {
  Page, Card, Button, Chip, Sheet, Field, Input, Textarea, Select, Empty,
  DeleteButton, Toast, PhotoPicker, BlobImage, cx,
} from '../../components/ui.jsx'
import { useCollection, useStore, saveBlob, deleteBlob, compressImage, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { todayISO, addDaysISO, fmtDate, fmtShortDate, fmtMoney } from '../../core/format.js'
import {
  TYPES, typeOf, STATUSES, statusLabel, calcTotals, effectiveStatus, allocateNumber,
  quoteToInvoice, filterDocs, summarize, financeIncomeTx, isRecordedInFinance,
  validateDoc, emptyIssuer, lineTotalHalalas, fromHalalas,
} from './logic.js'

export const NS = 'invoices'
export const ACCENT = '#7a1f2b'
const money = (n) => fmtMoney(n, 'SAR')
const STATUS_STYLE = {
  draft: 'bg-sand-100 text-ink/70',
  sent: 'bg-amber-100 text-amber-800',
  paid: 'bg-emerald-100 text-emerald-700',
  overdue: 'bg-red-100 text-red-700',
}
const TEMPLATES = [
  { id: 'classic', label: 'كلاسيكي' },
  { id: 'minimal', label: 'بسيط' },
]

// ---------- ورقة المستند (معاينة = مطبوع، فاتحة دائمًا بألوان صريحة) ----------
function InvoiceSheet({ doc, issuer, template }) {
  const t = calcTotals(doc)
  const st = effectiveStatus(doc, todayISO())
  const classic = template !== 'minimal'
  return (
    <div className="invoice-sheet mx-auto w-full max-w-[210mm] bg-[#ffffff] text-[#2b1a1c] shadow-[0_2px_16px_rgb(94_21_32/.14)] border border-[#f6e4d0] rounded-2xl print:rounded-none overflow-hidden" dir="rtl">
      {classic ? (
        <div className="bg-[#7a1f2b] text-[#ffffff] px-6 py-5 flex items-start gap-4">
          {issuer.logoId && (
            <span className="size-16 shrink-0 rounded-xl bg-[#ffffff] overflow-hidden grid place-items-center">
              <BlobImage id={issuer.logoId} alt="شعار المُصدِر" className="size-full object-contain" />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xl font-extrabold leading-tight">{issuer.name || 'اسم المُصدِر'}</p>
            <p className="text-sm text-[#f5dde0] mt-1" dir="auto">
              {[issuer.phone, issuer.email].filter(Boolean).join(' · ')}
            </p>
            {issuer.taxNumber && <p className="text-sm text-[#f5dde0]">الرقم الضريبي: <span dir="ltr">{issuer.taxNumber}</span></p>}
            {issuer.address && <p className="text-sm text-[#f5dde0]">{issuer.address}</p>}
          </div>
          <div className="text-end shrink-0">
            <p className="text-2xl font-extrabold">{typeOf(doc.type).label}</p>
            <p className="font-bold text-[#ffb35f]" dir="ltr">{doc.number}</p>
          </div>
        </div>
      ) : (
        <div className="px-6 pt-6 pb-4 border-b-4 border-[#f2711c] flex items-start gap-4">
          {issuer.logoId && (
            <span className="size-16 shrink-0 rounded-xl bg-[#fff3e6] overflow-hidden grid place-items-center">
              <BlobImage id={issuer.logoId} alt="شعار المُصدِر" className="size-full object-contain" />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xl font-extrabold text-[#7a1f2b] leading-tight">{issuer.name || 'اسم المُصدِر'}</p>
            <p className="text-sm text-[#6b4a4f] mt-1" dir="auto">
              {[issuer.phone, issuer.email].filter(Boolean).join(' · ')}
            </p>
            {issuer.taxNumber && <p className="text-sm text-[#6b4a4f]">الرقم الضريبي: <span dir="ltr">{issuer.taxNumber}</span></p>}
            {issuer.address && <p className="text-sm text-[#6b4a4f]">{issuer.address}</p>}
          </div>
          <div className="text-end shrink-0">
            <p className="text-2xl font-extrabold text-[#2b1a1c]">{typeOf(doc.type).label}</p>
            <p className="font-bold text-[#d85a10]" dir="ltr">{doc.number}</p>
          </div>
        </div>
      )}

      <div className="px-6 py-5">
        <div className="flex flex-wrap gap-4 justify-between mb-5">
          <div className={cx('rounded-xl px-4 py-3 min-w-52', classic ? 'bg-[#fbf1f2]' : 'bg-[#fff6ec]')}>
            <p className="text-xs font-bold text-[#8e2737] mb-1">{doc.type === 'quote' ? 'عرض سعر إلى' : 'فاتورة إلى'}</p>
            <p className="font-extrabold">{doc.client?.name}</p>
            {doc.client?.phone && <p className="text-sm text-[#6b4a4f]" dir="auto">{doc.client.phone}</p>}
            {doc.client?.email && <p className="text-sm text-[#6b4a4f]" dir="auto">{doc.client.email}</p>}
            {doc.client?.address && <p className="text-sm text-[#6b4a4f]">{doc.client.address}</p>}
          </div>
          <dl className="text-sm space-y-1.5">
            <div className="flex gap-3"><dt className="font-bold text-[#6b4a4f]">تاريخ الإصدار</dt><dd>{fmtDate(doc.issueDate, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
            {doc.dueDate && <div className="flex gap-3"><dt className="font-bold text-[#6b4a4f]">{doc.type === 'quote' ? 'صالح حتى' : 'تاريخ الاستحقاق'}</dt><dd>{fmtDate(doc.dueDate, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>}
            <div className="flex gap-3"><dt className="font-bold text-[#6b4a4f]">الحالة</dt><dd className="font-extrabold">{statusLabel(st)}</dd></div>
            {doc.sourceQuoteNumber && <div className="flex gap-3"><dt className="font-bold text-[#6b4a4f]">من عرض سعر</dt><dd dir="ltr">{doc.sourceQuoteNumber}</dd></div>}
          </dl>
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className={classic ? 'bg-[#7a1f2b] text-[#ffffff]' : 'bg-[#fff3e6] text-[#7a1f2b]'}>
              <th className="text-start font-extrabold px-3 py-2.5 rounded-s-xl">الوصف</th>
              <th className="font-extrabold px-3 py-2.5 w-20">الكمية</th>
              <th className="font-extrabold px-3 py-2.5 w-28">سعر الوحدة</th>
              <th className="font-extrabold px-3 py-2.5 w-28 rounded-e-xl">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {(doc.items || []).map((it) => (
              <tr key={it.id} className="border-b border-[#f6e4d0]">
                <td className="px-3 py-2.5 font-bold break-words">{it.description}</td>
                <td className="px-3 py-2.5 text-center" dir="ltr">{it.qty}</td>
                <td className="px-3 py-2.5 text-center">{money(it.price)}</td>
                <td className="px-3 py-2.5 text-center font-bold">{money(fromHalalas(lineTotalHalalas(it)))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end mt-4">
          <dl className="w-72 max-w-full text-sm space-y-1.5">
            <div className="flex justify-between"><dt className="text-[#6b4a4f] font-bold">المجموع الفرعي</dt><dd>{money(t.subtotal)}</dd></div>
            {t.discount > 0 && (
              <div className="flex justify-between"><dt className="text-[#6b4a4f] font-bold">الخصم{doc.discountType === 'percent' ? ` (${doc.discountValue}٪)` : ''}</dt><dd className="text-[#d85a10]">−{money(t.discount)}</dd></div>
            )}
            <div className="flex justify-between"><dt className="text-[#6b4a4f] font-bold">ضريبة القيمة المضافة ({t.vatRate}٪)</dt><dd>{money(t.vat)}</dd></div>
            <div className={cx('flex justify-between items-center rounded-xl px-3 py-2.5 mt-2', classic ? 'bg-[#7a1f2b] text-[#ffffff]' : 'bg-[#fff3e6] text-[#7a1f2b]')}>
              <dt className="font-extrabold">الإجمالي المستحق</dt>
              <dd className="font-extrabold text-lg" data-testid="sheet-total">{money(t.total)}</dd>
            </div>
          </dl>
        </div>

        {doc.notes && (
          <div className="mt-5 rounded-xl bg-[#fffaf4] border border-[#f6e4d0] px-4 py-3">
            <p className="text-xs font-bold text-[#8e2737] mb-1">ملاحظات</p>
            <p className="text-sm whitespace-pre-wrap leading-relaxed">{doc.notes}</p>
          </div>
        )}
        <p className="mt-6 text-center text-xs text-[#a08a8e]">أُنشئت بـ«رفيقي» — بياناتك على جهازك</p>
      </div>
    </div>
  )
}

// ---------- محرر مستند ----------
const blankItem = () => ({ id: uid(), description: '', qty: 1, price: '' })
const blankForm = (type) => ({
  type, status: 'draft',
  client: { name: '', phone: '', email: '', address: '' },
  items: [blankItem()],
  discountType: 'none', discountValue: '', vatRate: 15,
  issueDate: todayISO(), dueDate: addDaysISO(14), notes: '',
})

function DocSheet({ open, initial, onClose, onSave }) {
  const [f, setF] = useState(() => blankForm('invoice'))
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open) return
    setError('')
    setF(initial ? {
      ...blankForm(initial.type), ...initial,
      client: { name: '', phone: '', email: '', address: '', ...(initial.client || {}) },
      items: (initial.items?.length ? initial.items : [blankItem()]).map((i) => ({ ...i })),
    } : blankForm(initial?.type || 'invoice'))
  }, [open, initial])
  if (!open) return null
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const setClient = (patch) => setF((x) => ({ ...x, client: { ...x.client, ...patch } }))
  const setItem = (id, patch) => setF((x) => ({ ...x, items: x.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
  const totals = calcTotals(f)
  const save = () => {
    const clean = {
      ...f,
      client: { name: f.client.name.trim(), phone: f.client.phone.trim(), email: f.client.email.trim(), address: f.client.address.trim() },
      items: f.items.filter((i) => String(i.description).trim())
        .map((i) => ({ id: i.id, description: String(i.description).trim(), qty: +i.qty || 0, price: +i.price || 0 })),
      discountValue: +f.discountValue || 0,
      vatRate: f.vatRate === '' ? 15 : +f.vatRate || 0,
      notes: f.notes.trim(),
    }
    const err = validateDoc(clean)
    if (err) { setError(err); return }
    onSave(clean)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose}
      title={initial?.id ? `تعديل ${typeOf(f.type).label} ${initial.number || ''}` : `${typeOf(f.type).label} جديد`}
      footer={<Button className="w-full" onClick={save}><Check size={18} />حفظ</Button>}>
      {!initial?.id && (
        <div className="flex gap-2 mb-4" role="tablist" aria-label="نوع المستند">
          {TYPES.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={f.type === t.id}
              onClick={() => set({ type: t.id })}
              className={cx('flex-1 h-11 rounded-xl font-extrabold border transition',
                f.type === t.id ? 'bg-maroon-700 text-white border-maroon-700' : 'bg-white border-sand-200 text-ink/70')}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      <Field label="اسم العميل *">
        <Input value={f.client.name} onChange={(e) => setClient({ name: e.target.value })} placeholder="مثال: شركة النور" />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="جوال العميل"><Input value={f.client.phone} onChange={(e) => setClient({ phone: e.target.value })} inputMode="tel" dir="auto" /></Field>
        <Field label="بريد العميل"><Input value={f.client.email} onChange={(e) => setClient({ email: e.target.value })} inputMode="email" dir="auto" /></Field>
      </div>
      <Field label="عنوان العميل (اختياري)"><Input value={f.client.address} onChange={(e) => setClient({ address: e.target.value })} /></Field>

      <p className="font-extrabold mb-2">البنود</p>
      {f.items.map((it, idx) => (
        <div key={it.id} className="rounded-2xl border border-sand-200 bg-white p-3 mb-2">
          <div className="flex items-center gap-2 mb-2">
            <Input aria-label={`وصف البند ${idx + 1}`} value={it.description}
              onChange={(e) => setItem(it.id, { description: e.target.value })} placeholder="وصف البند" />
            {f.items.length > 1 && (
              <button type="button" aria-label="حذف البند" className="shrink-0 grid place-items-center size-9 rounded-full text-red-600 hover:bg-red-50"
                onClick={() => set({ items: f.items.filter((i) => i.id !== it.id) })}><Trash2 size={16} /></button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 items-end">
            <Field label="الكمية">
              <Input aria-label={`كمية البند ${idx + 1}`} type="number" min="0" step="any" inputMode="decimal"
                value={it.qty} onChange={(e) => setItem(it.id, { qty: e.target.value })} dir="ltr" />
            </Field>
            <Field label="سعر الوحدة">
              <Input aria-label={`سعر البند ${idx + 1}`} type="number" min="0" step="any" inputMode="decimal"
                value={it.price} onChange={(e) => setItem(it.id, { price: e.target.value })} dir="ltr" />
            </Field>
            <p className="pb-3 text-sm font-extrabold text-center">{money(fromHalalas(lineTotalHalalas(it)))}</p>
          </div>
        </div>
      ))}
      <Button variant="soft" size="sm" className="mb-4" onClick={() => set({ items: [...f.items, blankItem()] })}>
        <Plus size={15} />بند جديد
      </Button>

      <div className="grid grid-cols-2 gap-2">
        <Field label="الخصم">
          <Select value={f.discountType} onChange={(e) => set({ discountType: e.target.value })} aria-label="نوع الخصم">
            <option value="none">بدون خصم</option>
            <option value="percent">نسبة ٪</option>
            <option value="amount">مبلغ</option>
          </Select>
        </Field>
        <Field label={f.discountType === 'percent' ? 'نسبة الخصم ٪' : 'مبلغ الخصم'}>
          <Input type="number" min="0" step="any" inputMode="decimal" disabled={f.discountType === 'none'}
            value={f.discountValue} onChange={(e) => set({ discountValue: e.target.value })} dir="ltr" aria-label="قيمة الخصم" />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Field label="الضريبة ٪">
          <Input type="number" min="0" max="100" step="any" inputMode="decimal" value={f.vatRate}
            onChange={(e) => set({ vatRate: e.target.value })} dir="ltr" aria-label="نسبة ضريبة القيمة المضافة" />
        </Field>
        <Field label="تاريخ الإصدار">
          <Input type="date" value={f.issueDate} onChange={(e) => set({ issueDate: e.target.value })} aria-label="تاريخ الإصدار" />
        </Field>
        <Field label={f.type === 'quote' ? 'صالح حتى' : 'الاستحقاق'}>
          <Input type="date" value={f.dueDate} onChange={(e) => set({ dueDate: e.target.value })} aria-label="تاريخ الاستحقاق" />
        </Field>
      </div>
      <Field label="الحالة" hint="«متأخرة» تُحسب تلقائيًا بعد تاريخ الاستحقاق إن لم تُدفع">
        <Select value={f.status} onChange={(e) => set({ status: e.target.value })} aria-label="الحالة">
          <option value="draft">مسودة</option>
          <option value="sent">مُرسلة</option>
          <option value="paid">مدفوعة</option>
        </Select>
      </Field>
      <Field label="ملاحظات (اختياري)">
        <Textarea value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="شروط دفع، بيانات تحويل…" />
      </Field>

      <Card className="p-3 text-sm space-y-1">
        <p className="flex justify-between"><span className="text-ink/60 font-bold">المجموع الفرعي</span><span>{money(totals.subtotal)}</span></p>
        {totals.discount > 0 && <p className="flex justify-between"><span className="text-ink/60 font-bold">الخصم (قبل الضريبة)</span><span>−{money(totals.discount)}</span></p>}
        <p className="flex justify-between"><span className="text-ink/60 font-bold">ضريبة القيمة المضافة ({totals.vatRate}٪)</span><span>{money(totals.vat)}</span></p>
        <p className="flex justify-between font-extrabold text-base pt-1 border-t border-sand-200">
          <span>الإجمالي</span><span data-testid="editor-total">{money(totals.total)}</span>
        </p>
      </Card>
      {error && <p className="text-sm font-bold text-red-700 mt-3" role="alert">{error}</p>}
    </Sheet>
  )
}

// ---------- بيانات المُصدِر ----------
function IssuerSheet({ open, issuer, onClose, onSave, notify }) {
  const [f, setF] = useState(emptyIssuer())
  const pickedRef = useRef([])
  useEffect(() => { if (open) { setF({ ...emptyIssuer(), ...issuer }); pickedRef.current = [] } }, [open, issuer])
  if (!open) return null
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const pick = async (file) => {
    try {
      const blob = await compressImage(file, 512)
      const id = `invoices-logo-${uid()}`
      await saveBlob(id, blob)
      pickedRef.current.push(id)
      set({ logoId: id })
    } catch { notify('تعذّرت قراءة الصورة') }
  }
  const save = async () => {
    // شعار قديم استُبدل أو أُزيل: احذف ملفه المحلي
    if (issuer.logoId && issuer.logoId !== f.logoId) await deleteBlob(issuer.logoId).catch(() => {})
    onSave({ ...f, name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), taxNumber: f.taxNumber.trim(), address: f.address.trim() })
    onClose()
  }
  const close = async () => {
    for (const id of pickedRef.current) if (id !== issuer.logoId) await deleteBlob(id).catch(() => {})
    onClose()
  }
  return (
    <Sheet open={open} onClose={close} title="بيانات المُصدِر"
      footer={<Button className="w-full" onClick={save}><Check size={18} />حفظ البيانات</Button>}>
      <p className="text-sm text-ink/60 mb-3">تُحفظ مرة واحدة وتظهر على كل فواتيرك وعروض أسعارك — على جهازك فقط.</p>
      <Field label="الاسم / المنشأة"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="مثال: استوديو عبدالله" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="الجوال"><Input value={f.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" dir="auto" /></Field>
        <Field label="البريد"><Input value={f.email} onChange={(e) => set({ email: e.target.value })} inputMode="email" dir="auto" /></Field>
      </div>
      <Field label="الرقم الضريبي (اختياري)"><Input value={f.taxNumber} onChange={(e) => set({ taxNumber: e.target.value })} dir="auto" /></Field>
      <Field label="العنوان (اختياري)"><Input value={f.address} onChange={(e) => set({ address: e.target.value })} /></Field>
      <Field label="الشعار (اختياري، محلي)">
        <PhotoPicker photoId={f.logoId} onPick={pick} onClear={() => set({ logoId: null })} />
      </Field>
    </Sheet>
  )
}

// ---------- الصفحة ----------
export default function InvoicesPage() {
  const docs = useCollection(NS, 'documents')
  const [issuer, setIssuer] = useStore(NS, 'issuer', emptyIssuer())
  const [counters, setCounters] = useStore(NS, 'counters', { invoice: 0, quote: 0 })
  const [settings, setSettings] = useStore(NS, 'settings', { template: 'classic' })
  const [financeTxs, setFinanceTxs] = useStore('finance', 'transactions', [])
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [editing, setEditing] = useState(null) // null مغلق | {type} جديد | مستند
  const [selectedId, setSelectedId] = useState(null)
  const [issuerOpen, setIssuerOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  const today = todayISO()

  useEffect(() => { if (newOpen) { setEditing({ type: 'invoice' }); setNewOpen(false) } }, [newOpen, setNewOpen])

  const summary = useMemo(() => summarize(docs.items, today), [docs.items, today])
  const listed = useMemo(
    () => filterDocs(docs.items, { query, type: typeFilter, status: statusFilter }, today),
    [docs.items, query, typeFilter, statusFilter, today],
  )
  const selected = docs.items.find((d) => d.id === selectedId) || null

  const saveDoc = (clean) => {
    if (editing?.id) {
      docs.update(editing.id, { ...clean, paidDate: clean.status === 'paid' ? (editing.paidDate || today) : undefined })
      setToast('حُفظ المستند')
    } else {
      const alloc = allocateNumber(counters, clean.type, docs.items)
      setCounters(alloc.counters)
      const created = docs.add({
        ...clean, number: alloc.number, seq: alloc.seq,
        paidDate: clean.status === 'paid' ? today : undefined,
      })
      setSelectedId(created.id)
      setToast(`أُنشئ ${typeOf(clean.type).label} ${alloc.number}`)
    }
  }

  const setStatus = (doc, status) => {
    docs.update(doc.id, { status, paidDate: status === 'paid' ? today : undefined })
    setToast(status === 'paid' ? 'عُلّمت مدفوعة' : status === 'sent' ? 'عُلّمت مُرسلة' : 'أُعيدت مسودة')
  }

  const convert = (quote) => {
    const alloc = allocateNumber(counters, 'invoice', docs.items)
    setCounters(alloc.counters)
    const created = docs.add(quoteToInvoice(quote, {
      number: alloc.number, seq: alloc.seq, issueDate: today, dueDate: addDaysISO(14),
    }))
    setSelectedId(created.id)
    setToast(`حُوّل العرض إلى فاتورة ${alloc.number} (مسودة)`)
  }

  const recordIncome = (doc) => {
    if (isRecordedInFinance(financeTxs, doc.id)) { setToast('مسجّلة في حساباتي من قبل'); return }
    const tx = { ...financeIncomeTx(doc, doc.paidDate || today), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    setFinanceTxs((l) => [tx, ...l])
    setToast('سُجّلت دخلًا في حساباتي')
  }

  // ----- معاينة مستند واحد (الطباعة منها) -----
  if (selected) {
    const st = effectiveStatus(selected, today)
    const recorded = isRecordedInFinance(financeTxs, selected.id)
    return (
      <Page title={`${typeOf(selected.type).label} ${selected.number}`} subtitle={selected.client?.name}
        icon={ReceiptText} accent={ACCENT}>
        <div className="print:hidden flex flex-wrap items-center gap-2 mb-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)}>رجوع للقائمة</Button>
          <span className={cx('rounded-full px-2.5 py-1 text-xs font-extrabold', STATUS_STYLE[st])}>{statusLabel(st)}</span>
          <span className="flex-1" />
          {TEMPLATES.map((t) => (
            <Chip key={t.id} active={settings.template === t.id}
              onClick={() => setSettings((s) => ({ ...s, template: t.id }))}>قالب {t.label}</Chip>
          ))}
        </div>
        <InvoiceSheet doc={selected} issuer={issuer} template={settings.template} />
        <div className="print:hidden mt-4 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => window.print()}><Printer size={17} />طباعة / حفظ PDF</Button>
            <Button variant="soft" onClick={() => setEditing(selected)}><Pencil size={16} />تعديل</Button>
            {selected.type === 'quote' && (
              <Button variant="soft" onClick={() => convert(selected)}><ArrowLeftRight size={16} />تحويل لفاتورة</Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {selected.status === 'draft' && (
              <Button variant="outline" size="sm" onClick={() => setStatus(selected, 'sent')}><Send size={15} />تعليم مُرسلة</Button>
            )}
            {selected.status !== 'paid' && (
              <Button variant="outline" size="sm" onClick={() => setStatus(selected, 'paid')}><Check size={15} />تعليم مدفوعة</Button>
            )}
            {selected.type === 'invoice' && selected.status === 'paid' && (
              <Button variant={recorded ? 'ghost' : 'ember'} size="sm" disabled={recorded} onClick={() => recordIncome(selected)}>
                <Wallet size={15} />{recorded ? 'مسجّلة في حساباتي ✓' : 'تسجيل دخل في حساباتي'}
              </Button>
            )}
            <DeleteButton label="حذف المستند" onConfirm={() => { docs.remove(selected.id); setSelectedId(null); setToast('حُذف المستند — رقمه لا يُعاد استخدامه') }} />
          </div>
          <p className="text-[11px] text-ink/50">المطبوع مطابق لهذه المعاينة وفاتح دائمًا حتى في الوضع الليلي. في الآيفون: «طباعة» ← شارك ← «حفظ في الملفات»، وفي الكمبيوتر اختر «حفظ كـ PDF».</p>
        </div>
        <DocSheet open={!!editing} initial={editing} onClose={() => setEditing(null)} onSave={saveDoc} />
        <Toast message={toast} onDone={() => setToast('')} />
      </Page>
    )
  }

  // ----- القائمة -----
  return (
    <Page title="فواتيري" subtitle="فواتير وعروض أسعار عربية" icon={ReceiptText} accent={ACCENT}
      actions={<Button size="sm" onClick={() => setEditing({ type: 'invoice' })}><Plus size={16} />فاتورة</Button>}>
      <div className="grid grid-cols-3 gap-2 mb-3">
        <Card className="p-3 text-center">
          <p className="text-[11px] font-bold text-ink/55">مستحق</p>
          <p className="font-extrabold">{money(summary.outstanding)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] font-bold text-ink/55">متأخر ({summary.overdueCount})</p>
          <p className={cx('font-extrabold', summary.overdueCount && 'text-red-600')}>{money(summary.overdueTotal)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] font-bold text-ink/55">مدفوع</p>
          <p className="font-extrabold text-emerald-700">{money(summary.paidTotal)}</p>
        </Card>
      </div>

      <Card className="p-3 mb-3 flex items-center gap-3">
        <span className="grid place-items-center size-10 rounded-xl bg-maroon-50 text-maroon-700 shrink-0 overflow-hidden">
          {issuer.logoId
            ? <BlobImage id={issuer.logoId} alt="" className="size-full object-contain" fallback={<Building2 size={19} />} />
            : <Building2 size={19} />}
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-extrabold truncate">{issuer.name || 'بيانات المُصدِر غير مكتملة'}</p>
          <p className="text-xs text-ink/55 truncate">
            {[issuer.phone, issuer.email, issuer.taxNumber && `ضريبي ${issuer.taxNumber}`].filter(Boolean).join(' · ') || 'اسمك وجوالك وبريدك تظهر على الفاتورة'}
          </p>
        </div>
        <Button variant="soft" size="sm" onClick={() => setIssuerOpen(true)}><Pencil size={14} />بياناتي</Button>
      </Card>

      <div className="flex gap-2 mb-3">
        <Button className="flex-1" onClick={() => setEditing({ type: 'invoice' })}><ReceiptText size={17} />فاتورة جديدة</Button>
        <Button variant="soft" className="flex-1" onClick={() => setEditing({ type: 'quote' })}><FileText size={17} />عرض سعر جديد</Button>
      </div>

      <div className="relative mb-2">
        <Search size={17} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث برقم أو عميل أو بند…"
          className="ps-9" aria-label="بحث في الفواتير" />
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-2 pb-0.5">
        <Chip active={typeFilter === 'all'} onClick={() => setTypeFilter('all')}>الكل</Chip>
        {TYPES.map((t) => (
          <Chip key={t.id} active={typeFilter === t.id} onClick={() => setTypeFilter(t.id)}>{t.label === 'فاتورة' ? 'فواتير' : 'عروض سعر'}</Chip>
        ))}
        <span className="w-px bg-sand-200 shrink-0" />
        <Chip active={statusFilter === 'all'} onClick={() => setStatusFilter('all')}>كل الحالات</Chip>
        {STATUSES.map((s) => (
          <Chip key={s.id} active={statusFilter === s.id} onClick={() => setStatusFilter(s.id)}>{s.label}</Chip>
        ))}
      </div>

      {!docs.items.length ? (
        <Empty icon={ReceiptText} title="لا فواتير بعد"
          text="أكمل بيانات المُصدِر مرة واحدة، ثم أنشئ أول فاتورة أو عرض سعر — ترقيم تلقائي وضريبة 15٪ وطباعة PDF نظيفة."
          action={<Button onClick={() => setEditing({ type: 'invoice' })}><Plus size={16} />فاتورة جديدة</Button>} />
      ) : !listed.length ? (
        <Empty icon={Search} title="لا نتائج" text="جرّب بحثًا أو تصفية مختلفة." />
      ) : (
        <div>
          {listed.map((d) => {
            const st = effectiveStatus(d, today)
            const t = calcTotals(d)
            return (
              <button key={d.id} type="button" className="w-full text-start" onClick={() => setSelectedId(d.id)}
                aria-label={`فتح ${typeOf(d.type).label} ${d.number}`}>
                <Card className="p-3 mb-2 flex items-center gap-3 active:scale-[.99] transition">
                  <span className={cx('grid place-items-center size-10 rounded-xl shrink-0',
                    d.type === 'quote' ? 'bg-ember-50 text-ember-600' : 'bg-maroon-50 text-maroon-700')}>
                    {d.type === 'quote' ? <FileText size={19} /> : <ReceiptText size={19} />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2">
                      <b className="truncate">{d.client?.name}</b>
                      <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-extrabold shrink-0', STATUS_STYLE[st])}>{statusLabel(st)}</span>
                    </span>
                    <span className="block text-xs text-ink/55 mt-0.5">
                      <span dir="ltr">{d.number}</span> · {typeOf(d.type).label} · إصدار {fmtShortDate(d.issueDate)}
                      {d.dueDate && <> · استحقاق {fmtShortDate(d.dueDate)}</>}
                    </span>
                  </span>
                  <span className="text-end shrink-0">
                    <b className="block">{money(t.total)}</b>
                    <span className="text-[11px] text-ink/50 inline-flex items-center gap-0.5"><Eye size={11} />معاينة</span>
                  </span>
                </Card>
              </button>
            )
          })}
        </div>
      )}
      <p className="text-[11px] text-ink/50 mt-2">بيانات فواتيرك على جهازك، وتدخل النسخة الاحتياطية والمزامنة الاختيارية مثل بقية الأقسام — لا تغادر الجهاز إلا بها.</p>

      <DocSheet open={!!editing} initial={editing} onClose={() => setEditing(null)} onSave={saveDoc} />
      <IssuerSheet open={issuerOpen} issuer={issuer} onClose={() => setIssuerOpen(false)}
        onSave={(v) => { setIssuer(v); setToast('حُفظت بيانات المُصدِر') }} notify={setToast} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

// ---------- ويدجت الرئيسية: مستحق/متأخر ----------
export function InvoicesWidget() {
  const docs = useCollection(NS, 'documents')
  const nav = useNavigate()
  const today = todayISO()
  const s = summarize(docs.items, today)
  if (!docs.items.length) return null
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/invoices')}>
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <ReceiptText size={18} style={{ color: ACCENT }} />فواتيري
          {s.overdueCount > 0 && (
            <span className="text-xs font-extrabold text-red-600 inline-flex items-center gap-1">
              <AlertTriangle size={13} />{s.overdueCount} متأخرة
            </span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span>مستحق <b>{money(s.outstanding)}</b></span>
          {s.overdueCount > 0 && <span className="text-red-600">متأخر <b>{money(s.overdueTotal)}</b></span>}
          {s.draftCount > 0 && <span className="text-ink/60">مسودات {s.draftCount}</span>}
        </div>
        {s.nextDue && (
          <p className="text-xs text-ink/60 mt-1">
            أقرب استحقاق: <span dir="ltr">{s.nextDue.number}</span> {s.nextDue.clientName} — {fmtShortDate(s.nextDue.dueDate)}
          </p>
        )}
      </Card>
    </button>
  )
}
