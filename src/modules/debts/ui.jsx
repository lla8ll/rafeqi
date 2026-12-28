import Combined from '../unified/Combined.jsx'
import { Siblings } from '../unified/Shared.jsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HandCoins, Plus, BellRing, Check, Pencil, ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Textarea, Chip, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { useCollection, useStore } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtMoney, fmtDate, todayISO } from '../../core/format.js'
import { permission, askPermission, canNotify, notifyOnce } from '../../core/notify.js'
import {
  NS, ACCENT, DIRECTIONS, STATUS_LABELS, normalizeDebt, paymentsOf, remaining,
  installmentSchedule, nextDue, debtStatus, summary, dueAlerts, buildPaymentTx,
} from './logic.js'

const useDebts = () => useCollection(NS, 'items', [])
const usePayments = () => useCollection(NS, 'payments', [])
function useCurrency() {
  const [settings] = useStore('finance', 'settings', { currency: 'SAR' })
  return settings?.currency || 'SAR'
}

function useDueAlerts(debts, payments) {
  const today = todayISO()
  useEffect(() => {
    if (permission() !== 'granted') return
    for (const a of dueAlerts(debts, payments, today)) {
      const when = a.daysLeft < 0 ? `متأخر ${-a.daysLeft} يوم` : a.daysLeft === 0 ? 'اليوم' : a.daysLeft === 1 ? 'غدًا' : `بعد ${a.daysLeft} يوم`
      const dir = a.debt.direction === 'owedByMe' ? 'عليك لـ' : 'لك عند'
      notifyOnce(NS, a.tag, `موعد دين: ${dir}${a.debt.person}`, `${when} · ${fmtMoney(a.amount)} · ${fmtDate(a.date)}`)
    }
  }, [debts, payments, today])
}

const daysLabel = (left) => left == null ? '' : left < 0 ? `متأخر ${-left} يوم` : left === 0 ? 'اليوم' : left === 1 ? 'غدًا' : `بعد ${left} يوم`
const statusCls = {
  settled: 'bg-emerald-50 text-emerald-700', overdue: 'bg-red-50 text-red-700',
  dueSoon: 'bg-amber-50 text-amber-700', open: 'bg-sand-100 text-ink/60',
}

function DebtSheet({ open, onClose, initial, currency, onSave }) {
  const blank = {
    person: '', direction: 'owedByMe', principal: '', date: todayISO(), mode: 'single',
    dueDate: '', count: 12, instAmount: '', dueDay: 1, remindDays: 3, note: '',
  }
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    if (initial) {
      const d = normalizeDebt(initial)
      setF({
        ...d, mode: d.installments ? 'installments' : 'single',
        count: d.installments?.count ?? 12, instAmount: d.installments?.amount ?? '',
        dueDay: d.installments?.dueDay ?? 1,
      })
    } else setF(blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id])
  const set = (p) => setF((x) => ({ ...x, ...p }))

  const save = () => {
    if (!f.person.trim()) return setErr('اكتب اسم الشخص.')
    if (!(+f.principal > 0)) return setErr('اكتب مبلغًا أصليًا أكبر من صفر.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return setErr('اختر تاريخ الالتزام.')
    if (f.mode === 'installments' && !(+f.instAmount > 0)) return setErr('اكتب مبلغ القسط.')
    onSave(normalizeDebt({
      ...f, principal: +f.principal, remindDays: +f.remindDays,
      dueDate: f.mode === 'single' ? f.dueDate : '',
      installments: f.mode === 'installments'
        ? { count: +f.count, amount: +f.instAmount, dueDay: +f.dueDay } : null,
    }))
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل التزام' : 'التزام جديد'}
      footer={<Button className="w-full" onClick={save} data-testid="debt-save">حفظ</Button>}>
      <Field label="الشخص"><Input value={f.person} placeholder="مثال: أبو فهد" data-testid="debt-person" onChange={(e) => set({ person: e.target.value })} /></Field>
      <div className="flex gap-1.5 mb-3" role="group" aria-label="الاتجاه">
        {DIRECTIONS.map((d) => (
          <Chip key={d.id} active={f.direction === d.id} onClick={() => set({ direction: d.id })}>{d.label}</Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`المبلغ الأصلي (${currency})`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.principal} placeholder="0" data-testid="debt-principal" onChange={(e) => set({ principal: e.target.value })} /></Field>
        <Field label="تاريخ الالتزام"><Input type="date" dir="ltr" value={f.date} data-testid="debt-date" onChange={(e) => set({ date: e.target.value })} /></Field>
      </div>
      <Field label="طريقة السداد">
        <Select value={f.mode} data-testid="debt-mode" onChange={(e) => set({ mode: e.target.value })}>
          <option value="single">موعد سداد واحد (اختياري)</option>
          <option value="installments">أقساط شهرية</option>
        </Select>
      </Field>
      {f.mode === 'single'
        ? <Field label="موعد السداد (اختياري)"><Input type="date" dir="ltr" value={f.dueDate} data-testid="debt-due" onChange={(e) => set({ dueDate: e.target.value })} /></Field>
        : (
          <div className="grid grid-cols-3 gap-2">
            <Field label="عدد الأقساط"><Input type="number" min="1" max="600" dir="ltr" value={f.count} data-testid="debt-count" onChange={(e) => set({ count: e.target.value })} /></Field>
            <Field label={`مبلغ القسط (${currency})`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.instAmount} placeholder="0" data-testid="debt-inst-amount" onChange={(e) => set({ instAmount: e.target.value })} /></Field>
            <Field label="يوم الاستحقاق"><Input type="number" min="1" max="31" dir="ltr" value={f.dueDay} data-testid="debt-due-day" onChange={(e) => set({ dueDay: e.target.value })} /></Field>
          </div>
        )}
      <Field label="تنبيه قبل الموعد (أيام)"><Input type="number" min="0" max="90" dir="ltr" value={f.remindDays} onChange={(e) => set({ remindDays: e.target.value })} /></Field>
      <Field label="ملاحظة (اختياري)"><Textarea value={f.note} placeholder="سبب أو تفاصيل تذكّرك" onChange={(e) => set({ note: e.target.value })} /></Field>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

function PaymentSheet({ open, onClose, debt, currency, onSave }) {
  const [f, setF] = useState({ amount: '', date: todayISO(), note: '', recordFinance: false })
  const [err, setErr] = useState('')
  useEffect(() => { if (open) { setF({ amount: '', date: todayISO(), note: '', recordFinance: false }); setErr('') } }, [open])
  if (!debt) return null
  const save = () => {
    if (!(+f.amount > 0)) return setErr('اكتب مبلغ الدفعة.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return setErr('اختر تاريخ الدفعة.')
    onSave({ debtId: debt.id, amount: +f.amount, date: f.date, note: f.note }, f.recordFinance)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={`دفعة — ${debt.person}`}
      footer={<Button className="w-full" onClick={save} data-testid="pay-save">تسجيل الدفعة</Button>}>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`المبلغ (${currency})`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.amount} placeholder="0" data-testid="pay-amount" onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="التاريخ"><Input type="date" dir="ltr" value={f.date} data-testid="pay-date" onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <Field label="ملاحظة (اختياري)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      <label className="flex items-center gap-2 text-sm font-bold mb-2">
        <input type="checkbox" checked={f.recordFinance} data-testid="pay-finance"
          onChange={(e) => setF({ ...f, recordFinance: e.target.checked })} />
        سجّلها أيضًا في «حساباتي» ({debt.direction === 'owedByMe' ? 'مصروف' : 'دخل'})
      </label>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

export default function DebtsPage() {
  const debts = useDebts()
  const payments = usePayments()
  const txs = useCollection('finance', 'transactions', [])
  const currency = useCurrency()
  const [sheet, setSheet] = useState(null)
  const [payFor, setPayFor] = useState(null)
  const [filter, setFilter] = useState('all')
  const [toast, setToast] = useState('')
  const [perm, setPerm] = useState(permission())
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])
  useDueAlerts(debts.items, payments.items)

  const today = todayISO()
  const sum = useMemo(() => summary(debts.items, payments.items, today), [debts.items, payments.items, today])
  const sorted = useMemo(() => {
    const rank = { overdue: 0, dueSoon: 1, open: 2, settled: 3 }
    return debts.items.map(normalizeDebt)
      .filter((d) => filter === 'all' || d.direction === filter)
      .sort((a, b) => rank[debtStatus(a, payments.items, today)] - rank[debtStatus(b, payments.items, today)]
        || (nextDue(a, payments.items)?.date || '9999').localeCompare(nextDue(b, payments.items)?.date || '9999'))
  }, [debts.items, payments.items, today, filter])

  const addPayment = (p, recordFinance) => {
    const saved = payments.add(p)
    if (recordFinance && payFor) {
      const tx = buildPaymentTx(payFor, saved)
      txs.setItems((l) => (l.some((t) => t.id === tx.id) ? l : [tx, ...l]))
      setToast(`سُجّلت الدفعة وسُجّلت في «حساباتي» ${tx.type === 'expense' ? 'مصروفًا' : 'دخلًا'}`)
    } else setToast('سُجّلت الدفعة')
  }

  return (
    <Page title="ديوني وأقساطي" subtitle="من يدين لك ومن تدين له — سجل خاص على جهازك" icon={HandCoins} accent={ACCENT} back="/"
      actions={<IconButton label="التزام جديد" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <Siblings ids={['finance']} />
      <Combined />
      <div className="space-y-3 pb-6">
        <Card className="p-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-xs text-ink/55 font-bold">لي عند الناس</p><p className="font-extrabold text-emerald-700" data-testid="debts-to-me">{fmtMoney(sum.owedToMe, currency)}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">عليّ للناس</p><p className="font-extrabold text-red-700" data-testid="debts-by-me">{fmtMoney(sum.owedByMe, currency)}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">الصافي</p><p className="font-extrabold" data-testid="debts-net">{fmtMoney(sum.net, currency)}</p></div>
          </div>
          {sum.nextDue && (
            <p className="text-sm mt-3 pt-3 border-t border-sand-200/70">
              أقرب موعد: <b>{sum.nextDue.debt.person}</b> · {fmtMoney(sum.nextDue.amount, currency)} · {fmtDate(sum.nextDue.date)} ({daysLabel(sum.nextDue.daysLeft)})
              {sum.overdueCount > 0 && <span className="text-red-700 font-bold"> · {sum.overdueCount} متأخر</span>}
            </p>
          )}
        </Card>

        {canNotify() && perm !== 'granted' && (
          <Card className="p-3 flex items-center gap-2">
            <BellRing size={18} style={{ color: ACCENT }} />
            <p className="flex-1 text-sm">فعّل الإشعارات ليصلك تنبيه قبل كل موعد سداد والتطبيق مفتوح.</p>
            <Button size="sm" variant="soft" onClick={async () => setPerm(await askPermission())}>تفعيل</Button>
          </Card>
        )}

        <div className="flex gap-1.5" role="group" aria-label="تصفية">
          <Chip active={filter === 'all'} onClick={() => setFilter('all')}>الكل</Chip>
          {DIRECTIONS.map((d) => <Chip key={d.id} active={filter === d.id} onClick={() => setFilter(d.id)}>{d.label}</Chip>)}
        </div>

        {sorted.length === 0 && (
          <Empty icon={HandCoins} title="لا التزامات بعد" text="سجّل أول دين أو قسط لتعرف ما لك وما عليك ومواعيد السداد."
            action={<Button onClick={() => setSheet({})}><Plus size={18} />التزام جديد</Button>} />
        )}

        {sorted.map((d) => {
          const { paid, left, overpaid } = remaining(d, payments.items)
          const st = debtStatus(d, payments.items, today)
          const due = nextDue(d, payments.items)
          const pays = paymentsOf(payments.items, d.id)
          const pct = d.principal > 0 ? Math.min(100, Math.round((paid / d.principal) * 100)) : 0
          return (
            <Card key={d.id} className={cx('p-4', st === 'settled' && 'opacity-70')} data-testid="debt-card">
              <div className="flex items-start gap-3">
                <span className="grid place-items-center size-11 rounded-2xl bg-sand-100 shrink-0" aria-hidden style={{ color: ACCENT }}>
                  {d.direction === 'owedToMe' ? <ArrowDownLeft size={22} /> : <ArrowUpRight size={22} />}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold truncate">{d.person}
                    <span className="text-xs text-ink/50 font-bold"> · {d.direction === 'owedToMe' ? 'لي عنده' : 'عليّ له'}</span>
                  </p>
                  <p className="text-sm text-ink/60">
                    الأصلي {fmtMoney(d.principal, currency)} · سُدّد {fmtMoney(paid, currency)} · المتبقي <b>{fmtMoney(left, currency)}</b>
                    {overpaid > 0 && <span className="text-emerald-700 font-bold"> · فائض {fmtMoney(overpaid, currency)}</span>}
                  </p>
                  {due && <p className="text-sm text-ink/60">
                    {due.installment ? `القسط ${due.installment} من ${due.count}` : 'موعد السداد'}: {fmtDate(due.date)} · {fmtMoney(due.amount, currency)}
                  </p>}
                  {d.installments && <p className="text-xs text-ink/50">{installmentSchedule(d).length} قسطًا شهريًا بيوم {d.installments.dueDay}</p>}
                  {d.note && <p className="text-sm text-ink/60 mt-1">{d.note}</p>}
                </div>
                <span className={cx('text-xs font-bold rounded-full px-2 py-1 shrink-0', statusCls[st])}>{STATUS_LABELS[st]}</span>
              </div>
              <div className="h-2 rounded-full bg-sand-100 mt-3 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`سُدّد ${pct}٪`}>
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: ACCENT }} />
              </div>
              {pays.length > 0 && (
                <ul className="text-sm text-ink/60 mt-2 space-y-0.5">
                  {pays.slice(0, 4).map((p) => (
                    <li key={p.id} className="flex items-center gap-2">
                      <span>{fmtDate(p.date)} · {fmtMoney(p.amount, currency)}{p.note ? ` · ${p.note}` : ''}</span>
                      <DeleteButton label="" onConfirm={() => payments.remove(p.id)} />
                    </li>
                  ))}
                  {pays.length > 4 && <li className="text-xs">و{pays.length - 4} دفعات أقدم…</li>}
                </ul>
              )}
              <div className="flex flex-wrap gap-1.5 mt-3">
                {left > 0 && <Button size="sm" onClick={() => setPayFor(d)} data-testid="debt-pay"><Check size={15} />تسجيل دفعة</Button>}
                <Button size="sm" variant="ghost" onClick={() => setSheet(d)} aria-label={`تعديل ${d.person}`}><Pencil size={15} />تعديل</Button>
                <DeleteButton label="" onConfirm={() => { debts.remove(d.id); pays.forEach((p) => payments.remove(p.id)) }} />
              </div>
            </Card>
          )
        })}
        <p className="text-[11px] text-ink/50 px-1">
          هذا سجل شخصي خاص على جهازك لتذكيرك فقط — ليس وثيقة قانونية ولا إثباتًا أمام أي جهة، ولا يُشارك أو يُرسل لأي طرف.
          تسجيل الدفعة في «حساباتي» اختياري بضغطة، والتنبيه يعمل والتطبيق مفتوح فقط.
        </p>
      </div>
      <DebtSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        currency={currency} onSave={(v) => (sheet?.id ? debts.update(sheet.id, v) : debts.add(v))} />
      <PaymentSheet open={payFor !== null} onClose={() => setPayFor(null)} debt={payFor}
        currency={currency} onSave={addPayment} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function DebtsWidget() {
  const debts = useDebts()
  const payments = usePayments()
  const currency = useCurrency()
  const nav = useNavigate()
  useDueAlerts(debts.items, payments.items)
  const sum = summary(debts.items, payments.items, todayISO())
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/debts')} data-testid="debts-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <HandCoins size={18} style={{ color: ACCENT }} />ديوني وأقساطي
          {sum.openCount > 0 && <span className="text-xs text-ink/50 font-bold">لي {fmtMoney(sum.owedToMe, currency)} · عليّ {fmtMoney(sum.owedByMe, currency)}</span>}
        </p>
        {sum.nextDue
          ? <p className="text-sm">أقرب موعد: <b>{sum.nextDue.debt.person}</b> · {fmtMoney(sum.nextDue.amount, currency)} · {fmtDate(sum.nextDue.date)} ({daysLabel(sum.nextDue.daysLeft)})</p>
          : <p className="text-sm text-ink/60">لا التزامات قائمة — سجّل دينًا أو قسطًا</p>}
      </Card>
    </button>
  )
}
