import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, Plus, Pencil, Check, X, ExternalLink, Hourglass, BadgeCheck } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Textarea, Chip, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { useCollection, useStore } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtMoney, fmtDate, todayISO } from '../../core/format.js'
import { NS, ACCENT, PRIORITIES, priorityLabel, normalizeWish, maturity, summary, sortWishes, buildWishTx } from './logic.js'

const useWishes = () => useCollection(NS, 'items', [])
function useCurrency() {
  const [s] = useStore('finance', 'settings', { currency: 'SAR' })
  return s?.currency || 'SAR'
}

function WishSheet({ open, onClose, initial, currency, onSave }) {
  const blank = { title: '', price: '', url: '', priority: 'mid', reason: '', waitDays: '' }
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    setF(initial ? { ...normalizeWish(initial), price: initial.price || '', waitDays: initial.waitDays || '' } : blank)
  }, [open, initial?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const save = () => {
    if (!f.title.trim()) return setErr('اكتب اسم الأمنية.')
    if (f.url.trim() && !/^https?:\/\//i.test(f.url.trim())) return setErr('الرابط يجب أن يبدأ بـ http أو https.')
    onSave(normalizeWish({
      ...f, price: +f.price || 0, waitDays: +f.waitDays || null,
      addedAt: initial?.addedAt || todayISO(), status: initial?.status || 'waiting',
    }))
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل أمنية' : 'أمنية جديدة'}
      footer={<Button className="w-full" onClick={save} data-testid="wish-save">حفظ</Button>}>
      <Field label="الأمنية"><Input value={f.title} placeholder="مثال: سماعات عزل ضوضاء" data-testid="wish-title" onChange={(e) => set({ title: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`السعر المتوقع (${currency})`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.price} placeholder="0" data-testid="wish-price" onChange={(e) => set({ price: e.target.value })} /></Field>
        <Field label="لا شراء قبل (يوم، اختياري)" hint="قاعدة انتظار ضد الاندفاع"><Input type="number" min="1" max="3650" dir="ltr" value={f.waitDays} placeholder="مثال: 30" data-testid="wish-wait" onChange={(e) => set({ waitDays: e.target.value })} /></Field>
      </div>
      <div className="flex gap-1.5 mb-3" role="group" aria-label="الأولوية">
        {PRIORITIES.map((p) => <Chip key={p.id} active={f.priority === p.id} onClick={() => set({ priority: p.id })}>أولوية {p.label}</Chip>)}
      </div>
      <Field label="رابط (اختياري، يُحفظ كما هو دون جلب سعر)"><Input dir="ltr" value={f.url} placeholder="https://…" onChange={(e) => set({ url: e.target.value })} /></Field>
      <Field label="لماذا تريدها؟ (اختياري)"><Textarea value={f.reason} placeholder="السبب أو المناسبة — راجعه بعد مدة الانتظار" onChange={(e) => set({ reason: e.target.value })} /></Field>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

function BuySheet({ open, onClose, wish, currency, onSave }) {
  const [f, setF] = useState({ price: '', date: todayISO(), recordFinance: true })
  useEffect(() => { if (open && wish) setF({ price: wish.price || '', date: todayISO(), recordFinance: true }) }, [open, wish?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!wish) return null
  return (
    <Sheet open={open} onClose={onClose} title={`اشتريتها — ${wish.title}`}
      footer={<Button className="w-full" onClick={() => { onSave(+f.price || 0, f.date, f.recordFinance); onClose() }} data-testid="buy-save">تأكيد الشراء والأرشفة</Button>}>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`السعر الفعلي (${currency})`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.price} placeholder="0" data-testid="buy-price" onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
        <Field label="تاريخ الشراء"><Input type="date" dir="ltr" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm font-bold mb-2">
        <input type="checkbox" checked={f.recordFinance} data-testid="buy-finance"
          onChange={(e) => setF({ ...f, recordFinance: e.target.checked })} />
        سجّله مصروفًا في «حساباتي»
      </label>
    </Sheet>
  )
}

function CancelSheet({ open, onClose, wish, onSave }) {
  const [reason, setReason] = useState('')
  useEffect(() => { if (open) setReason('') }, [open])
  if (!wish) return null
  return (
    <Sheet open={open} onClose={onClose} title={`إلغاء — ${wish.title}`}
      footer={<Button className="w-full" onClick={() => { onSave(reason); onClose() }} data-testid="cancel-save">إلغاء الأمنية</Button>}>
      <Field label="لماذا ألغيتها؟ (اختياري، لتتعلم من قرارك)">
        <Textarea value={reason} placeholder="مثال: اكتشفت أن عندي بديلًا يكفي" onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Sheet>
  )
}

export default function WishlistPage() {
  const wishes = useWishes()
  const txs = useCollection('finance', 'transactions', [])
  const currency = useCurrency()
  const [sheet, setSheet] = useState(null)
  const [buyFor, setBuyFor] = useState(null)
  const [cancelFor, setCancelFor] = useState(null)
  const [filter, setFilter] = useState('waiting')
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])

  const today = todayISO()
  const sum = useMemo(() => summary(wishes.items, today), [wishes.items, today])
  const sorted = useMemo(() => sortWishes(wishes.items, today)
    .filter((w) => filter === 'all' || w.status === filter), [wishes.items, today, filter])

  const buy = (price, date, recordFinance) => {
    wishes.update(buyFor.id, { status: 'bought', boughtAt: date, price: price || buyFor.price })
    if (recordFinance) {
      const tx = buildWishTx(buyFor, date, price)
      if (tx.amount > 0) txs.setItems((l) => (l.some((t) => t.id === tx.id) ? l : [tx, ...l]))
      setToast('مبارك! أُرشفت الأمنية وسُجّل الشراء في «حساباتي»')
    } else setToast('مبارك! أُرشفت الأمنية مشتراة')
  }

  return (
    <Page title="أمنياتي" subtitle="مشتريات مؤجلة بقاعدة انتظار ضد الاندفاع" icon={Sparkles} accent={ACCENT} back="/"
      actions={<IconButton label="أمنية جديدة" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <div className="space-y-3 pb-6">
        <Card className="p-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-xs text-ink/55 font-bold">أمنيات منتظرة</p><p className="font-extrabold" data-testid="wish-count">{sum.waitingCount}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">إجماليها المتوقع</p><p className="font-extrabold">{fmtMoney(sum.waitingTotal, currency)}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">نضجت بعد الانتظار</p><p className="font-extrabold" style={{ color: ACCENT }} data-testid="wish-mature">{sum.matureCount} · {fmtMoney(sum.matureTotal, currency)}</p></div>
          </div>
        </Card>

        <div className="flex gap-1.5" role="group" aria-label="تصفية">
          <Chip active={filter === 'waiting'} onClick={() => setFilter('waiting')}>منتظرة</Chip>
          <Chip active={filter === 'bought'} onClick={() => setFilter('bought')}>اشتريتها</Chip>
          <Chip active={filter === 'cancelled'} onClick={() => setFilter('cancelled')}>ملغاة</Chip>
          <Chip active={filter === 'all'} onClick={() => setFilter('all')}>الكل</Chip>
        </div>

        {sorted.length === 0 && (
          <Empty icon={Sparkles} title="لا أمنيات هنا" text="أضف ما تتمنى شراءه مع قاعدة انتظار، وراجع قرارك بعد انقضائها بهدوء."
            action={<Button onClick={() => setSheet({})}><Plus size={18} />أمنية جديدة</Button>} />
        )}

        {sorted.map((w) => {
          const m = maturity(w, today)
          return (
            <Card key={w.id} className={cx('p-4', w.status !== 'waiting' && 'opacity-70')} data-testid="wish-card">
              <div className="flex items-start gap-3">
                <span className="grid place-items-center size-11 rounded-2xl bg-sand-100 shrink-0" aria-hidden style={{ color: ACCENT }}>
                  {w.status === 'bought' ? <BadgeCheck size={22} /> : w.status === 'cancelled' ? <X size={22} /> : m.mature ? <Sparkles size={22} /> : <Hourglass size={22} />}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold truncate">{w.title}
                    <span className="text-xs text-ink/50 font-bold"> · أولوية {priorityLabel(w.priority)}</span>
                  </p>
                  <p className="text-sm text-ink/60">
                    {w.price > 0 && <>{fmtMoney(w.price, currency)} · </>}
                    أُضيفت {fmtDate(w.addedAt)}
                    {w.status === 'waiting' && (m.mature
                      ? <span className="font-bold" style={{ color: ACCENT }}> · ناضجة للقرار</span>
                      : <span className="font-bold text-amber-700"> · انتظر حتى {fmtDate(m.waitUntil)} (بقي {m.daysLeft} يوم)</span>)}
                    {w.status === 'bought' && <> · اشتريتها {fmtDate(w.boughtAt)}</>}
                    {w.status === 'cancelled' && w.cancelReason && <> · أُلغيت: {w.cancelReason}</>}
                  </p>
                  {w.reason && <p className="text-sm text-ink/60 mt-1">{w.reason}</p>}
                  {w.url && (
                    <a href={w.url} target="_blank" rel="noreferrer" className="text-sm font-bold inline-flex items-center gap-1 mt-1" style={{ color: ACCENT }}>
                      <ExternalLink size={14} />رابط المنتج
                    </a>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {w.status === 'waiting' && (
                  <>
                    <Button size="sm" onClick={() => setBuyFor(w)} data-testid="wish-buy"><Check size={15} />اشتريتها</Button>
                    <Button size="sm" variant="ghost" onClick={() => setCancelFor(w)}><X size={15} />إلغاء</Button>
                  </>
                )}
                {w.status !== 'waiting' && (
                  <Button size="sm" variant="soft" onClick={() => wishes.update(w.id, { status: 'waiting', boughtAt: '', cancelReason: '' })}>إعادتها للانتظار</Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setSheet(w)} aria-label={`تعديل ${w.title}`}><Pencil size={15} />تعديل</Button>
                <DeleteButton label="" onConfirm={() => wishes.remove(w.id)} />
              </div>
            </Card>
          )
        })}
        <p className="text-[11px] text-ink/50 px-1">لا تُجلب أسعار من أي متجر — السعر والرابط كما كتبتهما أنت، وقرار الشراء لك بعد مدة الانتظار.</p>
      </div>
      <WishSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        currency={currency} onSave={(v) => (sheet?.id ? wishes.update(sheet.id, v) : wishes.add(v))} />
      <BuySheet open={buyFor !== null} onClose={() => setBuyFor(null)} wish={buyFor} currency={currency} onSave={buy} />
      <CancelSheet open={cancelFor !== null} onClose={() => setCancelFor(null)} wish={cancelFor}
        onSave={(reason) => { wishes.update(cancelFor.id, { status: 'cancelled', cancelReason: reason }); setToast('أُلغيت الأمنية — قرار مدروس') }} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function WishlistWidget() {
  const wishes = useWishes()
  const currency = useCurrency()
  const nav = useNavigate()
  const sum = summary(wishes.items, todayISO())
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/wishes')} data-testid="wishlist-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Sparkles size={18} style={{ color: ACCENT }} />أمنياتي
        </p>
        <p className="text-sm">
          {sum.waitingCount
            ? <>{sum.waitingCount} أمنية منتظرة بـ{fmtMoney(sum.waitingTotal, currency)}
              {sum.matureCount > 0 && <> · <b>{sum.matureCount} نضجت</b> للقرار</>}</>
            : 'أضف أمنية بقاعدة انتظار بدل الشراء المندفع'}
        </p>
      </Card>
    </button>
  )
}
