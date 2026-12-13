import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChefHat, ShoppingBasket, Package, BookOpen, CalendarDays, Plus, Clock, Users, ShoppingCart, Eraser } from 'lucide-react'
import { Page, Card, Button, IconButton, Tabs, Empty, Sheet, Field, Input, Textarea, Select, Checkbox, DeleteButton, DemoBadge, PhotoPicker, BlobImage, Toast, cx } from '../../components/ui.jsx'
import { useCollection, useStore, saveBlob, compressImage, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtShortDate, daysBetween, todayISO } from '../../core/format.js'
import { formatCount } from '../../core/plural.js'

import { SECTIONS, guessSection } from './sections.js'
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

function RecipeSheet({ open, onClose, initial, onSave }) {
  const blank = { title: '', time: '', servings: '', ingredients: '', steps: '', photoId: null }
  const [f, setF] = useState(blank)
  useEffect(() => { if (open) setF(initial ? { ...blank, ...initial } : blank) }, [open, initial]) // eslint-disable-line react-hooks/exhaustive-deps
  const onPhoto = async (file) => { const id = `photo-${uid()}`; await saveBlob(id, await compressImage(file)); setF((x) => ({ ...x, photoId: id })) }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل الوصفة' : 'وصفة جديدة'}
      footer={<Button className="w-full" disabled={!f.title.trim()} onClick={() => { onSave({ ...f, title: f.title.trim(), demo: false }); onClose() }}>حفظ الوصفة</Button>}>
      <Field label="اسم الوصفة"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="مثال: كبسة دجاج" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="الوقت (دقيقة)"><Input inputMode="numeric" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="عدد الأشخاص"><Input inputMode="numeric" value={f.servings} onChange={(e) => setF({ ...f, servings: e.target.value })} /></Field>
      </div>
      <Field label="الصورة"><PhotoPicker photoId={f.photoId} onPick={onPhoto} onClear={() => setF({ ...f, photoId: null })} /></Field>
      <Field label="المكونات" hint="كل مكوّن في سطر"><Textarea rows={5} value={f.ingredients} onChange={(e) => setF({ ...f, ingredients: e.target.value })} /></Field>
      <Field label="طريقة التحضير"><Textarea rows={5} value={f.steps} onChange={(e) => setF({ ...f, steps: e.target.value })} /></Field>
    </Sheet>
  )
}

function Recipes({ recipes, shopping, toast, formOpen, setFormOpen }) {
  const [view, setView] = useState(null)
  const [edit, setEdit] = useState(null)
  const r = view && recipes.items.find((x) => x.id === view)
  const lines = (s) => (s || '').split('\n').map((x) => x.trim()).filter(Boolean)
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {recipes.items.map((x) => (
          <button key={x.id} onClick={() => setView(x.id)} className="text-start">
            <Card className="overflow-hidden">
              <div className="h-28 bg-gradient-to-br from-ember-100 to-maroon-100 grid place-items-center text-4xl"><BlobImage id={x.photoId} className="size-full object-cover" fallback={<span>{x.emoji || '🍲'}</span>} /></div>
              <div className="p-2.5"><p className="font-extrabold text-sm truncate">{x.title}</p><p className="text-[11px] text-ink/50 flex items-center gap-2">{x.time && <span className="flex items-center gap-0.5"><Clock size={11} />{x.time} د</span>}{x.servings && <span className="flex items-center gap-0.5"><Users size={11} />{x.servings}</span>}<DemoBadge show={x.demo} /></p></div>
            </Card>
          </button>
        ))}
      </div>
      {recipes.items.length === 0 && <Empty icon={BookOpen} title="لا توجد وصفات" action={<Button onClick={() => setFormOpen(true)}><Plus size={18} />أضف وصفة</Button>} />}
      <Sheet open={!!r} onClose={() => setView(null)} title={r?.title}
        footer={r && <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => { lines(r.ingredients).forEach((n) => shopping.add({ name: n, qty: '', section: guessSection(n), done: false })); toast('أُضيفت المكونات للمشتريات ✓'); setView(null) }}><ShoppingCart size={17} />المكونات للمشتريات</Button>
          <Button variant="soft" onClick={() => { setEdit(r); setView(null) }}>تعديل</Button>
        </div>}>
        {r && <>
          <div className="h-44 rounded-2xl overflow-hidden bg-gradient-to-br from-ember-100 to-maroon-100 grid place-items-center text-6xl mb-3"><BlobImage id={r.photoId} className="size-full object-cover" fallback={<span>{r.emoji || '🍲'}</span>} /></div>
          <p className="font-extrabold mb-1">المكونات</p>
          <ul className="list-disc ps-5 text-ink/80 mb-3 space-y-0.5">{lines(r.ingredients).map((l, i) => <li key={i}>{l}</li>)}</ul>
          <p className="font-extrabold mb-1">الطريقة</p>
          <ol className="list-decimal ps-5 text-ink/80 space-y-1">{lines(r.steps).map((l, i) => <li key={i}>{l}</li>)}</ol>
          <div className="mt-4 flex justify-center"><DeleteButton label="حذف الوصفة" onConfirm={() => { recipes.remove(r.id); setView(null) }} /></div>
        </>}
      </Sheet>
      <RecipeSheet open={formOpen || !!edit} initial={edit} onClose={() => { setFormOpen(false); setEdit(null) }} onSave={(v) => (edit ? recipes.update(edit.id, v) : recipes.add(v))} />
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
      <p className="text-xs text-ink/50 text-center pt-2">اختر من وصفاتك المحفوظة — أضف وصفات جديدة من تبويب «الوصفات».</p>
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
    <Page title="المطبخ" subtitle="المشتريات، المخزن، الوصفات وخطة الأسبوع" icon={ChefHat} accent="#e8772e" back="/"
      actions={tab === 'recipes' && <IconButton label="وصفة جديدة" onClick={() => setRecipeForm(true)}><Plus size={22} /></IconButton>}>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'shopping', label: 'المشتريات', icon: ShoppingBasket, count: open },
        { id: 'pantry', label: 'المخزن', icon: Package },
        { id: 'recipes', label: 'الوصفات', icon: BookOpen },
        { id: 'plan', label: 'الأسبوع', icon: CalendarDays },
      ]} />
      {tab === 'shopping' && <Shopping list={shopping} />}
      {tab === 'pantry' && <Pantry pantry={pantry} shopping={shopping} toast={setToast} />}
      {tab === 'recipes' && <Recipes recipes={recipes} shopping={shopping} toast={setToast} formOpen={recipeForm} setFormOpen={setRecipeForm} />}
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
