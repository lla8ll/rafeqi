import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChefHat, ShoppingBasket, Package, BookOpen, CalendarDays, Plus, ShoppingCart, Eraser } from 'lucide-react'
import { Page, Card, Button, IconButton, Tabs, Empty, Input, Select, Checkbox, DeleteButton, DemoBadge, Toast, cx } from '../../components/ui.jsx'
import { useCollection, useStore } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtShortDate, daysBetween, todayISO } from '../../core/format.js'
import { formatCount } from '../../core/plural.js'

import { SECTIONS, guessSection } from './sections.js'
import RecipesTab from './RecipesTab.jsx'
export { SECTIONS, guessSection }
const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']

function Shopping({ list }) {
  const [name, setName] = useState('')
  const [qty, setQty] = useState('')
  const add = (e) => { e.preventDefault(); const n = name.trim(); if (!n) return; list.add({ name: n, qty: qty.trim(), section: guessSection(n), done: false }); setName(''); setQty('') }
  const done = list.items.filter((i) => i.done).length
  return (
    <>
      <form onSubmit={add} className="flex gap-2 mb-4">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="أضف غرضًا… (مثال: طماطم)" aria-label="اسم الغرض" />
        <Input value={qty} onChange={(e) => setQty(e.target.value)} placeholder="الكمية" className="w-24" aria-label="الكمية" />
        <Button type="submit" aria-label="إضافة" className="shrink-0 w-11 px-0"><Plus size={20} /></Button>
      </form>
      {SECTIONS.map((s) => {
        const items = list.items.filter((i) => i.section === s.id)
        if (!items.length) return null
        return (
          <div key={s.id} className="mb-4">
            <p className="text-xs font-extrabold text-ink/50 mb-1.5">{s.emoji} {s.label}</p>
            <Card className="divide-y divide-sand-100">
              {items.map((i) => (
                <div key={i.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Checkbox checked={i.done} onChange={(v) => list.update(i.id, { done: v })} label={i.name} />
                  <span className={cx('flex-1 font-bold', i.done && 'line-through text-ink/40')}>{i.name} <DemoBadge show={i.demo} /></span>
                  {i.qty && <span className="text-xs text-ink/50">{i.qty}</span>}
                  <Select aria-label="القسم" value={i.section} onChange={(e) => list.update(i.id, { section: e.target.value })} className="!h-8 !w-auto !px-1 text-xs !text-[13px] border-transparent bg-transparent">
                    {SECTIONS.map((x) => <option key={x.id} value={x.id}>{x.emoji}</option>)}
                  </Select>
                </div>
              ))}
            </Card>
          </div>
        )
      })}
      {list.items.length === 0 && <Empty icon={ShoppingBasket} title="قائمة المشتريات فارغة" text="نرتّبها لك تلقائيًا حسب أقسام السوبرماركت." />}
      {done > 0 && <Button variant="ghost" className="w-full" onClick={() => list.setItems((l) => l.filter((i) => !i.done))}><Eraser size={17} />حذف المشترى ({done})</Button>}
    </>
  )
}

function Pantry({ pantry, shopping, toast }) {
  const [f, setF] = useState({ name: '', qty: '', expiry: '' })
  const add = (e) => { e.preventDefault(); if (!f.name.trim()) return; pantry.add({ ...f, name: f.name.trim() }); setF({ name: '', qty: '', expiry: '' }) }
  const sorted = [...pantry.items].sort((a, b) => (a.expiry || '9').localeCompare(b.expiry || '9'))
  return (
    <>
      <Card className="p-3 mb-4">
        <form onSubmit={add} className="grid grid-cols-2 gap-2">
          <Input className="col-span-2" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="ماذا لديك في المخزن؟" aria-label="الصنف" />
          <Input value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} placeholder="الكمية" aria-label="الكمية" />
          <Input type="date" value={f.expiry} onChange={(e) => setF({ ...f, expiry: e.target.value })} aria-label="تاريخ الانتهاء" />
          <Button type="submit" className="col-span-2" variant="soft"><Plus size={18} />إضافة للمخزن</Button>
        </form>
      </Card>
      <div className="space-y-2">
        {sorted.map((i) => {
          const left = i.expiry ? daysBetween(todayISO(), i.expiry) : null
          return (
            <Card key={i.id} className="p-3 flex items-center gap-3">
              <span className="text-2xl">📦</span>
              <div className="flex-1 min-w-0">
                <p className="font-bold truncate">{i.name} <DemoBadge show={i.demo} /></p>
                <p className="text-[11px] text-ink/50">{i.qty}{i.expiry && <> · ينتهي {fmtShortDate(i.expiry)} {left != null && <span className={cx('font-bold', left < 0 ? 'text-red-600' : left <= 3 ? 'text-ember-600' : 'text-ink/50')}>({left < 0 ? 'منتهي' : left === 0 ? 'اليوم' : `بعد ${formatCount(left, 'day', { oblique: true })}`})</span>}</>}</p>
              </div>
              <IconButton label="أضف للمشتريات" onClick={() => { shopping.add({ name: i.name, qty: '', section: guessSection(i.name), done: false }); toast('أُضيف لقائمة المشتريات ✓') }}><ShoppingCart size={18} /></IconButton>
              <DeleteButton label="" onConfirm={() => pantry.remove(i.id)} />
            </Card>
          )
        })}
        {pantry.items.length === 0 && <Empty icon={Package} title="المخزن فارغ" text="سجّل ما عندك وتواريخ الانتهاء." />}
      </div>
    </>
  )
}

function Plan({ recipes }) {
  const [plan, setPlan] = useStore('kitchen', 'plan', {})
  const set = (day, meal, v) => setPlan((p) => ({ ...p, [day]: { ...(p[day] || {}), [meal]: v } }))
  const todayIdx = (new Date().getDay() + 1) % 7 // السبت = 0
  return (
    <div className="space-y-2">
      {DAYS.map((d, i) => (
        <Card key={d} className={cx('p-3', i === todayIdx && 'ring-2 ring-ember-300')}>
          <p className="font-extrabold mb-2">{d} {i === todayIdx && <span className="text-xs text-ember-600">· اليوم</span>}</p>
          <div className="grid grid-cols-2 gap-2">
            {[['lunch', 'الغداء'], ['dinner', 'العشاء']].map(([k, l]) => (
              <label key={k} className="block"><span className="text-[11px] text-ink/50 font-bold">{l}</span>
                <Select value={plan[d]?.[k] || ''} onChange={(e) => set(d, k, e.target.value)} className="!h-9 text-sm">
                  <option value="">—</option>
                  {recipes.items.map((r) => <option key={r.id} value={r.title}>{r.title}</option>)}
                  <option value="مطعم / طلب خارجي">مطعم / طلب خارجي</option>
                  <option value="بقايا أمس">بقايا أمس</option>
                </Select>
              </label>
            ))}
          </div>
        </Card>
      ))}
      <p className="text-xs text-ink/50 text-center pt-2">اختر من وصفاتك المحفوظة — أضف وصفات جديدة من تبويب «وصفاتي».</p>
    </div>
  )
}

export default function KitchenPage() {
  const shopping = useCollection('kitchen', 'shopping', [])
  const pantry = useCollection('kitchen', 'pantry', [])
  const recipes = useCollection('kitchen', 'recipes', [])
  const [params] = useSearchParams()
  const [tab, setTab] = useState(params.get('tab') || 'shopping')
  const [newOpen, setNewOpen] = useNewParam()
  const [recipeForm, setRecipeForm] = useState(false)
  const [toast, setToast] = useState('')
  useEffect(() => { const t = params.get('tab'); if (t) setTab(t) }, [params])
  useEffect(() => { if (newOpen && tab === 'recipes') { setRecipeForm(true); setNewOpen(false) } }, [newOpen, tab, setNewOpen])
  const open = shopping.items.filter((i) => !i.done).length
  return (
    <Page title="المطبخ" subtitle="المشتريات، المخزن، وصفاتي وخطة الأسبوع" icon={ChefHat} accent="#e8772e" back="/"
      actions={tab === 'recipes' && <IconButton label="وصفة جديدة" onClick={() => setRecipeForm(true)}><Plus size={22} /></IconButton>}>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'shopping', label: 'المشتريات', icon: ShoppingBasket, count: open },
        { id: 'pantry', label: 'المخزن', icon: Package },
        { id: 'recipes', label: 'وصفاتي', icon: BookOpen },
        { id: 'plan', label: 'الأسبوع', icon: CalendarDays },
      ]} />
      {tab === 'shopping' && <Shopping list={shopping} />}
      {tab === 'pantry' && <Pantry pantry={pantry} shopping={shopping} toast={setToast} />}
      {tab === 'recipes' && <RecipesTab recipes={recipes} shopping={shopping} toast={setToast} formOpen={recipeForm} setFormOpen={setRecipeForm} />}
      {tab === 'plan' && <Plan recipes={recipes} />}
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function KitchenWidget() {
  const shopping = useCollection('kitchen', 'shopping', [])
  const nav = useNavigate()
  const open = shopping.items.filter((i) => !i.done)
  return (
    <button className="text-start w-full" onClick={() => nav('/kitchen')}>
      <Card className="p-3 h-full">
        <p className="font-extrabold flex items-center gap-1.5 mb-1"><ShoppingBasket size={18} className="text-ember-600" />المشتريات</p>
        <p className="text-2xl font-extrabold text-maroon-700">{open.length}</p>
        <p className="text-[11px] text-ink/50 truncate">{open.slice(0, 3).map((i) => i.name).join('، ') || 'القائمة فارغة'}</p>
      </Card>
    </button>
  )
}
