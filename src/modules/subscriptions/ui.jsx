import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { RefreshCcw, Plus, BellRing, Check, Pause, Play, Ban, Pencil } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Chip, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { useCollection, useStore } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtMoney, fmtDate, todayISO } from '../../core/format.js'
import { permission, askPermission, canNotify, notifyOnce } from '../../core/notify.js'
import { DEFAULT_CATEGORIES } from '../finance/logic.js'
import {
  NS, ACCENT, STATUSES, TEMPLATES, normalizeSub, paymentMethodError, cycleLabel,
  monthlyEquivalent, summary, upcoming, dueState, daysUntil, dueAlerts, applyRenewal, statusLabel,
} from './logic.js'

const useSubs = () => useCollection(NS, 'items', [])
// عملة وتصنيفات «حساباتي» نفسها (قراءة فقط) حتى ينسجم المصروف المسجّل معها
function useFinanceMeta() {
  const [settings] = useStore('finance', 'settings', { currency: 'SAR' })
  const [categories] = useStore('finance', 'categories', DEFAULT_CATEGORIES)
  return { currency: settings?.currency || 'SAR', categories: categories?.length ? categories : DEFAULT_CATEGORIES }
}

// تنبيه قبل التجديد بإشعار المتصفح والتطبيق مفتوح (مرة يوميًا لكل دورة)
function useRenewalAlerts(items) {
  const today = todayISO()
  useEffect(() => {
    if (permission() !== 'granted') return
    for (const a of dueAlerts(items, today)) {
      const when = a.daysLeft < 0 ? `متأخر ${-a.daysLeft} يوم` : a.daysLeft === 0 ? 'اليوم' : a.daysLeft === 1 ? 'غدًا' : `بعد ${a.daysLeft} يوم`
      notifyOnce(NS, a.tag, `تجديد اشتراك: ${a.sub.service}`, `${when} · ${fmtMoney(a.sub.amount)} · ${fmtDate(a.sub.nextRenewal)}`)
    }
  }, [items, today])
}

const daysLabel = (left) => left == null ? '' : left < 0 ? `متأخر ${-left} يوم` : left === 0 ? 'اليوم' : left === 1 ? 'غدًا' : `بعد ${left} يوم`
const stateCls = { overdue: 'bg-red-50 text-red-700', today: 'bg-red-50 text-red-700', soon: 'bg-amber-50 text-amber-700', ok: 'bg-sand-100 text-ink/60', inactive: 'bg-sand-100 text-ink/50' }

function presetOf(s) {
  if (!s) return 'monthly'
  if (s.cycleUnit === 'day') return 'custom-day'
  return s.cycleCount === 1 ? 'monthly' : s.cycleCount === 12 ? 'yearly' : 'custom-month'
}

function SubSheet({ open, onClose, initial, categories, currency, onSave }) {
  const blank = { service: '', icon: '🔁', amount: '', preset: 'monthly', cycleCount: 3, nextRenewal: todayISO(), paymentMethod: '', status: 'active', remindDays: 3, categoryId: 'bills' }
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    setF(initial ? { ...normalizeSub(initial), preset: presetOf(initial) } : blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id])
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const payErr = paymentMethodError(f.paymentMethod)

  const save = () => {
    if (!f.service.trim()) return setErr('اكتب اسم الخدمة.')
    if (!(+f.amount > 0)) return setErr('اكتب مبلغًا أكبر من صفر.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.nextRenewal)) return setErr('اختر تاريخ التجديد القادم.')
    if (payErr) return setErr(payErr)
    const cycle = f.preset === 'monthly' ? { cycleUnit: 'month', cycleCount: 1 }
      : f.preset === 'yearly' ? { cycleUnit: 'month', cycleCount: 12 }
      : f.preset === 'custom-day' ? { cycleUnit: 'day', cycleCount: f.cycleCount }
      : { cycleUnit: 'month', cycleCount: f.cycleCount }
    // يوم الارتكاز من التاريخ المختار، ويُحفظ عند تعديل لا يغيّر التاريخ
    const anchorDay = initial && initial.nextRenewal === f.nextRenewal ? initial.anchorDay : Number(f.nextRenewal.slice(8, 10))
    onSave(normalizeSub({ ...f, ...cycle, anchorDay, amount: +f.amount, remindDays: +f.remindDays }))
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل اشتراك' : 'اشتراك جديد'}
      footer={<Button className="w-full" onClick={save} data-testid="sub-save">حفظ</Button>}>
      {!initial && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {TEMPLATES.map((t) => (
            <Chip key={t.service} active={f.service === t.service} onClick={() => set({ service: t.service, icon: t.icon })}>{t.icon} {t.service}</Chip>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Field label="أيقونة"><Input value={f.icon} maxLength={4} className="w-16 text-center" aria-label="أيقونة نصية" onChange={(e) => set({ icon: e.target.value })} /></Field>
        <div className="flex-1"><Field label="الخدمة"><Input value={f.service} placeholder="مثال: نتفليكس" data-testid="sub-service" onChange={(e) => set({ service: e.target.value })} /></Field></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`المبلغ (${currency})`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.amount} placeholder="0" data-testid="sub-amount" onChange={(e) => set({ amount: e.target.value })} /></Field>
        <Field label="الدورة">
          <Select value={f.preset} data-testid="sub-cycle" onChange={(e) => set({ preset: e.target.value })}>
            <option value="monthly">شهري</option>
            <option value="yearly">سنوي</option>
            <option value="custom-month">كل N شهر</option>
            <option value="custom-day">كل N يوم</option>
          </Select>
        </Field>
      </div>
      {(f.preset === 'custom-month' || f.preset === 'custom-day') && (
        <Field label={f.preset === 'custom-day' ? 'عدد الأيام بين كل تجديد' : 'عدد الأشهر بين كل تجديد'}>
          <Input type="number" min="1" max={f.preset === 'custom-day' ? 3660 : 120} dir="ltr" value={f.cycleCount} data-testid="sub-cycle-count" onChange={(e) => set({ cycleCount: e.target.value })} />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field label="التجديد القادم"><Input type="date" dir="ltr" value={f.nextRenewal} data-testid="sub-date" onChange={(e) => set({ nextRenewal: e.target.value })} /></Field>
        <Field label="تنبيه قبل التجديد (أيام)"><Input type="number" min="0" max="90" dir="ltr" value={f.remindDays} onChange={(e) => set({ remindDays: e.target.value })} /></Field>
      </div>
      <Field label="وسيلة الدفع (وصف فقط)" hint="مثال: «بطاقة الراجحي» أو «Apple Pay» أو «تنتهي 1234» — لا تُدخل رقم بطاقة أو حساب أبدًا.">
        <Input value={f.paymentMethod} placeholder="وصف مختصر" data-testid="sub-payment" onChange={(e) => set({ paymentMethod: e.target.value })} />
      </Field>
      {payErr && <p className="text-sm font-bold text-red-700 bg-red-50 rounded-xl px-3 py-2 mb-3" role="alert">{payErr}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Field label="الحالة">
          <Select value={f.status} onChange={(e) => set({ status: e.target.value })}>
            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </Field>
        <Field label="تصنيف المصروف في حساباتي">
          <Select value={f.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Select>
        </Field>
      </div>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

export default function SubscriptionsPage() {
  const subs = useSubs()
  const txs = useCollection('finance', 'transactions', [])
  const { currency, categories } = useFinanceMeta()
  const [sheet, setSheet] = useState(null) // null | {} جديد | اشتراك للتعديل
  const [toast, setToast] = useState('')
  const [perm, setPerm] = useState(permission())
  const renewedRef = useRef(new Set())
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])
  useRenewalAlerts(subs.items)

  const today = todayISO()
  const sum = useMemo(() => summary(subs.items, today), [subs.items, today])
  const sorted = useMemo(() => {
    const rank = { active: 0, paused: 1, cancelled: 2 }
    return subs.items.map(normalizeSub).sort((a, b) =>
      rank[a.status] - rank[b.status] || (a.nextRenewal || '9999').localeCompare(b.nextRenewal || '9999'))
  }, [subs.items])

  const renew = (sub) => {
    const { tx, alreadyRecorded, nextSub } = applyRenewal(sub, txs.items)
    const key = `${sub.id}:${sub.nextRenewal}`
    if (renewedRef.current.has(key)) return
    renewedRef.current.add(key)
    if (tx) txs.setItems((l) => (l.some((t) => t.id === tx.id) ? l : [tx, ...l]))
    subs.update(sub.id, { nextRenewal: nextSub.nextRenewal, lastRenewedAt: nextSub.lastRenewedAt, status: 'active' })
    setToast(alreadyRecorded
      ? `مصروف ${sub.service} مسجّل أصلًا في حساباتي — قُدّم التجديد إلى ${fmtDate(nextSub.nextRenewal)} دون تكرار`
      : `سُجّل ${fmtMoney(sub.amount, currency)} مصروفًا في حساباتي، والتجديد القادم ${fmtDate(nextSub.nextRenewal)}`)
  }

  return (
    <Page title="اشتراكاتي" subtitle="خدمات مدفوعة: كلفة وتجديد وتنبيه" icon={RefreshCcw} accent={ACCENT} back="/"
      actions={<IconButton label="اشتراك جديد" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <div className="space-y-3 pb-6">
        <Card className="p-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-xs text-ink/55 font-bold">كلفة شهرية مكافئة</p><p className="font-extrabold" data-testid="subs-monthly">{fmtMoney(sum.monthly, currency)}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">إجمالي سنوي</p><p className="font-extrabold" data-testid="subs-yearly">{fmtMoney(sum.yearly, currency)}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">اشتراكات نشطة</p><p className="font-extrabold" data-testid="subs-count">{sum.activeCount}</p></div>
          </div>
          {sum.next.length > 0 && (
            <p className="text-sm mt-3 pt-3 border-t border-sand-200/70">
              أقرب تجديد: <b>{sum.next[0].icon} {sum.next[0].service}</b> · {fmtDate(sum.next[0].nextRenewal)} ({daysLabel(sum.next[0].daysLeft)})
              {sum.dueCount > 0 && <span className="text-red-700 font-bold"> · {sum.dueCount} يحتاج تأكيدًا</span>}
            </p>
          )}
          <p className="text-[11px] text-ink/50 mt-2">
            هنا كلفة الخدمات المدفوعة وتجديدها وتسجيلها في «حساباتي». أما وثائق العائلة واشتراكاتها بمواعيد الانتهاء فمكانها
            {' '}<Link to="/documents" className="font-bold underline">«وثائقي»</Link> — القسمان منفصلان ولا تُنقل بيانات بينهما.
          </p>
        </Card>

        {canNotify() && perm !== 'granted' && (
          <Card className="p-3 flex items-center gap-2">
            <BellRing size={18} style={{ color: ACCENT }} />
            <p className="flex-1 text-sm">فعّل الإشعارات ليصلك تنبيه قبل كل تجديد والتطبيق مفتوح.</p>
            <Button size="sm" variant="soft" onClick={async () => setPerm(await askPermission())}>تفعيل</Button>
          </Card>
        )}

        {sorted.length === 0 && (
          <Empty icon={RefreshCcw} title="لا اشتراكات بعد" text="أضف أول خدمة مدفوعة لتعرف كلفتها الشهرية الحقيقية ومواعيد تجديدها."
            action={<Button onClick={() => setSheet({})}><Plus size={18} />اشتراك جديد</Button>} />
        )}

        {sorted.map((s) => {
          const state = dueState(s, today)
          const left = daysUntil(s, today)
          const canRenew = s.status === 'active' && left != null && left <= s.remindDays
          return (
            <Card key={s.id} className={cx('p-4', s.status !== 'active' && 'opacity-70')} data-testid="sub-card">
              <div className="flex items-start gap-3">
                <span className="grid place-items-center size-11 rounded-2xl bg-sand-100 text-xl shrink-0" aria-hidden>{s.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold truncate">{s.service}</p>
                  <p className="text-sm text-ink/60">
                    {fmtMoney(s.amount, currency)} · {cycleLabel(s)}
                    {s.cycleCount !== 1 || s.cycleUnit === 'day' ? ` · ≈ ${fmtMoney(monthlyEquivalent(s), currency)}/شهر` : ''}
                  </p>
                  <p className="text-sm text-ink/60">
                    {s.status === 'cancelled' ? 'ملغي — لا تجديد قادم' : <>التجديد {fmtDate(s.nextRenewal)}{s.paymentMethod ? ` · ${s.paymentMethod}` : ''}</>}
                  </p>
                </div>
                <span className={cx('text-xs font-bold rounded-full px-2 py-1 shrink-0', stateCls[state])}>
                  {s.status !== 'active' ? statusLabel(s.status) : daysLabel(left)}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {canRenew && (
                  <Button size="sm" onClick={() => renew(s)} data-testid="sub-renew">
                    <Check size={15} />تأكيد التجديد وتسجيله مصروفًا
                  </Button>
                )}
                {s.status === 'active' && <Button size="sm" variant="outline" onClick={() => subs.update(s.id, { status: 'paused' })}><Pause size={15} />إيقاف</Button>}
                {s.status === 'paused' && <Button size="sm" variant="soft" onClick={() => subs.update(s.id, { status: 'active' })}><Play size={15} />استئناف</Button>}
                {s.status !== 'cancelled'
                  ? <Button size="sm" variant="outline" onClick={() => { subs.update(s.id, { status: 'cancelled' }); setToast(`عُلّم ${s.service} ملغيًا ولن يدخل في الكلفة`) }} data-testid="sub-cancel"><Ban size={15} />تعليم ملغي</Button>
                  : <Button size="sm" variant="soft" onClick={() => subs.update(s.id, { status: 'active' })}><Play size={15} />إعادة تفعيل</Button>}
                <Button size="sm" variant="ghost" onClick={() => setSheet(s)} aria-label={`تعديل ${s.service}`}><Pencil size={15} />تعديل</Button>
                <DeleteButton label="" onConfirm={() => subs.remove(s.id)} />
              </div>
            </Card>
          )
        })}
        <p className="text-[11px] text-ink/50 px-1">
          وسيلة الدفع وصفية فقط ولا تُحفظ أرقام بطاقات أو حسابات أبدًا. تأكيد التجديد يسجّل المصروف مرة واحدة في
          «حساباتي» ويقدّم التاريخ دورة كاملة؛ التنبيه يعمل والتطبيق مفتوح فقط (لا خادم إشعارات).
        </p>
      </div>
      <SubSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        categories={categories} currency={currency}
        onSave={(v) => (sheet?.id ? subs.update(sheet.id, v) : subs.add(v))} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function SubscriptionsWidget() {
  const subs = useSubs()
  const { currency } = useFinanceMeta()
  const nav = useNavigate()
  useRenewalAlerts(subs.items)
  const today = todayISO()
  const sum = summary(subs.items, today)
  const next = upcoming(subs.items, today, 1)[0]
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/subscriptions')} data-testid="subs-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <RefreshCcw size={18} style={{ color: ACCENT }} />اشتراكاتي
          {sum.activeCount > 0 && <span className="text-xs text-ink/50 font-bold">≈ {fmtMoney(sum.monthly, currency)}/شهر</span>}
        </p>
        {next
          ? <p className="text-sm">أقرب تجديد: <b>{next.icon} {next.service}</b> · {fmtDate(next.nextRenewal)} ({daysLabel(next.daysLeft)}) · {fmtMoney(next.amount, currency)}</p>
          : <p className="text-sm text-ink/60">لا اشتراكات نشطة — أضف أول خدمة مدفوعة</p>}
      </Card>
    </button>
  )
}
