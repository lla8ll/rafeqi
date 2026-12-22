import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  GraduationCap, Layers, Plus, Search, Pencil, Play, Upload, Flame,
  Target, CalendarClock, Sparkles, RotateCcw, Check, X, Trash2,
} from 'lucide-react'
import {
  Page, Card, Button, Chip, Sheet, Field, Input, Textarea, Select, Empty,
  DeleteButton, Toast, IconButton, cx,
} from '../../components/ui.jsx'
import { useCollection, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { todayISO, fmtShortDate } from '../../core/format.js'
import {
  GRADES, reviewCard, previewIntervals, intervalLabel, newCardSchedule,
  dueCards, deckStats, retention, reviewStreak, parseTags, searchCards,
  parseImport, planImport, normalizeText, STARTER_DECK_NAME, STARTER_CARDS,
  MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, MAX_LOG_ENTRIES,
} from './logic.js'

export const NS = 'flashcards'
export const ACCENT = '#0f766e'

const GRADE_STYLE = {
  again: 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200',
  hard: 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200',
  good: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200',
  easy: 'bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200',
}

const makeCard = (row, deckId, today) => {
  const now = new Date().toISOString()
  return {
    id: uid(), deckId, front: row.front.trim(), back: row.back.trim(),
    example: (row.example || '').trim(), tags: row.tags || [],
    ...newCardSchedule(today), createdAt: now, updatedAt: now,
  }
}

function StatBox({ icon: Icon, label, value, hint }) {
  return (
    <Card className="p-3 text-center">
      <Icon size={18} className="mx-auto mb-1" style={{ color: ACCENT }} />
      <p className="text-xl font-extrabold leading-none">{value}</p>
      <p className="text-xs font-bold text-ink/60 mt-1">{label}</p>
      {hint && <p className="text-[11px] text-ink/45">{hint}</p>}
    </Card>
  )
}

// ---------- جلسة المراجعة: قلب البطاقة ثم التقييم (تعمل دون اتصال) ----------
function ReviewSession({ queue, cardsById, today, onGrade, onExit }) {
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [results, setResults] = useState([])
  const card = cardsById.get(queue[idx])
  const done = idx >= queue.length || !card

  const grade = (g) => {
    const updated = onGrade(card, g)
    setResults((r) => [...r, { grade: g, interval: updated.interval }])
    setFlipped(false)
    setIdx((i) => i + 1)
  }

  if (done) {
    const again = results.filter((r) => r.grade === 'again').length
    return (
      <Page title="كلماتي" subtitle="انتهت جلسة المراجعة" icon={GraduationCap} accent={ACCENT} back="/flashcards">
        <Card className="p-6 text-center">
          <span className="mx-auto mb-3 grid place-items-center size-14 rounded-2xl bg-teal-50 text-teal-700"><Check size={28} /></span>
          <p className="text-lg font-extrabold">أحسنت! راجعت {results.length} بطاقة</p>
          <p className="text-sm text-ink/60 mt-1">
            {again ? `${again} بطاقة ستعود غدًا لتثبيتها، والباقي جُدول بفترات أطول حسب تقييمك.` : 'كلها جُدولت بفترات أطول حسب تقييمك — التكرار المتباعد يعمل لصالحك.'}
          </p>
          <Button className="mt-4" onClick={onExit}>عودة إلى كلماتي</Button>
        </Card>
      </Page>
    )
  }

  const previews = previewIntervals(card, today)
  return (
    <Page title="جلسة مراجعة" subtitle={`بطاقة ${idx + 1} من ${queue.length}`} icon={GraduationCap} accent={ACCENT}
      actions={<IconButton label="إنهاء الجلسة" onClick={onExit}><X size={20} /></IconButton>}>
      <div className="h-2 rounded-full bg-sand-100 overflow-hidden mb-4" role="progressbar"
        aria-valuenow={idx} aria-valuemin={0} aria-valuemax={queue.length} aria-label="تقدم الجلسة">
        <div className="h-full rounded-full transition-all" style={{ width: `${(idx / queue.length) * 100}%`, background: ACCENT }} />
      </div>

      <button type="button" onClick={() => setFlipped((f) => !f)} aria-label={flipped ? 'إخفاء الإجابة' : 'قلب البطاقة لإظهار الإجابة'}
        className="w-full text-start">
        <Card className="p-6 min-h-64 flex flex-col items-center justify-center text-center gap-3 active:scale-[.99] transition">
          <span className="text-xs font-bold text-ink/45">{flipped ? 'الظهر' : 'الوجه — تذكّر ثم اقلب'}</span>
          <span className="text-3xl font-extrabold leading-snug break-words" dir="auto">{card.front}</span>
          {flipped ? (
            <>
              <span className="w-16 border-t-2 border-sand-200" />
              <span className="text-2xl font-bold leading-snug break-words" dir="auto">{card.back}</span>
              {card.example && <span className="text-sm text-ink/60 leading-relaxed" dir="auto">{card.example}</span>}
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm font-bold" style={{ color: ACCENT }}>
              <RotateCcw size={15} />اضغط لقلب البطاقة
            </span>
          )}
          {!!card.tags?.length && (
            <span className="flex flex-wrap justify-center gap-1">
              {card.tags.map((t) => <span key={t} className="text-[11px] font-bold rounded-full bg-sand-100 text-ink/60 px-2 py-0.5">#{t}</span>)}
            </span>
          )}
        </Card>
      </button>

      {flipped ? (
        <div className="grid grid-cols-4 gap-2 mt-4">
          {GRADES.map((g) => (
            <button key={g.id} type="button" onClick={() => grade(g.id)}
              className={cx('rounded-2xl py-3 px-1 font-extrabold transition active:scale-[.97]', GRADE_STYLE[g.id])}>
              {g.label}
              <span className="block text-[11px] font-bold opacity-70 mt-0.5">{intervalLabel(previews[g.id])}</span>
            </button>
          ))}
        </div>
      ) : (
        <Button className="w-full mt-4" size="lg" onClick={() => setFlipped(true)}>إظهار الإجابة</Button>
      )}
      <p className="text-center text-xs text-ink/45 mt-3">تقييمك يحدد موعد المراجعة التالية بخوارزمية SM-2 — كل شيء يعمل دون اتصال.</p>
    </Page>
  )
}

export default function FlashcardsPage() {
  const decks = useCollection(NS, 'decks')
  const cards = useCollection(NS, 'cards')
  const log = useCollection(NS, 'reviewLog')
  const today = todayISO()
  const [toast, setToast] = useState('')
  const [selectedDeck, setSelectedDeck] = useState('all')
  const [query, setQuery] = useState('')
  const [session, setSession] = useState(null) // [cardId...]
  const [deckForm, setDeckForm] = useState(null) // {id?, name, description}
  const [cardForm, setCardForm] = useState(null) // {id?, deckId, newDeckName, front, back, example, tags}
  const [cardError, setCardError] = useState('')
  const [deleteDeck, setDeleteDeck] = useState(null)
  const [importState, setImportState] = useState(null) // {parsed, fileName, deckId, newDeckName}
  const [pasteText, setPasteText] = useState('')
  const fileRef = useRef()

  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => {
    if (newOpen) { openCardForm(); setNewOpen(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newOpen])

  const deckNameOf = (id) => decks.items.find((d) => d.id === id)?.name || ''
  const stats = deckStats(cards.items, today)
  const ret = retention(log.items)
  const streak = reviewStreak(log.items, today)
  const starterInstalled = decks.items.some((d) => normalizeText(d.name) === normalizeText(STARTER_DECK_NAME))
  const visibleCards = useMemo(
    () => searchCards(cards.items, query, selectedDeck === 'all' ? null : selectedDeck, deckNameOf),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards.items, query, selectedDeck, decks.items],
  )

  function openCardForm(deckId, card) {
    setCardError('')
    setCardForm(card ? {
      id: card.id, deckId: card.deckId, newDeckName: '', front: card.front, back: card.back,
      example: card.example || '', tags: (card.tags || []).join(' '),
    } : {
      id: null, deckId: deckId || (selectedDeck !== 'all' ? selectedDeck : decks.items[0]?.id || ''),
      newDeckName: '', front: '', back: '', example: '', tags: '',
    })
  }

  function saveDeck() {
    const name = deckForm.name.trim()
    if (!name) return
    const dup = decks.items.some((d) => d.id !== deckForm.id && normalizeText(d.name) === normalizeText(name))
    if (dup) { setToast('يوجد مجموعة بهذا الاسم'); return }
    if (deckForm.id) decks.update(deckForm.id, { name, description: deckForm.description.trim() })
    else {
      const d = decks.add({ name, description: deckForm.description.trim() })
      setSelectedDeck(d.id)
    }
    setDeckForm(null)
    setToast('حُفظت المجموعة')
  }

  function saveCard(again) {
    const front = cardForm.front.trim()
    const back = cardForm.back.trim()
    if (!front || !back) { setCardError('الوجه والظهر مطلوبان'); return }
    let deckId = cardForm.deckId
    if (!deckId) {
      const name = cardForm.newDeckName.trim()
      if (!name) { setCardError('اختر مجموعة أو اكتب اسم مجموعة جديدة'); return }
      const existing = decks.items.find((d) => normalizeText(d.name) === normalizeText(name))
      deckId = existing ? existing.id : decks.add({ name, description: '' }).id
    }
    const dup = cards.items.some((c) => c.id !== cardForm.id && c.deckId === deckId
      && normalizeText(c.front) === normalizeText(front) && normalizeText(c.back) === normalizeText(back))
    if (dup) { setCardError('هذه البطاقة موجودة أصلًا في المجموعة (نفس الوجه والظهر)'); return }
    const fields = { deckId, front, back, example: cardForm.example.trim(), tags: parseTags(cardForm.tags) }
    if (cardForm.id) cards.update(cardForm.id, fields)
    else cards.add({ ...fields, ...newCardSchedule(today) })
    setSelectedDeck(deckId)
    setToast(cardForm.id ? 'حُفظت البطاقة' : 'أُضيفت البطاقة — مستحقة اليوم')
    if (again && !cardForm.id) setCardForm({ ...cardForm, deckId, newDeckName: '', front: '', back: '', example: '' })
    else setCardForm(null)
  }

  function confirmDeleteDeck() {
    const d = deleteDeck
    cards.setItems((l) => l.filter((c) => c.deckId !== d.id))
    decks.remove(d.id)
    if (selectedDeck === d.id) setSelectedDeck('all')
    setDeleteDeck(null)
    setToast(`حُذفت مجموعة «${d.name}» وبطاقاتها`)
  }

  function installStarter() {
    let deck = decks.items.find((d) => normalizeText(d.name) === normalizeText(STARTER_DECK_NAME))
    if (!deck) deck = decks.add({ name: STARTER_DECK_NAME, description: '٣٠ كلمة إنجليزية أساسية مع أمثلة' })
    const { toAdd, duplicates } = planImport(cards.items, STARTER_CARDS, deck.id)
    if (toAdd.length) cards.setItems((l) => [...toAdd.map((r) => makeCard(r, deck.id, today)), ...l])
    setSelectedDeck(deck.id)
    setToast(toAdd.length ? `ثُبّتت المجموعة الجاهزة: ${toAdd.length} بطاقة` : 'المجموعة الجاهزة مثبّتة أصلًا دون تكرار')
    return duplicates
  }

  function startSession(deckId) {
    const queue = dueCards(cards.items, today, deckId || null).map((c) => c.id)
    if (!queue.length) { setToast('لا بطاقات مستحقة الآن — عد غدًا'); return }
    setSession(queue)
  }

  function gradeCard(card, grade) {
    const updated = reviewCard(card, grade, today)
    cards.update(card.id, {
      ease: updated.ease, interval: updated.interval, reps: updated.reps,
      lapses: updated.lapses, dueDate: updated.dueDate, lastReviewedAt: today,
    })
    const entry = {
      id: uid(), cardId: card.id, deckId: card.deckId, grade, date: today,
      interval: updated.interval, ease: updated.ease, createdAt: new Date().toISOString(),
    }
    log.setItems((l) => [entry, ...l].slice(0, MAX_LOG_ENTRIES))
    return updated
  }

  async function onImportFile(file) {
    if (!file) return
    if (file.size > MAX_IMPORT_BYTES) {
      setToast(`الملف أكبر من ${Math.round(MAX_IMPORT_BYTES / 1024)}KB — قسّمه لملفات أصغر`)
      return
    }
    try {
      const parsed = parseImport(await file.text())
      setImportState((s) => ({ ...(s || {}), parsed, fileName: file.name }))
    } catch (e) { setToast(e.message) }
  }

  function previewPaste() {
    try {
      const parsed = parseImport(pasteText)
      setImportState((s) => ({ ...(s || {}), parsed, fileName: 'نص ملصوق' }))
    } catch (e) { setToast(e.message) }
  }

  function openImport(deckId) {
    setPasteText('')
    setImportState({
      parsed: null, fileName: '',
      deckId: deckId || (selectedDeck !== 'all' ? selectedDeck : decks.items[0]?.id || ''),
      newDeckName: '',
    })
  }

  const importPlan = useMemo(() => {
    if (!importState?.parsed) return null
    return planImport(cards.items, importState.parsed.rows, importState.deckId || '__new__')
  }, [importState, cards.items])

  function confirmImport() {
    let deckId = importState.deckId
    if (!deckId) {
      const name = importState.newDeckName.trim()
      if (!name) { setToast('اختر مجموعة أو اكتب اسم مجموعة جديدة'); return }
      const existing = decks.items.find((d) => normalizeText(d.name) === normalizeText(name))
      deckId = existing ? existing.id : decks.add({ name, description: '' }).id
    }
    // إعادة التخطيط لحظة التأكيد (قد تكون المجموعة جديدة باسم قائم)
    const plan = planImport(cards.items, importState.parsed.rows, deckId)
    if (plan.toAdd.length) cards.setItems((l) => [...plan.toAdd.map((r) => makeCard(r, deckId, today)), ...l])
    setSelectedDeck(deckId)
    setImportState(null)
    setToast(`استُوردت ${plan.toAdd.length} بطاقة${plan.duplicates ? ` وتُخطّي ${plan.duplicates} مكررة` : ''}`)
  }

  if (session) {
    return (
      <ReviewSession queue={session} today={today}
        cardsById={new Map(cards.items.map((c) => [c.id, c]))}
        onGrade={gradeCard} onExit={() => setSession(null)} />
    )
  }

  return (
    <Page title="كلماتي" subtitle="بطاقات تعليمية بتكرار متباعد SM-2" icon={GraduationCap} accent={ACCENT} back="/"
      actions={<>
        <IconButton label="استيراد CSV أو TSV" onClick={() => openImport()}><Upload size={19} /></IconButton>
        <IconButton label="بطاقة جديدة" onClick={() => openCardForm()}><Plus size={21} /></IconButton>
      </>}>
      <div className="grid grid-cols-4 gap-2 mb-4">
        <StatBox icon={CalendarClock} label="مستحق اليوم" value={stats.due} hint={`من ${stats.total} بطاقة`} />
        <StatBox icon={Target} label="نسبة الاحتفاظ" value={ret.rate == null ? '—' : `${ret.rate}٪`}
          hint={ret.total ? `${ret.passed}/${ret.total} مراجعة` : 'لا مراجعات بعد'} />
        <StatBox icon={Flame} label="سلسلة المراجعة" value={streak} hint={streak === 1 ? 'يوم واحد' : 'أيام متتالية'} />
        <StatBox icon={Layers} label="المجموعات" value={decks.items.length} hint={`${stats.learned} بطاقة متعلَّمة`} />
      </div>

      {stats.due > 0 && (
        <Button size="lg" className="w-full mb-4" onClick={() => startSession(null)}>
          <Play size={19} />ابدأ مراجعة اليوم ({stats.due} بطاقة مستحقة)
        </Button>
      )}

      {decks.items.length === 0 ? (
        <Empty icon={GraduationCap} title="لا مجموعات بعد"
          text="أنشئ مجموعة وبطاقاتك الأولى، أو ثبّت مجموعة مفردات إنجليزية أساسية جاهزة (٣٠ بطاقة) لتبدأ فورًا، أو استورد ملف CSV/TSV."
          action={(
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setDeckForm({ id: null, name: '', description: '' })}><Plus size={17} />مجموعة جديدة</Button>
              <Button variant="ember" onClick={installStarter}><Sparkles size={17} />تثبيت المجموعة الجاهزة</Button>
              <Button variant="outline" onClick={() => openImport()}><Upload size={17} />استيراد CSV/TSV</Button>
            </div>
          )} />
      ) : (
        <>
          <div className="flex items-center gap-2 mb-2">
            <h2 className="flex-1 font-extrabold">المجموعات</h2>
            {!starterInstalled && (
              <Button variant="soft" size="sm" onClick={installStarter}><Sparkles size={15} />المجموعة الجاهزة</Button>
            )}
            <Button variant="soft" size="sm" onClick={() => setDeckForm({ id: null, name: '', description: '' })}>
              <Plus size={15} />مجموعة
            </Button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2 mb-5">
            {decks.items.map((d) => {
              const s = deckStats(cards.items, today, d.id)
              const active = selectedDeck === d.id
              return (
                <Card key={d.id} className={cx('p-3', active && 'ring-2 ring-teal-600/60')}>
                  <button type="button" className="w-full text-start" onClick={() => setSelectedDeck(active ? 'all' : d.id)}
                    aria-label={`عرض بطاقات مجموعة ${d.name}`}>
                    <p className="font-extrabold flex items-center gap-1.5">
                      <Layers size={16} style={{ color: ACCENT }} />{d.name}
                      {s.due > 0 && <span className="text-[11px] font-extrabold rounded-full bg-ember-100 text-ember-600 px-2 py-0.5">{s.due} مستحقة</span>}
                    </p>
                    {d.description && <p className="text-xs text-ink/55 mt-0.5">{d.description}</p>}
                    <p className="text-xs text-ink/60 mt-1">{s.total} بطاقة · {s.fresh} جديدة · {s.learned} متعلَّمة</p>
                  </button>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    <Button size="sm" disabled={!s.due} onClick={() => startSession(d.id)}><Play size={14} />مراجعة</Button>
                    <Button size="sm" variant="soft" onClick={() => openCardForm(d.id)}><Plus size={14} />بطاقة</Button>
                    <Button size="sm" variant="ghost" onClick={() => openImport(d.id)}><Upload size={14} />استيراد</Button>
                    <IconButton label={`تعديل مجموعة ${d.name}`}
                      onClick={() => setDeckForm({ id: d.id, name: d.name, description: d.description || '' })}>
                      <Pencil size={15} />
                    </IconButton>
                    <IconButton label={`حذف مجموعة ${d.name}`} className="text-red-600" onClick={() => setDeleteDeck(d)}>
                      <Trash2 size={15} />
                    </IconButton>
                  </div>
                </Card>
              )
            })}
          </div>

          <div className="flex gap-2 mb-3">
            <div className="relative flex-1 min-w-0">
              <Search size={17} className="absolute top-1/2 -translate-y-1/2 start-3 text-ink/40" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} className="ps-9"
                placeholder="ابحث في البطاقات…" aria-label="بحث في البطاقات" />
            </div>
            <Select value={selectedDeck} onChange={(e) => setSelectedDeck(e.target.value)}
              className="w-32 shrink-0" aria-label="تصفية بالمجموعة">
              <option value="all">كل المجموعات</option>
              {decks.items.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </div>

          <div className="flex items-center gap-2 mb-2">
            <h2 className="flex-1 font-extrabold">
              البطاقات {selectedDeck !== 'all' && `— ${deckNameOf(selectedDeck)}`}
              <span className="text-sm text-ink/50 font-bold"> ({visibleCards.length})</span>
            </h2>
            <Button variant="soft" size="sm" onClick={() => openCardForm()}><Plus size={15} />بطاقة سريعة</Button>
          </div>

          {visibleCards.length === 0 ? (
            <Empty icon={Layers} title={query ? 'لا نتائج للبحث' : 'لا بطاقات هنا بعد'}
              text={query ? 'جرّب كلمة أخرى أو امسح البحث.' : 'أضف بطاقة سريعة أو استورد ملف CSV/TSV بمعاينة قبل الدمج.'} />
          ) : (
            <div className="space-y-2 pb-4">
              {visibleCards.slice(0, 100).map((c) => {
                const due = (c.dueDate || today) <= today
                return (
                  <Card key={c.id} className="p-3 flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold break-words" dir="auto">{c.front}
                        <span className="text-ink/40 font-bold"> ← </span>
                        <span dir="auto">{c.back}</span>
                      </p>
                      {c.example && <p className="text-xs text-ink/55 mt-0.5 break-words" dir="auto">{c.example}</p>}
                      <p className="text-[11px] text-ink/50 mt-1 flex flex-wrap gap-x-2">
                        <span>{deckNameOf(c.deckId)}</span>
                        <span className={due ? 'font-extrabold text-ember-600' : ''}>
                          {due ? 'مستحقة اليوم' : `المراجعة ${fmtShortDate(c.dueDate)}`}
                        </span>
                        {c.reps > 0 && <span>فترة {c.interval} يوم · تكرار {c.reps}</span>}
                        {c.lapses > 0 && <span>نسيان {c.lapses}</span>}
                        {(c.tags || []).map((t) => <span key={t}>#{t}</span>)}
                      </p>
                    </div>
                    <IconButton label={`تعديل بطاقة ${c.front}`} onClick={() => openCardForm(c.deckId, c)}><Pencil size={15} /></IconButton>
                    <DeleteButton label="" onConfirm={() => { cards.remove(c.id); setToast('حُذفت البطاقة') }} />
                  </Card>
                )
              })}
              {visibleCards.length > 100 && (
                <p className="text-center text-xs text-ink/50">تُعرض أول 100 بطاقة — استخدم البحث للوصول للبقية.</p>
              )}
            </div>
          )}
        </>
      )}

      {/* مجموعة: إنشاء/تعديل */}
      <Sheet open={!!deckForm} onClose={() => setDeckForm(null)} title={deckForm?.id ? 'تعديل مجموعة' : 'مجموعة جديدة'}
        footer={deckForm && <Button className="w-full" disabled={!deckForm.name.trim()} onClick={saveDeck}>حفظ المجموعة</Button>}>
        {deckForm && (
          <>
            <Field label="اسم المجموعة">
              <Input value={deckForm.name} autoFocus aria-label="اسم المجموعة" placeholder="مثال: مفردات إنجليزية"
                onChange={(e) => setDeckForm({ ...deckForm, name: e.target.value })} />
            </Field>
            <Field label="وصف (اختياري)">
              <Input value={deckForm.description} aria-label="وصف المجموعة" placeholder="لمن هذه المجموعة؟"
                onChange={(e) => setDeckForm({ ...deckForm, description: e.target.value })} />
            </Field>
          </>
        )}
      </Sheet>

      {/* بطاقة: إضافة سريعة/تعديل */}
      <Sheet open={!!cardForm} onClose={() => setCardForm(null)} title={cardForm?.id ? 'تعديل بطاقة' : 'بطاقة جديدة'}
        footer={cardForm && (
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => saveCard(false)}>{cardForm.id ? 'حفظ البطاقة' : 'إضافة البطاقة'}</Button>
            {!cardForm.id && <Button variant="soft" onClick={() => saveCard(true)}>حفظ وأخرى</Button>}
          </div>
        )}>
        {cardForm && (
          <>
            {decks.items.length > 0 ? (
              <Field label="المجموعة">
                <Select value={cardForm.deckId} aria-label="مجموعة البطاقة"
                  onChange={(e) => setCardForm({ ...cardForm, deckId: e.target.value })}>
                  {decks.items.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </Field>
            ) : (
              <Field label="اسم مجموعة جديدة" hint="لا مجموعات بعد — ستُنشأ مع أول بطاقة.">
                <Input value={cardForm.newDeckName} aria-label="اسم مجموعة جديدة" placeholder="مثال: مفرداتي"
                  onChange={(e) => setCardForm({ ...cardForm, newDeckName: e.target.value })} />
              </Field>
            )}
            <Field label="الوجه (الكلمة/السؤال)">
              <Input value={cardForm.front} autoFocus aria-label="وجه البطاقة" dir="auto" placeholder="hello"
                onChange={(e) => setCardForm({ ...cardForm, front: e.target.value })} />
            </Field>
            <Field label="الظهر (المعنى/الجواب)">
              <Input value={cardForm.back} aria-label="ظهر البطاقة" dir="auto" placeholder="مرحبًا"
                onChange={(e) => setCardForm({ ...cardForm, back: e.target.value })} />
            </Field>
            <Field label="مثال (اختياري)">
              <Textarea value={cardForm.example} aria-label="مثال على البطاقة" dir="auto" rows={2}
                placeholder="Hello, how are you?" onChange={(e) => setCardForm({ ...cardForm, example: e.target.value })} />
            </Field>
            <Field label="وسوم (اختياري)" hint="مفصولة بمسافات أو فواصل.">
              <Input value={cardForm.tags} aria-label="وسوم البطاقة" placeholder="أساسيات تحية"
                onChange={(e) => setCardForm({ ...cardForm, tags: e.target.value })} />
            </Field>
            {cardError && <p className="text-sm font-bold text-red-600" role="alert">{cardError}</p>}
          </>
        )}
      </Sheet>

      {/* حذف مجموعة بتأكيد صريح */}
      <Sheet open={!!deleteDeck} onClose={() => setDeleteDeck(null)} title="حذف مجموعة؟"
        footer={deleteDeck && (
          <div className="flex gap-2">
            <Button variant="danger" className="flex-1" onClick={confirmDeleteDeck}>
              <Trash2 size={16} />حذف المجموعة وبطاقاتها
            </Button>
            <Button variant="outline" onClick={() => setDeleteDeck(null)}>إلغاء</Button>
          </div>
        )}>
        {deleteDeck && (
          <p className="text-sm leading-relaxed">
            سيُحذف «<b>{deleteDeck.name}</b>» وكل بطاقاتها
            ({deckStats(cards.items, today, deleteDeck.id).total} بطاقة) نهائيًا من هذا الجهاز.
            سجل المراجعات السابق يبقى في إحصاءات الاحتفاظ والسلسلة.
          </p>
        )}
      </Sheet>

      {/* استيراد CSV/TSV بمعاينة ودمج دون تكرار */}
      <Sheet open={!!importState} onClose={() => setImportState(null)} title="استيراد بطاقات CSV/TSV"
        footer={importState?.parsed && (
          <div className="flex gap-2">
            <Button className="flex-1" disabled={!importPlan?.toAdd.length} onClick={confirmImport}>
              استيراد {importPlan?.toAdd.length || 0} بطاقة جديدة
            </Button>
            <Button variant="outline" onClick={() => setImportState({ ...importState, parsed: null })}>رجوع</Button>
          </div>
        )}>
        {importState && !importState.parsed && (
          <>
            <p className="text-sm text-ink/70 leading-relaxed mb-3">
              الأعمدة: <b>الوجه، الظهر</b>، ثم مثال ووسوم اختياريان. يقبل عناوين
              (front/back/example/tags أو وجه/ظهر/مثال/وسوم) وحقولًا مقتبسة.
              الحد الأقصى {Math.round(MAX_IMPORT_BYTES / 1024)}KB و{MAX_IMPORT_ROWS} صفًا،
              وسترى معاينة قبل أي دمج — المكرر (نفس الوجه+الظهر في المجموعة) يُتخطى دائمًا.
            </p>
            <Button variant="soft" className="w-full mb-3" onClick={() => fileRef.current?.click()}>
              <Upload size={17} />اختيار ملف CSV/TSV
            </Button>
            <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" className="hidden"
              aria-label="ملف الاستيراد" onChange={(e) => { onImportFile(e.target.files?.[0]); e.target.value = '' }} />
            <Field label="أو الصق النص هنا">
              <Textarea value={pasteText} aria-label="نص الاستيراد" rows={5} dir="auto"
                placeholder={'hello,مرحبًا,Hello there!,أساسيات\ncat,قطة'}
                onChange={(e) => setPasteText(e.target.value)} />
            </Field>
            <Button className="w-full" disabled={!pasteText.trim()} onClick={previewPaste}>معاينة النص الملصوق</Button>
          </>
        )}
        {importState?.parsed && importPlan && (
          <>
            {decks.items.length > 0 ? (
              <Field label="المجموعة الهدف">
                <Select value={importState.deckId} aria-label="مجموعة الاستيراد"
                  onChange={(e) => setImportState({ ...importState, deckId: e.target.value })}>
                  <option value="">— مجموعة جديدة —</option>
                  {decks.items.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </Field>
            ) : null}
            {!importState.deckId && (
              <Field label="اسم المجموعة الجديدة">
                <Input value={importState.newDeckName} aria-label="اسم مجموعة الاستيراد الجديدة" placeholder="مثال: مستوردة"
                  onChange={(e) => setImportState({ ...importState, newDeckName: e.target.value })} />
              </Field>
            )}
            <div className="grid grid-cols-3 gap-2 mb-3 text-center">
              <Card className="p-2.5"><p className="font-extrabold text-emerald-700">{importPlan.toAdd.length}</p><p className="text-[11px] font-bold text-ink/55">جديدة ستُضاف</p></Card>
              <Card className="p-2.5"><p className="font-extrabold text-amber-700">{importPlan.duplicates}</p><p className="text-[11px] font-bold text-ink/55">مكررة ستُتخطى</p></Card>
              <Card className="p-2.5"><p className="font-extrabold text-red-600">{importState.parsed.invalid}</p><p className="text-[11px] font-bold text-ink/55">ناقصة ستُتخطى</p></Card>
            </div>
            <p className="text-xs text-ink/55 mb-2">
              من «{importState.fileName}» — {importState.parsed.total} صفًا. معاينة أول {Math.min(8, importPlan.toAdd.length)} بطاقة جديدة:
            </p>
            <div className="space-y-1.5">
              {importPlan.toAdd.slice(0, 8).map((r, i) => (
                <Card key={i} className="p-2.5 text-sm">
                  <b dir="auto">{r.front}</b><span className="text-ink/40"> ← </span><span dir="auto">{r.back}</span>
                  {r.example && <span className="block text-xs text-ink/55" dir="auto">{r.example}</span>}
                </Card>
              ))}
              {importPlan.toAdd.length === 0 && (
                <p className="text-sm font-bold text-amber-700">لا بطاقات جديدة — كل الصفوف مكررة أو ناقصة، لن يتغير شيء.</p>
              )}
            </div>
          </>
        )}
      </Sheet>

      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function FlashcardsWidget() {
  const decks = useCollection(NS, 'decks')
  const cards = useCollection(NS, 'cards')
  const log = useCollection(NS, 'reviewLog')
  const nav = useNavigate()
  const today = todayISO()
  if (!cards.items.length) return null
  const s = deckStats(cards.items, today)
  const streak = reviewStreak(log.items, today)
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/flashcards')}>
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <GraduationCap size={18} style={{ color: ACCENT }} />كلماتي
          {streak > 0 && (
            <span className="text-xs font-extrabold text-ember-600 inline-flex items-center gap-0.5">
              <Flame size={13} />{streak} {streak === 1 ? 'يوم' : 'أيام'}
            </span>
          )}
        </p>
        <p className="text-sm">
          {s.due > 0
            ? <>مستحق اليوم <b>{s.due} بطاقة</b> من {s.total} في {decks.items.length} مجموعة — ابدأ المراجعة</>
            : <>لا بطاقات مستحقة اليوم — {s.total} بطاقة في {decks.items.length} مجموعة، عد غدًا</>}
        </p>
      </Card>
    </button>
  )
}
