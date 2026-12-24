import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, Plus, Pencil, Gift, Cake, Search, BellPlus } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Textarea, Chip, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { useCollection, useStore } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtMoney, fmtDate, todayISO } from '../../core/format.js'
import {
  NS, ACCENT, RELATIONS, GIFT_STATUSES, giftStatusLabel, normalizeMember,
  giftsOf, nextBirthday, upcomingBirthdays, searchMembers, widgetSummary, buildBirthdayOccasion,
} from './logic.js'

const useMembers = () => useCollection(NS, 'members', [])
const useGifts = () => useCollection(NS, 'gifts', [])
function useCurrency() {
  const [s] = useStore('finance', 'settings', { currency: 'SAR' })
  return s?.currency || 'SAR'
}
const daysLabel = (d) => d === 0 ? 'اليوم 🎉' : d === 1 ? 'غدًا' : `بعد ${d} يوم`

function MemberSheet({ open, onClose, initial, onSave }) {
  const blank = { name: '', relation: 'ابنة', birthDate: '', clothes: '', shoes: '', notes: '' }
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    if (initial) {
      const m = normalizeMember(initial)
      setF({ ...m, clothes: m.sizes.clothes, shoes: m.sizes.shoes })
    } else setF(blank)
  }, [open, initial?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const save = () => {
    if (!f.name.trim()) return setErr('اكتب الاسم.')
    onSave(normalizeMember({ ...f, sizes: { clothes: f.clothes, shoes: f.shoes } }))
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل فرد' : 'فرد جديد من العائلة'}
      footer={<Button className="w-full" onClick={save} data-testid="member-save">حفظ</Button>}>
      <div className="grid grid-cols-2 gap-2">
        <Field label="الاسم"><Input value={f.name} data-testid="member-name" onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="الصلة">
          <Select value={f.relation} onChange={(e) => set({ relation: e.target.value })}>
            {RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
        </Field>
        <Field label="تاريخ الميلاد (اختياري)"><Input type="date" dir="ltr" value={f.birthDate} data-testid="member-birth" onChange={(e) => set({ birthDate: e.target.value })} /></Field>
        <Field label="مقاس الملابس"><Input value={f.clothes} placeholder="M، ٤٢…" onChange={(e) => set({ clothes: e.target.value })} /></Field>
        <Field label="مقاس الحذاء"><Input value={f.shoes} placeholder="38…" onChange={(e) => set({ shoes: e.target.value })} /></Field>
      </div>
      <Field label="ملاحظات خاصة (حساسيات، ما يحب ويكره…)">
        <Textarea value={f.notes} placeholder="تبقى داخل هذا القسم فقط ولا تظهر في أي ملخص" onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

function GiftSheet({ open, onClose, member, currency, onSave }) {
  const [f, setF] = useState({ title: '', budget: '', status: 'idea' })
  const [err, setErr] = useState('')
  useEffect(() => { if (open) { setF({ title: '', budget: '', status: 'idea' }); setErr('') } }, [open])
  if (!member) return null
  const save = () => {
    if (!f.title.trim()) return setErr('اكتب فكرة الهدية.')
    onSave({ memberId: member.id, title: f.title, budget: +f.budget || 0, status: f.status })
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={`فكرة هدية — ${member.name}`}
      footer={<Button className="w-full" onClick={save} data-testid="gift-save">حفظ</Button>}>
      <Field label="الهدية"><Input value={f.title} placeholder="مثال: كتاب مصور" data-testid="gift-title" onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`الميزانية (${currency}، اختيارية)`}><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.budget} placeholder="0" onChange={(e) => setF({ ...f, budget: e.target.value })} /></Field>
        <Field label="الحالة">
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            {GIFT_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </Field>
      </div>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

export default function FamilyPage() {
  const members = useMembers(); const gifts = useGifts()
  const occasions = useCollection('occasions', 'items', [])
  const currency = useCurrency()
  const [sheet, setSheet] = useState(null)
  const [giftFor, setGiftFor] = useState(null)
  const [query, setQuery] = useState('')
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])

  const today = todayISO()
  const upcoming = useMemo(() => upcomingBirthdays(members.items, today, 30), [members.items, today])
  const list = useMemo(() => searchMembers(members.items, query)
    .sort((a, b) => (nextBirthday(a.birthDate, today)?.daysLeft ?? 999) - (nextBirthday(b.birthDate, today)?.daysLeft ?? 999)),
  [members.items, query, today])

  const addBirthday = (m) => {
    const occ = buildBirthdayOccasion(m)
    if (!occ) return setToast('أضف تاريخ الميلاد أولًا')
    if (occasions.items.some((o) => o.source === 'family' && o.sourceId === m.id)) {
      return setToast('عيد الميلاد موجود في «مناسباتي»')
    }
    occasions.add(occ)
    setToast(`أُضيف عيد ميلاد ${m.name} إلى «مناسباتي» سنويًا`)
  }

  return (
    <Page title="عائلتي" subtitle="ملفات أفراد العائلة وأفكار هداياهم — خاص جدًا" icon={Users} accent={ACCENT} back="/"
      actions={<IconButton label="فرد جديد" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <div className="space-y-3 pb-6">
        {upcoming.length > 0 && (
          <Card className="p-4">
            <h2 className="font-extrabold flex items-center gap-1.5 mb-2"><Cake size={18} style={{ color: ACCENT }} />مناسبات قريبة</h2>
            <ul className="space-y-1 text-sm">
              {upcoming.map(({ member: m, next }) => {
                const ready = giftsOf(gifts.items, m.id).filter((g) => g.status === 'idea').length
                return (
                  <li key={m.id}>
                    عيد ميلاد <b>{m.name}</b> {daysLabel(next.daysLeft)} ({fmtDate(next.date)})
                    {next.turningAge && <> · يتم {next.turningAge}</>}
                    {ready > 0 && <span style={{ color: ACCENT }} className="font-bold"> · {ready} فكرة هدية جاهزة</span>}
                  </li>
                )
              })}
            </ul>
          </Card>
        )}

        <div className="relative">
          <Search size={18} className="absolute top-1/2 -translate-y-1/2 start-3 text-ink/40" aria-hidden />
          <Input value={query} placeholder="بحث سريع بالاسم أو الصلة…" className="ps-10" data-testid="family-search"
            onChange={(e) => setQuery(e.target.value)} aria-label="بحث في العائلة" />
        </div>

        {list.length === 0 && (
          <Empty icon={Users} title={query ? 'لا نتائج' : 'لا أفراد بعد'}
            text="أضف أفراد عائلتك: صلتهم وميلادهم ومقاساتهم وأفكار هداياهم — كلها داخل هذا القسم فقط."
            action={!query && <Button onClick={() => setSheet({})}><Plus size={18} />فرد جديد</Button>} />
        )}

        {list.map((m) => {
          const next = nextBirthday(m.birthDate, today)
          const memberGifts = giftsOf(gifts.items, m.id)
          return (
            <Card key={m.id} className="p-4" data-testid="member-card">
              <div className="flex items-start gap-3">
                <span className="grid place-items-center size-11 rounded-2xl bg-sand-100 shrink-0 font-extrabold" aria-hidden style={{ color: ACCENT }}>
                  {m.name.slice(0, 1)}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold truncate">{m.name}
                    <span className="text-xs text-ink/50 font-bold"> · {m.relation}</span>
                  </p>
                  <p className="text-sm text-ink/60">
                    {next && <>الميلاد {fmtDate(m.birthDate)} · القادم {daysLabel(next.daysLeft)}{next.turningAge && ` (يتم ${next.turningAge})`} · </>}
                    {m.sizes.clothes && <>ملابس {m.sizes.clothes} · </>}
                    {m.sizes.shoes && <>حذاء {m.sizes.shoes}</>}
                  </p>
                  {m.notes && <p className="text-sm text-ink/60 mt-1">{m.notes}</p>}
                </div>
              </div>
              {memberGifts.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {memberGifts.map((g) => (
                    <li key={g.id} className="flex items-center gap-2 text-sm">
                      <Gift size={15} style={{ color: ACCENT }} aria-hidden />
                      <span className={cx('flex-1 truncate', g.status === 'given' && 'line-through text-ink/45')}>
                        {g.title}{g.budget > 0 && ` · ${fmtMoney(g.budget, currency)}`}
                      </span>
                      <button type="button" className="text-xs font-bold rounded-full bg-sand-100 px-2 py-1"
                        aria-label={`حالة هدية ${g.title}: ${giftStatusLabel(g.status)}، اضغط للتقديم`}
                        onClick={() => {
                          const order = ['idea', 'bought', 'given']
                          gifts.update(g.id, { status: order[(order.indexOf(g.status) + 1) % 3] })
                        }}>{giftStatusLabel(g.status)}</button>
                      <DeleteButton label="" onConfirm={() => gifts.remove(g.id)} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-1.5 mt-3">
                <Button size="sm" onClick={() => setGiftFor(m)} data-testid="member-gift"><Gift size={15} />فكرة هدية</Button>
                {m.birthDate && (
                  <Button size="sm" variant="soft" onClick={() => addBirthday(m)}><BellPlus size={15} />تنبيه في مناسباتي</Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setSheet(m)} aria-label={`تعديل ${m.name}`}><Pencil size={15} />تعديل</Button>
                <DeleteButton label={memberGifts.length ? `حذف ${m.name} وهداياه (${memberGifts.length})` : ''}
                  onConfirm={() => { members.remove(m.id); memberGifts.forEach((g) => gifts.remove(g.id)) }} />
              </div>
            </Card>
          )
        })}
        <p className="text-[11px] text-ink/50 px-1">
          خصوصية مشددة: بيانات عائلتك على جهازك داخل هذا القسم فقط — لا تظهر أسماؤهم أو مقاساتهم أو ملاحظاتهم
          في ويدجت الرئيسية أو أي ملخص عام أو لوحة الإدارة، ولا تُصدَّر إلا ضمن نسختك الاحتياطية المشفّرة بطلبك.
        </p>
      </div>
      <MemberSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        onSave={(v) => (sheet?.id ? members.update(sheet.id, v) : members.add(v))} />
      <GiftSheet open={giftFor !== null} onClose={() => setGiftFor(null)} member={giftFor} currency={currency}
        onSave={(v) => { gifts.add(v); setToast('حُفظت فكرة الهدية') }} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

// ويدجت بعدّادات مجردة فقط عند اقتراب مناسبة — بلا أسماء أو بيانات أفراد
export function FamilyWidget() {
  const members = useMembers(); const gifts = useGifts()
  const nav = useNavigate()
  const s = widgetSummary(members.items, gifts.items, todayISO())
  if (!s.memberCount) return null
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/family')} data-testid="family-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Users size={18} style={{ color: ACCENT }} />عائلتي
        </p>
        <p className="text-sm">
          {s.upcomingCount
            ? <>مناسبة عائلية قريبة {s.nearestDays === 0 ? 'اليوم' : s.nearestDays === 1 ? 'غدًا' : `بعد ${s.nearestDays} يوم`}
              {s.readyGiftIdeas > 0 && <> · {s.readyGiftIdeas} فكرة هدية جاهزة</>}</>
            : `${s.memberCount} من أفراد العائلة · لا مناسبات قريبة`}
        </p>
      </Card>
    </button>
  )
}
