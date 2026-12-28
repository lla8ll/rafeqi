import Combined from '../unified/Combined.jsx'
import { Siblings } from '../unified/Shared.jsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Wallet, Plus, Utensils, Car, Home, Receipt, ShoppingBag, HeartPulse, Clapperboard, Shapes,
  PiggyBank, Gift, Briefcase, GraduationCap, Baby, Sparkles, TrendingUp, TrendingDown,
  Download, Repeat, SkipForward, AlertTriangle, ChevronRight, ChevronLeft, Search, SlidersHorizontal, Pencil,
} from 'lucide-react'
import { Page, Card, Button, Tabs, Chip, Sheet, Field, Input, Select, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { useCollection, useStore, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, fmtMoney, todayISO } from '../../core/format.js'
import {
  DEFAULT_CATEGORIES, CURRENCIES, monthKey, shiftMonth, monthSummary, compareMonths,
  expenseByCategory, budgetRows, budgetStatus, recurringDue, recurringTransaction,
  dueDateForPeriod, filterTransactions, toCSV, donutSegments,
} from './logic.js'

export const NS = 'finance'
export const ACCENT = '#047857'

const CAT_ICONS = {
  utensils: Utensils, car: Car, home: Home, receipt: Receipt, bag: ShoppingBag,
  health: HeartPulse, clapper: Clapperboard, shapes: Shapes, wallet: Wallet,
  piggy: PiggyBank, gift: Gift, briefcase: Briefcase, graduation: GraduationCap, baby: Baby, sparkles: Sparkles,
}
const ICON_LABELS = { utensils: 'طعام', car: 'سيارة', home: 'منزل', receipt: 'فاتورة', bag: 'تسوق', health: 'صحة', clapper: 'ترفيه', shapes: 'أشكال', wallet: 'محفظة', piggy: 'ادخار', gift: 'هدية', briefcase: 'عمل', graduation: 'تعليم', baby: 'طفل', sparkles: 'أخرى' }
const COLOR_CHOICES = ['#ea580c', '#0369a1', '#7c3aed', '#b45309', '#db2777', '#059669', '#0891b2', '#64748b', '#dc2626', '#65a30d', '#4f46e5', '#0f766e']

const FALLBACK_CAT = { id: 'other', label: 'أخرى', icon: 'shapes', color: '#64748b' }

function useFinance() {
  const txs = useCollection(NS, 'transactions')
  const recurring = useCollection(NS, 'recurring')
  const [categories, setCategories] = useStore(NS, 'categories', DEFAULT_CATEGORIES)
  const [budgets, setBudgets] = useStore(NS, 'budgets', {})
  const [settings, setSettings] = useStore(NS, 'settings', { currency: 'SAR' })
  const currency = settings?.currency || 'SAR'
  const catOf = (id) => (categories || []).find((c) => c.id === id) || FALLBACK_CAT
  return { txs, recurring, categories: categories || [], setCategories, budgets: budgets || {}, setBudgets, settings, setSettings, currency, catOf }
}

/** توليد المعاملات المتكررة المستحقة تلقائيًا عند فتح القسم أو الرئيسية */
function useGenerateRecurring(f, onGenerated) {
  const { txs, recurring } = f
  useEffect(() => {
    const today = todayISO()
    const fresh = []
    for (const rec of recurring.items) {
      for (const d of recurringDue(rec, today, txs.items)) fresh.push(recurringTransaction(rec, d.period, d.date))
    }
    if (!fresh.length) return
    txs.setItems((l) => {
      const ids = new Set(l.map((t) => t.id))
      const add = fresh.filter((t) => !ids.has(t.id))
      return add.length ? [...add, ...l] : l
    })
    onGenerated?.(fresh.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recurring.items, txs.items])
}

function CatBadge({ cat, size = 36 }) {
  const Icon = CAT_ICONS[cat.icon] || Shapes
  return (
    <span className="grid place-items-center rounded-xl shrink-0" style={{ width: size, height: size, background: `${cat.color}22`, color: cat.color }}>
      <Icon size={size * 0.52} />
    </span>
  )
}

function TxSheet({ open, onClose, initial, categories, currency, defaultDate, onSave, onDelete }) {
  const blank = { type: 'expense', amount: '', categoryId: categories[0]?.id || 'other', date: defaultDate || todayISO(), note: '' }
  const [form, setForm] = useState(blank)
  useEffect(() => {
    if (open) setForm(initial ? { ...blank, ...initial, amount: String(initial.amount ?? '') } : { ...blank, date: defaultDate || todayISO() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (p) => setForm((x) => ({ ...x, ...p }))
  const valid = +form.amount > 0 && form.date
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل المعاملة' : 'معاملة جديدة'}
      footer={
        <div className="flex gap-2">
          {initial && onDelete && <DeleteButton onConfirm={() => { onDelete(initial.id); onClose() }} />}
          <Button className="flex-1" style={{ background: ACCENT }} disabled={!valid}
            onClick={() => { onSave({ type: form.type, amount: Math.round(+form.amount * 100) / 100, categoryId: form.categoryId, date: form.date, note: form.note.trim() }); onClose() }}>
            حفظ
          </Button>
        </div>
      }>
      <div className="flex gap-1 p-1 bg-sand-100 rounded-2xl mb-4" role="tablist" aria-label="نوع المعاملة">
        {[['expense', 'مصروف', TrendingDown], ['income', 'دخل', TrendingUp]].map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={form.type === id} onClick={() => set({ type: id })}
            className={cx('flex-1 h-10 rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition', form.type === id ? 'bg-white shadow-sm' : 'text-ink/60')}
            style={form.type === id ? { color: id === 'income' ? ACCENT : '#b91c1c' } : undefined}>
            <Icon size={17} />{label}
          </button>
        ))}
      </div>
      <Field label={`المبلغ (${currency})`}>
        <Input type="number" inputMode="decimal" min="0" step="any" autoFocus={!initial} value={form.amount}
          placeholder="0" className="text-2xl font-extrabold h-14 text-center" onChange={(e) => set({ amount: e.target.value })} />
      </Field>
      <Field label="التصنيف">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => {
            const Icon = CAT_ICONS[c.icon] || Shapes
            const active = form.categoryId === c.id
            return (
              <button key={c.id} type="button" aria-pressed={active} onClick={() => set({ categoryId: c.id })}
                className={cx('h-9 px-3 rounded-full text-sm font-bold border flex items-center gap-1.5 transition active:scale-95', !active && 'bg-white border-sand-200 text-ink/70')}
                style={active ? { background: `${c.color}22`, borderColor: c.color, color: c.color } : undefined}>
                <Icon size={15} />{c.label}
              </button>
            )
          })}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="التاريخ"><Input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
        <Field label="ملاحظة (اختياري)"><Input value={form.note} placeholder="مثال: غداء مع العائلة" onChange={(e) => set({ note: e.target.value })} /></Field>
      </div>
    </Sheet>
  )
}

function Donut({ rows, catOf, currency, total }) {
  const R = 42, C = 2 * Math.PI * R
  const segs = donutSegments(rows)
  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0">
        <svg viewBox="0 0 110 110" className="size-32" role="img" aria-label="رسم المصروف حسب التصنيف">
          <circle cx="55" cy="55" r={R} fill="none" strokeWidth="15" className="stroke-sand-200" />
          {segs.map((s) => (
            <circle key={s.categoryId} cx="55" cy="55" r={R} fill="none" strokeWidth="15"
              stroke={catOf(s.categoryId).color}
              strokeDasharray={`${Math.max(0, s.share * C - 1.5)} ${C}`}
              strokeDashoffset={-s.start * C}
              transform="rotate(-90 55 55)" />
          ))}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[11px] text-ink/55 font-bold">مصروف الشهر</p>
            <p className="font-extrabold leading-tight px-2">{fmtMoney(total, currency)}</p>
          </div>
        </div>
      </div>
      <ul className="flex-1 min-w-0 space-y-1.5">
        {rows.map((r) => {
          const cat = catOf(r.categoryId)
          return (
            <li key={r.categoryId} className="flex items-center gap-2 text-sm">
              <span className="size-2.5 rounded-full shrink-0" style={{ background: cat.color }} />
              <span className="flex-1 truncate font-bold">{cat.label}</span>
              <span className="text-ink/55 text-xs">{Math.round(r.share * 100)}٪</span>
              <span className="font-extrabold">{fmtMoney(r.total, currency)}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function BudgetBar({ row, currency }) {
  const color = row.level === 'over' ? '#dc2626' : row.level === 'warn' ? '#d97706' : ACCENT
  return (
    <div>
      <div className="h-2.5 rounded-full bg-sand-200 overflow-hidden" role="progressbar" aria-valuenow={Math.min(row.pct, 100)} aria-valuemin="0" aria-valuemax="100">
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(row.ratio * 100, 100)}%`, background: color }} />
      </div>
      <p className="text-xs mt-1 font-bold" style={{ color }}>
        {row.level === 'over'
          ? `تجاوزت الميزانية بـ ${fmtMoney(-row.remaining, currency)} (${row.pct}٪)`
          : row.level === 'warn'
            ? `تنبيه: وصلت ${row.pct}٪ من الميزانية — باقي ${fmtMoney(row.remaining, currency)}`
            : `باقي ${fmtMoney(row.remaining, currency)} (${row.pct}٪ مستخدم)`}
      </p>
    </div>
  )
}

function RecurringSheet({ open, onClose, initial, categories, currency, onSave, onDelete }) {
  const blank = { type: 'expense', amount: '', categoryId: categories[0]?.id || 'other', note: '', dayOfMonth: 1, startMonth: monthKey(todayISO()), active: true, skipped: [] }
  const [form, setForm] = useState(blank)
  useEffect(() => {
    if (open) setForm(initial ? { ...blank, ...initial, amount: String(initial.amount ?? '') } : blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (p) => setForm((x) => ({ ...x, ...p }))
  const valid = +form.amount > 0 && form.startMonth && +form.dayOfMonth >= 1 && +form.dayOfMonth <= 31
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل معاملة متكررة' : 'معاملة متكررة جديدة'}
      footer={
        <div className="flex gap-2">
          {initial && onDelete && <DeleteButton onConfirm={() => { onDelete(initial.id); onClose() }} />}
          <Button className="flex-1" style={{ background: ACCENT }} disabled={!valid}
            onClick={() => {
              onSave({
                type: form.type, amount: Math.round(+form.amount * 100) / 100, categoryId: form.categoryId,
                note: form.note.trim(), dayOfMonth: Math.min(31, Math.max(1, Math.round(+form.dayOfMonth))),
                startMonth: form.startMonth, active: form.active !== false, skipped: form.skipped || [],
              })
              onClose()
            }}>حفظ</Button>
        </div>
      }>
      <p className="text-sm text-ink/60 mb-3">تُولَّد تلقائيًا كل شهر في يومها عند فتح رفيقي (الإيجار، الراتب، الاشتراكات…).</p>
      <div className="flex gap-1.5 mb-3">
        <Chip type="button" active={form.type === 'expense'} onClick={() => set({ type: 'expense' })}>مصروف</Chip>
        <Chip type="button" active={form.type === 'income'} onClick={() => set({ type: 'income' })}>دخل</Chip>
      </div>
      <Field label={`المبلغ (${currency})`}><Input type="number" inputMode="decimal" min="0" step="any" value={form.amount} placeholder="0" onChange={(e) => set({ amount: e.target.value })} /></Field>
      <Field label="التصنيف">
        <Select value={form.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </Select>
      </Field>
      <Field label="الاسم / ملاحظة"><Input value={form.note} placeholder="مثال: إيجار الشقة" onChange={(e) => set({ note: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="يوم الشهر" hint="31 تعني آخر يوم في الشهر القصير"><Input type="number" min="1" max="31" value={form.dayOfMonth} onChange={(e) => set({ dayOfMonth: e.target.value })} /></Field>
        <Field label="يبدأ من شهر"><Input type="month" value={form.startMonth} onChange={(e) => set({ startMonth: e.target.value })} /></Field>
      </div>
    </Sheet>
  )
}

function CategorySheet({ open, onClose, initial, onSave, onDelete }) {
  const [form, setForm] = useState({ label: '', icon: 'shapes', color: COLOR_CHOICES[5] })
  useEffect(() => { if (open) setForm(initial ? { ...initial } : { label: '', icon: 'shapes', color: COLOR_CHOICES[5] }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setForm((x) => ({ ...x, ...p }))
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل التصنيف' : 'تصنيف جديد'}
      footer={
        <div className="flex gap-2">
          {initial && onDelete && <DeleteButton onConfirm={() => { onDelete(initial.id); onClose() }} />}
          <Button className="flex-1" style={{ background: ACCENT }} disabled={!form.label.trim()}
            onClick={() => { onSave({ label: form.label.trim(), icon: form.icon, color: form.color }); onClose() }}>حفظ</Button>
        </div>
      }>
      <Field label="الاسم"><Input value={form.label} placeholder="مثال: راتب" autoFocus={!initial} onChange={(e) => set({ label: e.target.value })} /></Field>
      <Field label="الأيقونة">
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(CAT_ICONS).map(([name, Icon]) => (
            <button key={name} type="button" aria-label={ICON_LABELS[name]} aria-pressed={form.icon === name} onClick={() => set({ icon: name })}
              className={cx('size-10 grid place-items-center rounded-xl border transition active:scale-95', form.icon === name ? 'border-transparent text-white' : 'bg-white border-sand-200 text-ink/70')}
              style={form.icon === name ? { background: form.color } : undefined}>
              <Icon size={19} />
            </button>
          ))}
        </div>
      </Field>
      <Field label="اللون">
        <div className="flex flex-wrap gap-1.5">
          {COLOR_CHOICES.map((c) => (
            <button key={c} type="button" aria-label={`لون ${c}`} aria-pressed={form.color === c} onClick={() => set({ color: c })}
              className={cx('size-9 rounded-full transition active:scale-95', form.color === c && 'ring-2 ring-offset-2 ring-ink/40')} style={{ background: c }} />
          ))}
        </div>
      </Field>
    </Sheet>
  )
}

export default function FinancePage({ module }) {
  const f = useFinance()
  const { txs, recurring, categories, budgets, currency, catOf } = f
  const [tab, setTab] = useState('overview')
  const [month, setMonth] = useState(() => monthKey(todayISO()))
  const [txOpen, setTxOpen] = useNewParam()
  const [editingTx, setEditingTx] = useState(null)
  const [recOpen, setRecOpen] = useState(false)
  const [editingRec, setEditingRec] = useState(null)
  const [catOpen, setCatOpen] = useState(false)
  const [editingCat, setEditingCat] = useState(null)
  const [toast, setToast] = useState('')
  const [filters, setFilters] = useState({ query: '', type: 'all', categoryId: 'all', from: '', to: '', min: '', max: '' })
  const [allMonths, setAllMonths] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  useGenerateRecurring(f, (n) => setToast(`وُلّدت ${n} معاملة متكررة مستحقة`))

  const summary = useMemo(() => monthSummary(txs.items, month), [txs.items, month])
  const cmp = useMemo(() => compareMonths(txs.items, month), [txs.items, month])
  const byCat = useMemo(() => expenseByCategory(txs.items, month), [txs.items, month])
  const rows = useMemo(() => budgetRows(txs.items, month, budgets), [txs.items, month, budgets])
  const alerts = rows.filter((r) => r.level === 'warn' || r.level === 'over')
  const listed = useMemo(() => {
    const base = allMonths ? txs.items : txs.items.filter((t) => monthKey(t.date) === month)
    return filterTransactions(base, filters, categories)
  }, [txs.items, month, allMonths, filters, categories])
  const monthLabel = fmtDate(`${month}-15`, { month: 'long', year: 'numeric' })
  const isCurrentMonth = month === monthKey(todayISO())

  const exportCSV = () => {
    const blob = new Blob([toCSV(listed, categories, currency)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rafeqi-finance-${allMonths ? 'all' : month}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    setToast('صُدّر ملف CSV')
  }

  const skipCurrentMonth = (rec) => {
    const period = monthKey(todayISO())
    const skipped = rec.skipped || []
    if (skipped.includes(period)) {
      recurring.update(rec.id, { skipped: skipped.filter((p) => p !== period) })
      setToast('أُلغي تخطي هذا الشهر')
    } else {
      // إن وُلّدت معاملة هذا الشهر نحذفها مع التخطي
      const gen = txs.items.find((t) => t.recurringId === rec.id && t.period === period)
      if (gen) txs.remove(gen.id)
      recurring.update(rec.id, { skipped: [...skipped, period] })
      setToast('تُخطّي هذا الشهر')
    }
  }

  const deleteCategory = (id) => {
    f.setCategories((l) => l.filter((c) => c.id !== id))
    // إعادة إسناد معاملات التصنيف المحذوف ومتكرراته إلى «أخرى» إن وُجدت
    if (categories.some((c) => c.id === 'other' && id !== 'other')) {
      txs.setItems((l) => l.map((t) => (t.categoryId === id ? { ...t, categoryId: 'other' } : t)))
      recurring.setItems((l) => l.map((r) => (r.categoryId === id ? { ...r, categoryId: 'other' } : r)))
    }
    const next = { ...budgets }
    delete next[id]
    f.setBudgets(next)
  }

  return (
    <Page title={module.title} subtitle="مصروفاتك ودخلك وميزانيتك — على جهازك" icon={Wallet} accent={ACCENT}
      actions={<Button size="sm" style={{ background: ACCENT }} onClick={() => { setEditingTx(null); setTxOpen(true) }}><Plus size={16} />معاملة</Button>}>
      <Siblings ids={['debts']} />
      <Combined />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'overview', label: 'الملخص' },
        { id: 'budget', label: 'الميزانية', count: alerts.length || null },
        { id: 'recurring', label: 'المتكررة', count: recurring.items.length || null },
        { id: 'settings', label: 'التصنيفات' },
      ]} />

      {(tab === 'overview' || tab === 'budget') && (
        <div className="flex items-center justify-between mb-3">
          <Button variant="ghost" size="sm" aria-label="الشهر الماضي" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronRight size={18} /></Button>
          <p className="font-extrabold">{monthLabel}{isCurrentMonth && <span className="text-xs font-bold text-ink/50"> · الشهر الحالي</span>}</p>
          <Button variant="ghost" size="sm" aria-label="الشهر التالي" disabled={isCurrentMonth} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronLeft size={18} /></Button>
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Card className="p-3 text-center">
              <p className="text-[11px] font-bold text-ink/55 flex items-center justify-center gap-1"><TrendingUp size={13} style={{ color: ACCENT }} />الدخل</p>
              <p className="font-extrabold mt-0.5" data-testid="finance-income">{fmtMoney(summary.income, currency)}</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="text-[11px] font-bold text-ink/55 flex items-center justify-center gap-1"><TrendingDown size={13} className="text-red-600" />المصروف</p>
              <p className="font-extrabold mt-0.5" data-testid="finance-expense">{fmtMoney(summary.expense, currency)}</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="text-[11px] font-bold text-ink/55">الباقي</p>
              <p className={cx('font-extrabold mt-0.5', summary.balance < 0 && 'text-red-600')} data-testid="finance-balance">{fmtMoney(summary.balance, currency)}</p>
            </Card>
          </div>

          {(cmp.previous.expense > 0 || cmp.previous.income > 0) && (
            <p className="text-sm text-ink/65 text-center">
              مقارنة بالشهر الماضي: المصروف{' '}
              <b className={cmp.expenseDelta > 0 ? 'text-red-600' : ''} style={cmp.expenseDelta < 0 ? { color: ACCENT } : undefined}>
                {cmp.expenseDelta > 0 ? 'زاد' : cmp.expenseDelta < 0 ? 'نقص' : 'ثابت'} {cmp.expenseDelta !== 0 && fmtMoney(Math.abs(cmp.expenseDelta), currency)}
                {cmp.expenseDeltaPct != null && cmp.expenseDelta !== 0 && ` (${Math.abs(cmp.expenseDeltaPct)}٪)`}
              </b>
              {cmp.incomeDelta !== 0 && <> · الدخل <b>{cmp.incomeDelta > 0 ? 'زاد' : 'نقص'} {fmtMoney(Math.abs(cmp.incomeDelta), currency)}</b></>}
            </p>
          )}

          {alerts.length > 0 && (
            <button type="button" className="w-full text-start" onClick={() => setTab('budget')}>
              <Card className="p-3 border-amber-200 bg-amber-50">
                {alerts.map((r) => (
                  <p key={r.categoryId} className="flex items-center gap-1.5 text-sm font-bold text-amber-800 py-0.5">
                    <AlertTriangle size={15} className="shrink-0" />
                    {catOf(r.categoryId).label}: {r.level === 'over' ? `تجاوزت الميزانية (${r.pct}٪)` : `وصلت ${r.pct}٪ من الميزانية`}
                  </p>
                ))}
              </Card>
            </button>
          )}

          {byCat.length > 0 && (
            <Card className="p-4">
              <h2 className="font-extrabold mb-3">المصروف حسب التصنيف</h2>
              <Donut rows={byCat} catOf={catOf} currency={currency} total={summary.expense} />
            </Card>
          )}

          {!txs.items.length ? (
            <Empty icon={Wallet} title="ابدأ تتبّع حساباتك"
              text="سجّل أول مصروف أو دخل، وستظهر هنا ملخصات الشهر وميزانيتك. بياناتك تبقى على جهازك وتدخل النسخة الاحتياطية والمزامنة تلقائيًا."
              action={<Button style={{ background: ACCENT }} onClick={() => { setEditingTx(null); setTxOpen(true) }}><Plus size={16} />أول معاملة</Button>} />
          ) : (
            <>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" />
                  <Input value={filters.query} placeholder="ابحث في الملاحظات والتصنيفات…" className="ps-9"
                    onChange={(e) => setFilters((x) => ({ ...x, query: e.target.value }))} />
                </div>
                <Button variant="outline" size="md" aria-label="تصفية" aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}><SlidersHorizontal size={17} /></Button>
                <Button variant="outline" size="md" onClick={exportCSV} disabled={!listed.length}><Download size={17} />CSV</Button>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {[['all', 'الكل'], ['expense', 'مصروف'], ['income', 'دخل']].map(([id, label]) => (
                  <Chip key={id} type="button" active={filters.type === id} onClick={() => setFilters((x) => ({ ...x, type: id }))}>{label}</Chip>
                ))}
                <Chip type="button" active={allMonths} onClick={() => setAllMonths((v) => !v)}>كل الشهور</Chip>
              </div>
              {showFilters && (
                <Card className="p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="التصنيف">
                      <Select value={filters.categoryId} onChange={(e) => setFilters((x) => ({ ...x, categoryId: e.target.value }))}>
                        <option value="all">كل التصنيفات</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </Select>
                    </Field>
                    <Field label="من مبلغ إلى مبلغ">
                      <div className="flex gap-1.5">
                        <Input type="number" inputMode="decimal" min="0" placeholder="من" value={filters.min} onChange={(e) => setFilters((x) => ({ ...x, min: e.target.value }))} />
                        <Input type="number" inputMode="decimal" min="0" placeholder="إلى" value={filters.max} onChange={(e) => setFilters((x) => ({ ...x, max: e.target.value }))} />
                      </div>
                    </Field>
                    <Field label="من تاريخ"><Input type="date" value={filters.from} onChange={(e) => { setFilters((x) => ({ ...x, from: e.target.value })); setAllMonths(true) }} /></Field>
                    <Field label="إلى تاريخ"><Input type="date" value={filters.to} onChange={(e) => { setFilters((x) => ({ ...x, to: e.target.value })); setAllMonths(true) }} /></Field>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => { setFilters({ query: '', type: 'all', categoryId: 'all', from: '', to: '', min: '', max: '' }); setAllMonths(false) }}>مسح التصفية</Button>
                </Card>
              )}

              <p className="text-xs font-bold text-ink/55">{listed.length} معاملة{allMonths ? ' (كل الشهور)' : ` في ${monthLabel}`}</p>
              {!listed.length && <Empty icon={Search} title="لا نتائج" text="جرّب تغيير البحث أو التصفية أو الشهر." />}
              <div className="space-y-2">
                {listed.map((t) => {
                  const cat = catOf(t.categoryId)
                  const income = t.type === 'income'
                  return (
                    <button key={t.id} type="button" className="w-full text-start" onClick={() => { setEditingTx(t); setTxOpen(true) }}>
                      <Card className="p-3 flex items-center gap-3 active:scale-[.99] transition">
                        <CatBadge cat={cat} />
                        <div className="flex-1 min-w-0">
                          <p className="font-extrabold truncate">{t.note || cat.label}{t.recurringId && <Repeat size={13} className="inline ms-1 text-ink/45" aria-label="متكررة" />}</p>
                          <p className="text-xs text-ink/55 truncate">{cat.label} · {fmtDate(t.date, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                        </div>
                        <p className="font-extrabold shrink-0" style={income ? { color: ACCENT } : undefined}>
                          {income ? '+' : '−'}{fmtMoney(t.amount, currency)}
                        </p>
                      </Card>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'budget' && (
        <div className="space-y-3">
          <p className="text-sm text-ink/65">حدّد ميزانية شهرية لكل تصنيف، وسننبّهك عند بلوغ 80٪ وعند التجاوز. اتركها فارغة أو صفرًا لإلغائها.</p>
          {categories.map((cat) => {
            const spent = byCat.find((r) => r.categoryId === cat.id)?.total || 0
            const row = budgetStatus(spent, budgets[cat.id])
            return (
              <Card key={cat.id} className="p-3">
                <div className="flex items-center gap-3">
                  <CatBadge cat={cat} />
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold truncate">{cat.label}</p>
                    <p className="text-xs text-ink/55">المصروف في {monthLabel}: {fmtMoney(spent, currency)}</p>
                  </div>
                  <div className="w-32 shrink-0">
                    <Input type="number" inputMode="decimal" min="0" step="any" placeholder="الميزانية"
                      key={`${cat.id}-${budgets[cat.id] ?? ''}`} defaultValue={budgets[cat.id] ?? ''}
                      aria-label={`ميزانية ${cat.label} الشهرية`}
                      onBlur={(e) => {
                        const v = Math.round((+e.target.value || 0) * 100) / 100
                        const next = { ...budgets }
                        if (v > 0) next[cat.id] = v
                        else delete next[cat.id]
                        f.setBudgets(next)
                      }} />
                  </div>
                </div>
                {row.level !== 'none' && <div className="mt-2.5"><BudgetBar row={row} currency={currency} /></div>}
              </Card>
            )
          })}
          {!categories.length && <Empty icon={Shapes} title="لا تصنيفات" text="أضف تصنيفًا من تبويب التصنيفات أولًا." />}
        </div>
      )}

      {tab === 'recurring' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-ink/65 flex-1">إيجار، راتب، اشتراكات — تُولَّد تلقائيًا في موعدها كل شهر.</p>
            <Button size="sm" style={{ background: ACCENT }} onClick={() => { setEditingRec(null); setRecOpen(true) }}><Plus size={16} />متكررة</Button>
          </div>
          {!recurring.items.length && (
            <Empty icon={Repeat} title="لا معاملات متكررة بعد" text="أضف مصروفًا أو دخلًا يتكرر شهريًا وسيُسجَّل وحده في موعده."
              action={<Button style={{ background: ACCENT }} onClick={() => { setEditingRec(null); setRecOpen(true) }}><Plus size={16} />إضافة متكررة</Button>} />
          )}
          {recurring.items.map((rec) => {
            const cat = catOf(rec.categoryId)
            const period = monthKey(todayISO())
            const skippedNow = (rec.skipped || []).includes(period)
            const dueThis = dueDateForPeriod(rec.dayOfMonth, period)
            const nextDate = rec.active === false ? null
              : skippedNow || dueThis <= todayISO() ? dueDateForPeriod(rec.dayOfMonth, shiftMonth(period, 1)) : dueThis
            return (
              <Card key={rec.id} className="p-3">
                <div className="flex items-center gap-3">
                  <CatBadge cat={cat} />
                  <button type="button" className="flex-1 min-w-0 text-start" onClick={() => { setEditingRec(rec); setRecOpen(true) }}>
                    <p className="font-extrabold truncate">{rec.note || cat.label}{rec.active === false && <span className="text-xs font-bold text-ink/50"> · موقوفة</span>}</p>
                    <p className="text-xs text-ink/55 truncate">
                      {rec.type === 'income' ? 'دخل' : 'مصروف'} · يوم {rec.dayOfMonth} من كل شهر
                      {nextDate && ` · التالية ${fmtDate(nextDate, { day: 'numeric', month: 'short' })}`}
                      {skippedNow && ' · متخطاة هذا الشهر'}
                    </p>
                  </button>
                  <p className="font-extrabold shrink-0" style={rec.type === 'income' ? { color: ACCENT } : undefined}>
                    {rec.type === 'income' ? '+' : '−'}{fmtMoney(rec.amount, currency)}
                  </p>
                </div>
                <div className="flex gap-1.5 mt-2.5 flex-wrap">
                  <Button variant="soft" size="sm" onClick={() => skipCurrentMonth(rec)}>
                    <SkipForward size={14} />{skippedNow ? 'إلغاء تخطي هذا الشهر' : 'تخطي هذا الشهر'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => recurring.update(rec.id, { active: rec.active === false })}>
                    {rec.active === false ? 'استئناف' : 'إيقاف مؤقت'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => { setEditingRec(rec); setRecOpen(true) }}><Pencil size={14} />تعديل</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {tab === 'settings' && (
        <div className="space-y-3">
          <Card className="p-4">
            <Field label="عملة القسم" hint="كل المبالغ بعملة واحدة — تغييرها يغيّر العرض فقط، لا يحوّل المبالغ.">
              <Select value={currency} onChange={(e) => f.setSettings({ ...f.settings, currency: e.target.value })}>
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </Select>
            </Field>
          </Card>
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold">التصنيفات</h2>
            <Button size="sm" style={{ background: ACCENT }} onClick={() => { setEditingCat(null); setCatOpen(true) }}><Plus size={16} />تصنيف</Button>
          </div>
          <div className="space-y-2">
            {categories.map((cat) => (
              <button key={cat.id} type="button" className="w-full text-start" onClick={() => { setEditingCat(cat); setCatOpen(true) }}>
                <Card className="p-3 flex items-center gap-3 active:scale-[.99] transition">
                  <CatBadge cat={cat} />
                  <span className="flex-1 font-extrabold truncate">{cat.label}</span>
                  {budgets[cat.id] > 0 && <span className="text-xs font-bold text-ink/55">ميزانية {fmtMoney(budgets[cat.id], currency)}</span>}
                  <Pencil size={15} className="text-ink/40" />
                </Card>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-ink/50">حذف تصنيف يعيد إسناد معاملاته إلى «أخرى». بيانات حساباتك محلية على جهازك، وتدخل النسخة الاحتياطية والمزامنة تلقائيًا مثل بقية الأقسام.</p>
        </div>
      )}

      <TxSheet open={txOpen} onClose={() => { setTxOpen(false); setEditingTx(null) }} initial={editingTx}
        categories={categories} currency={currency} defaultDate={isCurrentMonth ? todayISO() : `${month}-01`}
        onSave={(v) => { if (editingTx) txs.update(editingTx.id, v); else txs.add(v); setToast('حُفظت المعاملة') }}
        onDelete={(id) => { txs.remove(id); setToast('حُذفت المعاملة') }} />
      <RecurringSheet open={recOpen} onClose={() => { setRecOpen(false); setEditingRec(null) }} initial={editingRec}
        categories={categories} currency={currency}
        onSave={(v) => { if (editingRec) recurring.update(editingRec.id, v); else recurring.add(v); setToast('حُفظت المعاملة المتكررة') }}
        onDelete={(id) => { recurring.remove(id); setToast('حُذفت المعاملة المتكررة') }} />
      <CategorySheet open={catOpen} onClose={() => { setCatOpen(false); setEditingCat(null) }} initial={editingCat}
        onSave={(v) => {
          if (editingCat) f.setCategories((l) => l.map((c) => (c.id === editingCat.id ? { ...c, ...v } : c)))
          else f.setCategories((l) => [...l, { id: `cat-${uid().slice(0, 8)}`, ...v }])
          setToast('حُفظ التصنيف')
        }}
        onDelete={deleteCategory} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function FinanceWidget() {
  const f = useFinance()
  const nav = useNavigate()
  useGenerateRecurring(f)
  const month = monthKey(todayISO())
  const summary = monthSummary(f.txs.items, month)
  const alerts = budgetRows(f.txs.items, month, f.budgets).filter((r) => r.level !== 'ok' && r.level !== 'none')
  if (!f.txs.items.length && !Object.keys(f.budgets).length) return null
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/finance')}>
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Wallet size={18} style={{ color: ACCENT }} />حساباتي
          <span className="text-xs font-bold text-ink/50">{fmtDate(`${month}-15`, { month: 'long' })}</span>
        </p>
        <div className="flex items-center gap-4 text-sm">
          <span>الباقي <b className={summary.balance < 0 ? 'text-red-600' : ''}>{fmtMoney(summary.balance, f.currency)}</b></span>
          <span className="text-ink/60">مصروف {fmtMoney(summary.expense, f.currency)}</span>
          <span className="text-ink/60">دخل {fmtMoney(summary.income, f.currency)}</span>
        </div>
        {alerts.map((r) => (
          <p key={r.categoryId} className="flex items-center gap-1.5 text-sm font-bold text-amber-700 mt-1">
            <AlertTriangle size={14} />{f.catOf(r.categoryId).label}: {r.level === 'over' ? `تجاوزت الميزانية (${r.pct}٪)` : `${r.pct}٪ من الميزانية`}
          </p>
        ))}
      </Card>
    </button>
  )
}
