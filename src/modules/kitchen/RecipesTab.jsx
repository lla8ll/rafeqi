// تبويب «وصفاتي» داخل قسم المطبخ — امتداد لوصفات المطبخ القائمة على نفس
// مجموعة التخزين (rafeqi:kitchen:recipes) دون قسم مستقل في السجل.
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen, ChefHat, Clock, Copy, Heart, Minus, Pause, Play, Plus, RotateCcw,
  Search, Share2, ShoppingCart, Timer, Trash2, Users, X,
} from 'lucide-react'
import {
  Button, Card, Chip, DeleteButton, DemoBadge, Empty, Field, IconButton, Input,
  PhotoPicker, BlobImage, Select, Sheet, Textarea, cx,
} from '../../components/ui.jsx'
import { saveBlob, compressImage, uid } from '../../core/storage.js'
import { guessSection } from './sections.js'
import {
  UNITS, allTags, buildRecipeFields, extractTimers, formatIngredient, formatRecipeText,
  formatTimer, recipeCook, recipeIngredients, recipePrep, recipeServings, recipeSteps,
  recipeTags, recipeTotalTime, searchRecipes, shoppingAdditions, toArabicDigits,
} from './recipesLogic.js'

const SUGGESTED_TAGS = ['فطور', 'غداء', 'عشاء', 'حلويات', 'سريع', 'صحي', 'رمضان']

function RecipeForm({ open, initial, onClose, onSave }) {
  const blank = {
    title: '', prepTime: '', cookTime: '', servings: '', photoId: null, emoji: '',
    tags: '', favorite: false, ingredientsList: [{ qty: '', unit: '', name: '' }], stepsText: '',
  }
  const [f, setF] = useState(blank)
  useEffect(() => {
    if (!open) return
    if (!initial) { setF(blank); return }
    const ings = recipeIngredients(initial)
    setF({
      title: initial.title || '',
      prepTime: initial.prepTime || '',
      // وصفة قديمة بوقت واحد: يظهر في «الطبخ» حتى لا يضيع عند أول تعديل
      cookTime: initial.cookTime || (!initial.prepTime ? initial.time || '' : ''),
      servings: initial.servings || '', photoId: initial.photoId || null,
      emoji: initial.emoji || '', tags: recipeTags(initial).join('، '),
      favorite: !!initial.favorite,
      ingredientsList: ings.length
        ? ings.map((i) => ({ qty: i.qty ?? '', unit: i.unit, name: i.name }))
        : [{ qty: '', unit: '', name: '' }],
      stepsText: recipeSteps(initial).join('\n'),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial])
  const onPhoto = async (file) => {
    try {
      const id = `photo-${uid()}`
      await saveBlob(id, await compressImage(file))
      setF((x) => ({ ...x, photoId: id }))
    } catch { /* صورة غير مدعومة: تبقى الوصفة بلا صورة */ }
  }
  const setIng = (idx, patch) => setF((x) => ({ ...x, ingredientsList: x.ingredientsList.map((i, j) => (j === idx ? { ...i, ...patch } : i)) }))
  const save = () => {
    onSave(buildRecipeFields({
      ...f,
      stepsList: f.stepsText.split('\n'),
    }))
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل الوصفة' : 'وصفة جديدة'}
      footer={<Button className="w-full" disabled={!f.title.trim()} onClick={save}>حفظ الوصفة</Button>}>
      <Field label="اسم الوصفة"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="مثال: كبسة دجاج" /></Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="التحضير (دقيقة)"><Input inputMode="numeric" value={f.prepTime} onChange={(e) => setF({ ...f, prepTime: e.target.value })} aria-label="وقت التحضير بالدقائق" /></Field>
        <Field label="الطبخ (دقيقة)"><Input inputMode="numeric" value={f.cookTime} onChange={(e) => setF({ ...f, cookTime: e.target.value })} aria-label="وقت الطبخ بالدقائق" /></Field>
        <Field label="الحصص"><Input inputMode="numeric" value={f.servings} onChange={(e) => setF({ ...f, servings: e.target.value })} aria-label="عدد الحصص" /></Field>
      </div>
      <Field label="الصورة (اختيارية، على جهازك)"><PhotoPicker photoId={f.photoId} onPick={onPhoto} onClear={() => setF({ ...f, photoId: null })} /></Field>
      <Field label="الوسوم" hint="افصل بفاصلة: فطور، سريع…">
        <Input value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder={SUGGESTED_TAGS.join('، ')} aria-label="الوسوم" />
      </Field>
      <p className="text-sm font-bold mb-1 text-ink/80">المقادير</p>
      <p className="text-xs text-ink/50 mb-2">الكمية تقبل الكسور: 1/2 أو نصف أو ١٫٥ — وتتضاعف تلقائيًا بتغيير الحصص.</p>
      <div className="space-y-2 mb-2">
        {f.ingredientsList.map((ing, idx) => (
          <div key={idx} className="flex gap-1.5 items-center">
            <Input value={ing.qty} onChange={(e) => setIng(idx, { qty: e.target.value })} placeholder="الكمية" className="w-20 shrink-0" aria-label={`كمية المكوّن ${idx + 1}`} />
            <Select value={ing.unit} onChange={(e) => setIng(idx, { unit: e.target.value })} className="w-28 shrink-0 !px-2" aria-label={`وحدة المكوّن ${idx + 1}`}>
              <option value="">بلا وحدة</option>
              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
            <Input value={ing.name} onChange={(e) => setIng(idx, { name: e.target.value })} placeholder="المكوّن" aria-label={`اسم المكوّن ${idx + 1}`} />
            <IconButton label="حذف المكوّن" onClick={() => setF((x) => ({ ...x, ingredientsList: x.ingredientsList.filter((_, j) => j !== idx) }))}><Trash2 size={16} /></IconButton>
          </div>
        ))}
      </div>
      <Button variant="soft" size="sm" className="mb-4" onClick={() => setF((x) => ({ ...x, ingredientsList: [...x.ingredientsList, { qty: '', unit: '', name: '' }] }))}>
        <Plus size={16} />مكوّن آخر
      </Button>
      <Field label="الخطوات" hint="كل خطوة في سطر — واذكر الوقت داخلها («١٠ دقائق») ليظهر مؤقّت في وضع الطبخ">
        <Textarea rows={6} value={f.stepsText} onChange={(e) => setF({ ...f, stepsText: e.target.value })} aria-label="خطوات التحضير" />
      </Field>
    </Sheet>
  )
}

function Countdown({ seconds, label }) {
  const [left, setLeft] = useState(null)
  const [running, setRunning] = useState(false)
  const endRef = useRef(0)
  useEffect(() => {
    if (!running) return
    const tick = () => {
      const remain = Math.max(0, (endRef.current - Date.now()) / 1000)
      setLeft(remain)
      if (remain <= 0) {
        setRunning(false)
        try { navigator.vibrate?.([200, 100, 200]) } catch { /* لا اهتزاز */ }
      }
    }
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [running])
  const start = () => { endRef.current = Date.now() + (left ?? seconds) * 1000; setRunning(true) }
  const reset = () => { setRunning(false); setLeft(null) }
  const done = left === 0
  return (
    <div className={cx('flex items-center gap-2 rounded-2xl border px-3 py-2', done ? 'bg-ember-100 border-ember-300' : 'bg-white border-sand-200')}>
      <Timer size={18} className="text-ember-600 shrink-0" />
      <span className="font-bold text-sm">{label}</span>
      <span className="text-xl font-extrabold tabular-nums" dir="ltr" aria-label="الوقت المتبقي">{formatTimer(left ?? seconds)}</span>
      {done && <span className="text-sm font-extrabold text-ember-600">انتهى الوقت!</span>}
      <span className="flex-1" />
      {!running
        ? <Button size="sm" variant="ember" onClick={start} aria-label={`بدء مؤقّت ${label}`}><Play size={15} />{left != null && left > 0 ? 'استئناف' : 'ابدأ'}</Button>
        : <Button size="sm" variant="soft" onClick={() => setRunning(false)} aria-label="إيقاف المؤقّت مؤقتًا"><Pause size={15} />إيقاف</Button>}
      {left != null && <IconButton label="تصفير المؤقّت" onClick={reset}><RotateCcw size={16} /></IconButton>}
    </div>
  )
}

/** وضع الطبخ: خط كبير، خطوة بخطوة، شاشة مضيئة، مؤقّتات — كلّه محلي دون اتصال */
function CookMode({ recipe, servings, onClose }) {
  const steps = recipeSteps(recipe)
  const ings = recipeIngredients(recipe)
  const base = recipeServings(recipe)
  const [idx, setIdx] = useState(0)
  const [showIngs, setShowIngs] = useState(false)
  const [manual, setManual] = useState('')
  const [manualTimers, setManualTimers] = useState([])
  const [wake, setWake] = useState('')

  useEffect(() => {
    let lock = null
    let alive = true
    const acquire = async () => {
      try {
        if (!('wakeLock' in navigator)) { if (alive) setWake('المتصفح لا يدعم إبقاء الشاشة مضيئة'); return }
        lock = await navigator.wakeLock.request('screen')
        if (alive) setWake('الشاشة ستبقى مضيئة أثناء الطبخ')
      } catch { if (alive) setWake('تعذّر إبقاء الشاشة مضيئة') }
    }
    acquire()
    const onVis = () => { if (document.visibilityState === 'visible') acquire() }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVis)
      try { lock?.release() } catch { /* أُطلق أصلًا */ }
    }
  }, [])

  const step = steps[idx] || ''
  const timers = extractTimers(step)
  return (
    <div className="fixed inset-0 z-[1200] bg-sand-50 flex flex-col" role="dialog" aria-modal="true" aria-label={`وضع الطبخ: ${recipe.title}`}>
      <header className="flex items-center gap-2 px-4 h-14 border-b border-sand-200 pt-safe">
        <ChefHat size={20} className="text-ember-600" />
        <p className="flex-1 font-extrabold truncate">{recipe.title} · {toArabicDigits(servings)} حصص</p>
        <IconButton label="إغلاق وضع الطبخ" onClick={onClose}><X size={22} /></IconButton>
      </header>
      <div className="flex-1 overflow-y-auto px-5 py-5 max-w-2xl w-full mx-auto">
        {wake && <p className="text-xs text-ink/50 mb-3">{wake}</p>}
        <button className="text-sm font-bold text-maroon-700 mb-4" onClick={() => setShowIngs((v) => !v)} aria-expanded={showIngs}>
          {showIngs ? 'إخفاء المقادير' : 'عرض المقادير'}
        </button>
        {showIngs && (
          <ul className="mb-5 space-y-1 text-lg">
            {ings.map((i, j) => <li key={j}>• {formatIngredient(i, base, servings)}</li>)}
          </ul>
        )}
        {steps.length ? (
          <>
            <p className="text-sm font-extrabold text-ember-600 mb-2">الخطوة {toArabicDigits(idx + 1)} من {toArabicDigits(steps.length)}</p>
            <div className="h-1.5 rounded-full bg-sand-200 mb-5 overflow-hidden">
              <div className="h-full bg-ember-500 transition-all" style={{ width: `${((idx + 1) / steps.length) * 100}%` }} />
            </div>
            <p className="text-3xl leading-relaxed font-bold mb-6">{step}</p>
            <div className="space-y-2">
              {timers.map((t) => <Countdown key={`${idx}-${t.seconds}`} seconds={t.seconds} label={t.label} />)}
              {manualTimers.map((t) => <Countdown key={t.id} seconds={t.seconds} label={t.label} />)}
            </div>
            <form className="flex gap-2 mt-4" onSubmit={(e) => {
              e.preventDefault()
              const mins = Number(String(manual).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
              if (mins > 0) { setManualTimers((l) => [...l, { id: uid(), seconds: mins * 60, label: `مؤقّت يدوي ${toArabicDigits(mins)} دقيقة` }]); setManual('') }
            }}>
              <Input value={manual} onChange={(e) => setManual(e.target.value)} inputMode="numeric" placeholder="مؤقّت يدوي بالدقائق…" aria-label="مؤقّت يدوي بالدقائق" />
              <Button type="submit" variant="soft" className="shrink-0"><Timer size={17} />أضف مؤقّتًا</Button>
            </form>
          </>
        ) : <p className="text-2xl font-bold">لا خطوات مسجلة لهذه الوصفة بعد.</p>}
      </div>
      {steps.length > 0 && (
        <footer className="px-4 py-3 pb-[calc(12px+var(--safe-bottom))] border-t border-sand-200 flex gap-2 max-w-2xl w-full mx-auto">
          <Button variant="outline" className="flex-1" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>السابقة</Button>
          {idx < steps.length - 1
            ? <Button variant="ember" className="flex-1" onClick={() => setIdx(idx + 1)}>الخطوة التالية</Button>
            : <Button variant="ember" className="flex-1" onClick={onClose}>بالعافية! إنهاء</Button>}
        </footer>
      )}
    </div>
  )
}

export default function RecipesTab({ recipes, shopping, toast, formOpen, setFormOpen }) {
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('')
  const [favOnly, setFavOnly] = useState(false)
  const [viewId, setViewId] = useState(null)
  const [edit, setEdit] = useState(null)
  const [servings, setServings] = useState(1)
  const [cooking, setCooking] = useState(false)

  const tags = useMemo(() => allTags(recipes.items), [recipes.items])
  const shown = useMemo(
    () => searchRecipes(recipes.items, { query, tag, favoritesOnly: favOnly }),
    [recipes.items, query, tag, favOnly],
  )
  const r = viewId ? recipes.items.find((x) => x.id === viewId) : null
  useEffect(() => { if (r) setServings(recipeServings(r)) }, [viewId]) // eslint-disable-line react-hooks/exhaustive-deps

  const addToShopping = (recipe, targetServings) => {
    const { additions, skipped } = shoppingAdditions(
      recipeIngredients(recipe), shopping.items, recipeServings(recipe), targetServings,
    )
    if (additions.length) {
      const now = new Date().toISOString()
      shopping.setItems((l) => [
        ...additions.map((a) => ({ id: uid(), name: a.name, qty: a.qty, section: guessSection(a.name), done: false, createdAt: now })),
        ...l,
      ])
    }
    toast(additions.length
      ? `أُضيف ${toArabicDigits(additions.length)} للمشتريات${skipped.length ? ` · تُخطي ${toArabicDigits(skipped.length)} موجود أصلًا` : ''} ✓`
      : 'كل المقادير موجودة في قائمة المشتريات أصلًا')
  }

  const share = async (recipe, targetServings) => {
    const text = formatRecipeText(recipe, targetServings)
    try {
      if (navigator.share) { await navigator.share({ title: recipe.title, text }); return }
      throw new Error('no-share')
    } catch (e) {
      if (e?.name === 'AbortError') return
      try { await navigator.clipboard.writeText(text); toast('نُسخت الوصفة ✓') }
      catch { toast('تعذّرت المشاركة والنسخ في هذا المتصفح') }
    }
  }
  const copy = async (recipe, targetServings) => {
    try { await navigator.clipboard.writeText(formatRecipeText(recipe, targetServings)); toast('نُسخت الوصفة ✓') }
    catch { toast('تعذّر النسخ في هذا المتصفح') }
  }

  return (
    <>
      <div className="relative mb-3">
        <Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بمكوّن أو وسم أو اسم…" className="ps-10" aria-label="بحث في الوصفات" />
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-4 pb-0.5">
        <Chip active={!tag && !favOnly} onClick={() => { setTag(''); setFavOnly(false) }}>الكل</Chip>
        <Chip active={favOnly} onClick={() => setFavOnly((v) => !v)}>♥ المفضلة</Chip>
        {tags.map((t) => <Chip key={t} active={tag === t} onClick={() => setTag(tag === t ? '' : t)}>{t}</Chip>)}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {shown.map((x) => (
          <Card key={x.id} className="overflow-hidden relative">
            <button onClick={() => setViewId(x.id)} className="text-start w-full">
              <div className="h-28 bg-gradient-to-br from-ember-100 to-maroon-100 grid place-items-center text-4xl">
                <BlobImage id={x.photoId} className="size-full object-cover" fallback={<span>{x.emoji || '🍲'}</span>} />
              </div>
              <div className="p-2.5">
                <p className="font-extrabold text-sm truncate">{x.title}</p>
                <p className="text-[11px] text-ink/50 flex items-center gap-2 flex-wrap">
                  {recipeTotalTime(x) ? <span className="flex items-center gap-0.5"><Clock size={11} />{toArabicDigits(recipeTotalTime(x))} د</span> : null}
                  {x.servings ? <span className="flex items-center gap-0.5"><Users size={11} />{toArabicDigits(x.servings)}</span> : null}
                  <DemoBadge show={x.demo} />
                </p>
                {recipeTags(x).length > 0 && (
                  <p className="flex gap-1 flex-wrap mt-1">
                    {recipeTags(x).map((t) => <span key={t} className="text-[10px] font-bold rounded-full bg-maroon-50 text-maroon-700 px-1.5 py-0.5">{t}</span>)}
                  </p>
                )}
              </div>
            </button>
            <button
              aria-label={x.favorite ? `إزالة ${x.title} من المفضلة` : `إضافة ${x.title} للمفضلة`}
              aria-pressed={!!x.favorite}
              onClick={() => recipes.update(x.id, { favorite: !x.favorite })}
              className="absolute top-2 end-2 grid place-items-center size-8 rounded-full bg-white/85 shadow-sm active:scale-95"
            >
              <Heart size={17} className={x.favorite ? 'fill-red-500 text-red-500' : 'text-ink/50'} />
            </button>
          </Card>
        ))}
      </div>
      {recipes.items.length === 0 && (
        <Empty icon={BookOpen} title="لا توجد وصفات بعد" text="أضف وصفتك الأولى بمقاديرها وخطواتها."
          action={<Button onClick={() => setFormOpen(true)}><Plus size={18} />أضف وصفة</Button>} />
      )}
      {recipes.items.length > 0 && shown.length === 0 && (
        <Empty icon={Search} title="لا نتائج" text="جرّب مكوّنًا أو وسمًا آخر." />
      )}

      <Sheet open={!!r && !cooking} onClose={() => setViewId(null)} title={r?.title}
        footer={r && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ember" onClick={() => setCooking(true)}><ChefHat size={17} />وضع الطبخ</Button>
            <Button onClick={() => addToShopping(r, servings)}><ShoppingCart size={17} />المقادير للمشتريات</Button>
            <Button variant="soft" onClick={() => share(r, servings)}><Share2 size={16} />مشاركة</Button>
            <Button variant="soft" onClick={() => copy(r, servings)}><Copy size={16} />نسخ</Button>
          </div>
        )}>
        {r && (
          <>
            <div className="h-44 rounded-2xl overflow-hidden bg-gradient-to-br from-ember-100 to-maroon-100 grid place-items-center text-6xl mb-3">
              <BlobImage id={r.photoId} className="size-full object-cover" fallback={<span>{r.emoji || '🍲'}</span>} />
            </div>
            <p className="text-sm text-ink/60 flex items-center gap-3 flex-wrap mb-3">
              {recipePrep(r) ? <span>التحضير {toArabicDigits(recipePrep(r))} دقيقة</span> : null}
              {recipeCook(r) ? <span>الطبخ {toArabicDigits(recipeCook(r))} دقيقة</span> : null}
              {!recipePrep(r) && !recipeCook(r) && recipeTotalTime(r) ? <span>الوقت {toArabicDigits(recipeTotalTime(r))} دقيقة</span> : null}
              {recipeTags(r).map((t) => <span key={t} className="text-[11px] font-bold rounded-full bg-maroon-50 text-maroon-700 px-2 py-0.5">{t}</span>)}
            </p>
            <div className="flex items-center gap-3 mb-3">
              <p className="font-extrabold flex-1">المقادير</p>
              <span className="text-xs font-bold text-ink/50">الحصص</span>
              <IconButton label="إنقاص الحصص" onClick={() => setServings((s) => Math.max(1, s - 1))}><Minus size={18} /></IconButton>
              <span className="text-lg font-extrabold w-8 text-center" aria-label="عدد الحصص الحالي">{toArabicDigits(servings)}</span>
              <IconButton label="زيادة الحصص" onClick={() => setServings((s) => Math.min(50, s + 1))}><Plus size={18} /></IconButton>
            </div>
            <ul className="space-y-1 text-ink/85 mb-4">
              {recipeIngredients(r).map((i, j) => <li key={j}>• {formatIngredient(i, recipeServings(r), servings)}</li>)}
              {recipeIngredients(r).length === 0 && <li className="text-ink/50">لا مقادير مسجلة.</li>}
            </ul>
            <p className="font-extrabold mb-1">الخطوات</p>
            <ol className="space-y-1.5 text-ink/85">
              {recipeSteps(r).map((s, j) => <li key={j}><b className="text-ember-600">{toArabicDigits(j + 1)}.</b> {s}</li>)}
              {recipeSteps(r).length === 0 && <li className="text-ink/50">لا خطوات مسجلة.</li>}
            </ol>
            <div className="mt-5 flex items-center justify-center gap-2">
              <Button variant="soft" size="sm" onClick={() => { setEdit(r); setViewId(null) }}>تعديل</Button>
              <Button variant="soft" size="sm" aria-pressed={!!r.favorite} onClick={() => recipes.update(r.id, { favorite: !r.favorite })}>
                <Heart size={15} className={r.favorite ? 'fill-red-500 text-red-500' : ''} />{r.favorite ? 'في المفضلة' : 'أضف للمفضلة'}
              </Button>
              <DeleteButton label="حذف الوصفة" onConfirm={() => { recipes.remove(r.id); setViewId(null) }} />
            </div>
          </>
        )}
      </Sheet>

      {cooking && r && <CookMode recipe={r} servings={servings} onClose={() => setCooking(false)} />}

      <RecipeForm open={formOpen || !!edit} initial={edit}
        onClose={() => { setFormOpen(false); setEdit(null) }}
        onSave={(v) => (edit ? recipes.update(edit.id, { ...v, demo: false }) : recipes.add({ ...v, demo: false }))} />
    </>
  )
}
