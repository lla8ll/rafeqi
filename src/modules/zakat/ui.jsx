import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HeartHandshake, Plus, Pencil, BellPlus } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Textarea, Empty, DeleteButton, Toast } from '../../components/ui.jsx'
import { useCollection, useStore } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtMoney, fmtDate, fmtHijri, todayISO } from '../../core/format.js'
import { NS, ACCENT, KARATS, normalizeInputs, calculate, charitySummary, buildCharityTx, buildHawlOccasion } from './logic.js'

const useCalc = () => useStore(NS, 'calc', {})
const useCharity = () => useCollection(NS, 'charity', [])
function useCurrency() {
  const [s] = useStore('finance', 'settings', { currency: 'SAR' })
  return s?.currency || 'SAR'
}

function NumField({ label, value, onChange, testid, hint }) {
  return (
    <Field label={label} hint={hint}>
      <Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={value ?? ''}
        placeholder="0" data-testid={testid} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

function CharitySheet({ open, onClose, initial, currency, onSave }) {
  const [f, setF] = useState({ amount: '', date: todayISO(), label: '', intention: '', recordFinance: false })
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    setF(initial ? { ...initial, recordFinance: false }
      : { amount: '', date: todayISO(), label: '', intention: '', recordFinance: false })
  }, [open, initial?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!(+f.amount > 0)) return setErr('اكتب مبلغ الصدقة.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return setErr('اختر التاريخ.')
    onSave({ amount: +f.amount, date: f.date, label: f.label, intention: f.intention }, f.recordFinance)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل صدقة' : 'صدقة جديدة'}
      footer={<Button className="w-full" onClick={save} data-testid="charity-save">حفظ</Button>}>
      <div className="grid grid-cols-2 gap-2">
        <NumField label={`المبلغ (${currency})`} value={f.amount} testid="charity-amount" onChange={(v) => setF({ ...f, amount: v })} />
        <Field label="التاريخ"><Input type="date" dir="ltr" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <Field label="الجهة (وصفية، اختياري)"><Input value={f.label} placeholder="مثال: سقيا ماء" onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
      <Field label="نية أو ملاحظة (اختياري)"><Textarea value={f.intention} onChange={(e) => setF({ ...f, intention: e.target.value })} /></Field>
      {!initial && (
        <label className="flex items-center gap-2 text-sm font-bold mb-2">
          <input type="checkbox" checked={f.recordFinance} data-testid="charity-finance"
            onChange={(e) => setF({ ...f, recordFinance: e.target.checked })} />
          سجّلها أيضًا مصروفًا في «حساباتي»
        </label>
      )}
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

export default function ZakatPage() {
  const [calcRaw, setCalc] = useCalc()
  const charity = useCharity()
  const occasions = useCollection('occasions', 'items', [])
  const txs = useCollection('finance', 'transactions', [])
  const currency = useCurrency()
  const [sheet, setSheet] = useState(null)
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])

  const inputs = normalizeInputs(calcRaw)
  const result = useMemo(() => calculate(calcRaw), [calcRaw])
  const sum = useMemo(() => charitySummary(charity.items, todayISO()), [charity.items])
  const set = (p) => setCalc((x) => ({ ...normalizeInputs(x), ...p }))
  const hawlAdded = occasions.items.some((o) => o.source === 'zakat' && o.sourceId === 'hawl')

  const addHawl = () => {
    const occ = buildHawlOccasion(inputs.hawlDate)
    if (!occ) return setToast('حدّد تاريخ الحولان أولًا')
    if (hawlAdded) return setToast('تنبيه الحولان موجود في «مناسباتي»')
    occasions.add(occ)
    setToast('أُضيف تنبيه حولان سنوي هجري إلى «مناسباتي»')
  }

  const saveCharity = (v, recordFinance) => {
    if (sheet?.id) { charity.update(sheet.id, v); setToast('حُفظت الصدقة'); return }
    const saved = charity.add(v)
    if (recordFinance) {
      const tx = buildCharityTx(saved)
      txs.setItems((l) => (l.some((t) => t.id === tx.id) ? l : [tx, ...l]))
      setToast('سُجّلت الصدقة وسُجّلت مصروفًا في «حساباتي»')
    } else setToast('سُجّلت الصدقة، تقبل الله')
  }

  return (
    <Page title="صدقاتي وزكاتي" subtitle="حاسبة زكاة إرشادية وسجل صدقات خاص" icon={HeartHandshake} accent={ACCENT} back="/"
      actions={<IconButton label="صدقة جديدة" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <div className="space-y-3 pb-6">
        <Card className="p-4">
          <h2 className="font-extrabold mb-1">حاسبة زكاة المال</h2>
          <p className="text-sm text-ink/60 mb-3">
            أدخل أموالك وسعر غرام الذهب عيار 24 بنفسك — لا تُجلب أي أسعار من الخارج.
            النصاب 85 غرام ذهب، والنسبة 2.5٪.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <NumField label={`نقد (${currency})`} value={calcRaw.cash} testid="z-cash" onChange={(v) => set({ cash: v })} />
            <NumField label={`مدخرات وحسابات (${currency})`} value={calcRaw.savings} testid="z-savings" onChange={(v) => set({ savings: v })} />
            <NumField label="ذهب (غرام)" value={calcRaw.goldGrams} testid="z-gold-g" onChange={(v) => set({ goldGrams: v })} />
            <Field label="عيار الذهب">
              <Select value={inputs.goldKarat} data-testid="z-karat" onChange={(e) => set({ goldKarat: +e.target.value })}>
                {KARATS.map((k) => <option key={k} value={k}>عيار {k}</option>)}
              </Select>
            </Field>
            <NumField label={`سعر غرام الذهب عيار 24 (${currency})`} value={calcRaw.goldPrice24} testid="z-gold-price" onChange={(v) => set({ goldPrice24: v })} />
            <NumField label="فضة (غرام)" value={calcRaw.silverGrams} testid="z-silver-g" onChange={(v) => set({ silverGrams: v })} />
            <NumField label={`سعر غرام الفضة (${currency})`} value={calcRaw.silverPrice} testid="z-silver-price" onChange={(v) => set({ silverPrice: v })} />
            <NumField label={`عروض تجارة (${currency})`} value={calcRaw.tradeGoods} testid="z-trade" onChange={(v) => set({ tradeGoods: v })} />
            <NumField label={`ديون عليك (${currency})`} value={calcRaw.debts} testid="z-debts" onChange={(v) => set({ debts: v })} />
          </div>
          <label className="flex items-center gap-2 text-sm font-bold my-2">
            <input type="checkbox" checked={inputs.deductDebts} data-testid="z-deduct"
              onChange={(e) => set({ deductDebts: e.target.checked })} />
            اخصم الديون من الوعاء الزكوي
          </label>
          <div className="border-t border-sand-200/70 pt-3 space-y-1 text-sm">
            {result.lines.filter((l) => l.amount > 0).map((l) => (
              <p key={l.id} className="flex justify-between"><span>{l.label}</span><b>{fmtMoney(l.amount, currency)}</b></p>
            ))}
            {result.deducted > 0 && <p className="flex justify-between text-ink/60"><span>ديون مخصومة</span><span>−{fmtMoney(result.deducted, currency)}</span></p>}
            <p className="flex justify-between"><span>الوعاء الزكوي</span><b data-testid="z-zakatable">{fmtMoney(result.zakatable, currency)}</b></p>
            <p className="flex justify-between"><span>النصاب (85غ ذهب)</span><b data-testid="z-nisab">{result.missingPrice ? 'أدخل سعر الذهب' : fmtMoney(result.nisab, currency)}</b></p>
            {result.missingPrice
              ? <p className="font-bold text-amber-700">أدخل سعر غرام الذهب عيار 24 لحساب النصاب والزكاة.</p>
              : result.reachedNisab
                ? <p className="text-lg font-extrabold" style={{ color: ACCENT }}>زكاتك التقديرية: <span data-testid="z-zakat">{fmtMoney(result.zakat, currency)}</span></p>
                : <p className="font-bold text-ink/60" data-testid="z-below">الوعاء دون النصاب بحسب مدخلاتك — لا زكاة مال واجبة بهذا الحساب.</p>}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-3 items-end">
            <Field label="تاريخ حولان الحول (ميلادي)">
              <Input type="date" dir="ltr" value={inputs.hawlDate} data-testid="z-hawl" onChange={(e) => set({ hawlDate: e.target.value })} />
            </Field>
            <Button variant="soft" onClick={addHawl} data-testid="z-hawl-add"><BellPlus size={16} />{hawlAdded ? 'التنبيه مضاف' : 'تنبيه سنوي في مناسباتي'}</Button>
          </div>
          {inputs.hawlDate && <p className="text-xs text-ink/50 mt-1">يوافق {fmtHijri(new Date(`${inputs.hawlDate}T12:00:00`))} — التنبيه يتجدد هجريًا كل حول.</p>}
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-extrabold">سجل الصدقات</h2>
            <Button size="sm" onClick={() => setSheet({})}><Plus size={15} />صدقة</Button>
          </div>
          <p className="text-sm text-ink/60 mb-2">
            صدقات {todayISO().slice(0, 4)}: <b data-testid="charity-year">{fmtMoney(sum.yearTotal, currency)}</b>
            {' '}({sum.yearCount}) · الإجمالي: <b>{fmtMoney(sum.total, currency)}</b> ({sum.count})
          </p>
          {sum.list.length === 0
            ? <Empty icon={HeartHandshake} title="لا صدقات مسجلة بعد" text="سجّل صدقاتك لتتابع ملخصك السنوي — سجل خاص على جهازك." />
            : (
              <ul className="space-y-2">
                {sum.list.map((c) => (
                  <li key={c.id} className="flex items-start gap-2 border-b border-sand-200/60 pb-2 last:border-0" data-testid="charity-row">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold">{fmtMoney(c.amount, currency)}{c.label ? ` · ${c.label}` : ''}</p>
                      <p className="text-sm text-ink/55">{fmtDate(c.date)}{c.intention ? ` · ${c.intention}` : ''}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => setSheet(c)} aria-label="تعديل صدقة"><Pencil size={15} /></Button>
                    <DeleteButton label="" onConfirm={() => charity.remove(c.id)} />
                  </li>
                ))}
              </ul>
            )}
        </Card>
        <p className="text-[11px] text-ink/50 px-1">
          هذه الحاسبة إرشادية مساعدة بحسب المدخلات التي تكتبها وسعر الذهب الذي تحدّثه يدويًا،
          وليست فتوى — أحكام الزكاة وتفاصيلها تُؤخذ من أهل العلم. بياناتك على جهازك ولا تُرسل لأي جهة.
        </p>
      </div>
      <CharitySheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        currency={currency} onSave={saveCharity} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function ZakatWidget() {
  const [calcRaw] = useCalc()
  const charity = useCharity()
  const currency = useCurrency()
  const nav = useNavigate()
  const result = calculate(calcRaw)
  const sum = charitySummary(charity.items, todayISO())
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/zakat')} data-testid="zakat-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <HeartHandshake size={18} style={{ color: ACCENT }} />صدقاتي وزكاتي
        </p>
        <p className="text-sm">
          {result.reachedNisab
            ? <>زكاة تقديرية <b>{fmtMoney(result.zakat, currency)}</b> · </>
            : 'حاسبة زكاة بسعر ذهب تحدّثه يدويًا · '}
          صدقات السنة <b>{fmtMoney(sum.yearTotal, currency)}</b>
        </p>
      </Card>
    </button>
  )
}
