import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Target, Plus, Pencil, Check, Trophy, Pause, Play, Archive, RotateCcw, NotebookPen } from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Textarea, Chip, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { useCollection, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, todayISO } from '../../core/format.js'
import {
  NS, ACCENT, MEASURES, STATUSES, statusLabel, normalizeGoal, progressOf,
  stepsCount, linkedTasks, reviewsOf, reviewDue, daysToTarget, summary, sortGoals,
} from './logic.js'

const useGoals = () => useCollection(NS, 'items', [])
const useReviews = () => useCollection(NS, 'reviews', [])

function GoalSheet({ open, onClose, initial, tasks, habits, onSave }) {
  const blank = { title: '', why: '', targetDate: '', measure: 'steps', percent: 0, current: '', target: '', unit: '', habitIds: [], linkedTaskIds: [] }
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr('')
    if (initial) {
      const g = normalizeGoal(initial)
      setF({
        ...g, current: g.current || '', target: g.target || '',
        linkedTaskIds: linkedTasks(tasks, g.id).map((t) => t.id),
      })
    } else setF(blank)
  }, [open, initial?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const toggleIn = (key, id) => set({ [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id] })
  const openTasks = tasks.filter((t) => !t.archived && t.status !== 'done')
  const save = () => {
    if (!f.title.trim()) return setErr('اكتب عنوان الهدف.')
    if (f.measure === 'number' && !(+f.target > 0)) return setErr('اكتب الرقم المستهدف.')
    onSave(normalizeGoal({
      ...f, percent: +f.percent || 0, current: +f.current || 0, target: +f.target || 0,
      steps: initial?.steps || [], status: initial?.status || 'active',
      createdAt: initial?.createdAt || todayISO(), achievedAt: initial?.achievedAt || '',
    }), f.linkedTaskIds)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل هدف' : 'هدف جديد'}
      footer={<Button className="w-full" onClick={save} data-testid="goal-save">حفظ</Button>}>
      <Field label="الهدف"><Input value={f.title} placeholder="مثال: حفظ جزء عمّ" data-testid="goal-title" onChange={(e) => set({ title: e.target.value })} /></Field>
      <Field label="لماذا يهمك؟ (سببك الشخصي)"><Textarea value={f.why} placeholder="سبب يذكّرك عند التعثر" onChange={(e) => set({ why: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="التاريخ المستهدف (اختياري)"><Input type="date" dir="ltr" value={f.targetDate} onChange={(e) => set({ targetDate: e.target.value })} /></Field>
        <Field label="مقياس التقدم">
          <Select value={f.measure} data-testid="goal-measure" onChange={(e) => set({ measure: e.target.value })}>
            {MEASURES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </Select>
        </Field>
      </div>
      {f.measure === 'percent' && (
        <Field label={`النسبة الحالية: ${f.percent}٪`}>
          <input type="range" min="0" max="100" step="5" value={f.percent} className="w-full" data-testid="goal-percent"
            onChange={(e) => set({ percent: +e.target.value })} />
        </Field>
      )}
      {f.measure === 'number' && (
        <div className="grid grid-cols-3 gap-2">
          <Field label="الحالي"><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.current} placeholder="0" data-testid="goal-current" onChange={(e) => set({ current: e.target.value })} /></Field>
          <Field label="المستهدف"><Input type="number" inputMode="decimal" min="0" step="any" dir="ltr" value={f.target} placeholder="0" data-testid="goal-target" onChange={(e) => set({ target: e.target.value })} /></Field>
          <Field label="الوحدة"><Input value={f.unit} placeholder="كتاب، كغ…" onChange={(e) => set({ unit: e.target.value })} /></Field>
        </div>
      )}
      {f.measure === 'steps' && <p className="text-sm text-ink/60 mb-3">أضف خطوات الهدف من بطاقته بعد الحفظ، واربط مهامًا من «مهامي» أدناه — التقدم يُحسب منهما معًا.</p>}
      {openTasks.length > 0 && (
        <Field label="مهام مرتبطة من «مهامي»">
          <div className="space-y-1 max-h-36 overflow-auto">
            {openTasks.map((t) => (
              <label key={t.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={f.linkedTaskIds.includes(t.id)} onChange={() => toggleIn('linkedTaskIds', t.id)} />
                <span className="truncate">{t.title}</span>
              </label>
            ))}
          </div>
        </Field>
      )}
      {habits.length > 0 && (
        <Field label="عادات مرتبطة من «عاداتي»">
          <div className="flex flex-wrap gap-1.5">
            {habits.filter((h) => !h.archived).map((h) => (
              <Chip key={h.id} active={f.habitIds.includes(h.id)} onClick={() => toggleIn('habitIds', h.id)}>{h.name}</Chip>
            ))}
          </div>
        </Field>
      )}
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

function ReviewSheet({ open, onClose, goal, onSave }) {
  const [f, setF] = useState({ progressed: '', stuck: '', next: '' })
  useEffect(() => { if (open) setF({ progressed: '', stuck: '', next: '' }) }, [open])
  if (!goal) return null
  return (
    <Sheet open={open} onClose={onClose} title={`مراجعة شهرية — ${goal.title}`}
      footer={<Button className="w-full" onClick={() => { onSave(f); onClose() }} data-testid="review-save">حفظ المراجعة</Button>}>
      <Field label="ما الذي تقدم؟"><Textarea value={f.progressed} onChange={(e) => setF({ ...f, progressed: e.target.value })} /></Field>
      <Field label="ما الذي تعثر؟"><Textarea value={f.stuck} onChange={(e) => setF({ ...f, stuck: e.target.value })} /></Field>
      <Field label="الخطوة التالية"><Textarea value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
    </Sheet>
  )
}

export default function GoalsPage() {
  const goals = useGoals(); const reviews = useReviews()
  const tasks = useCollection('tasks', 'tasks', [])
  const habits = useCollection('habits', 'habits', [])
  const [sheet, setSheet] = useState(null)
  const [reviewFor, setReviewFor] = useState(null)
  const [filter, setFilter] = useState('active')
  const [stepDraft, setStepDraft] = useState({})
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])

  const today = todayISO()
  const sum = useMemo(() => summary(goals.items, tasks.items, reviews.items, today),
    [goals.items, tasks.items, reviews.items, today])
  const sorted = useMemo(() => sortGoals(goals.items)
    .filter((g) => filter === 'all' || g.status === filter), [goals.items, filter])
  const habitName = (id) => habits.items.find((h) => h.id === id)?.name

  const saveGoal = (v, linkedTaskIds) => {
    const saved = sheet?.id ? (goals.update(sheet.id, v), { ...v, id: sheet.id }) : goals.add(v)
    tasks.setItems((list) => list.map((t) => {
      if (linkedTaskIds.includes(t.id)) return { ...t, goalId: saved.id }
      if (t.goalId === saved.id) return { ...t, goalId: null }
      return t
    }))
    setToast(sheet?.id ? 'حُفظ الهدف' : 'أُضيف الهدف — خطوة خطوة تصل')
  }

  const achieve = (g) => {
    goals.update(g.id, { status: 'achieved', achievedAt: today })
    reviews.add({ goalId: g.id, date: today, progressed: 'حققت الهدف 🎉', stuck: '', next: '' })
    setToast(`مبارك تحقيق «${g.title}» 🎉 سُجّل في مراجعاته`)
  }

  return (
    <Page title="أهدافي" subtitle="أهداف أكبر من عادة وأطول من مهمة" icon={Target} accent={ACCENT} back="/"
      actions={<IconButton label="هدف جديد" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <div className="space-y-3 pb-6">
        <Card className="p-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-xs text-ink/55 font-bold">أهداف نشطة</p><p className="font-extrabold" data-testid="goal-count">{sum.activeCount}</p></div>
            <div><p className="text-xs text-ink/55 font-bold">متوسط التقدم</p><p className="font-extrabold" style={{ color: ACCENT }}>{sum.avgProgress}٪</p></div>
            <div><p className="text-xs text-ink/55 font-bold">محققة</p><p className="font-extrabold">{sum.achievedCount}</p></div>
          </div>
          {sum.reviewDueCount > 0 && <p className="text-sm font-bold text-amber-700 mt-2">مراجعة شهرية مستحقة لـ{sum.reviewDueCount} من أهدافك.</p>}
          {sum.nearest && <p className="text-sm mt-1">أقرب تاريخ مستهدف: <b>{sum.nearest.title}</b> · {fmtDate(sum.nearest.targetDate)}</p>}
        </Card>

        <div className="flex gap-1.5 flex-wrap" role="group" aria-label="تصفية">
          {STATUSES.map((s) => <Chip key={s.id} active={filter === s.id} onClick={() => setFilter(s.id)}>{s.label}</Chip>)}
          <Chip active={filter === 'all'} onClick={() => setFilter('all')}>الكل</Chip>
        </div>

        {sorted.length === 0 && (
          <Empty icon={Target} title="لا أهداف هنا" text="أضف هدفًا بسببك الشخصي وخطوات قابلة للقياس ومراجعة شهرية قصيرة."
            action={<Button onClick={() => setSheet({})}><Plus size={18} />هدف جديد</Button>} />
        )}

        {sorted.map((g) => {
          const pct = progressOf(g, tasks.items)
          const sc = stepsCount(g, tasks.items)
          const linked = linkedTasks(tasks.items, g.id)
          const goalReviews = reviewsOf(reviews.items, g.id)
          const due = reviewDue(g, reviews.items, today)
          const daysLeft = daysToTarget(g, today)
          return (
            <Card key={g.id} className={cx('p-4', g.status === 'archived' && 'opacity-70')} data-testid="goal-card">
              <div className="flex items-start gap-3">
                <span className="grid place-items-center size-11 rounded-2xl bg-sand-100 shrink-0" aria-hidden style={{ color: ACCENT }}>
                  {g.status === 'achieved' ? <Trophy size={22} /> : <Target size={22} />}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold truncate">{g.title}
                    <span className="text-xs text-ink/50 font-bold"> · {statusLabel(g.status)}</span>
                  </p>
                  {g.why && <p className="text-sm text-ink/60">{g.why}</p>}
                  <p className="text-sm text-ink/60">
                    {g.measure === 'steps' && <>الخطوات {sc.done} من {sc.total} · </>}
                    {g.measure === 'number' && <>{g.current} من {g.target} {g.unit} · </>}
                    التقدم <b data-testid="goal-pct">{pct}٪</b>
                    {g.targetDate && <> · المستهدف {fmtDate(g.targetDate)}{daysLeft != null && (daysLeft >= 0 ? ` (بقي ${daysLeft} يوم)` : ` (مضى ${-daysLeft} يوم)`)}</>}
                    {g.status === 'achieved' && g.achievedAt && <> · حُقق {fmtDate(g.achievedAt)} 🎉</>}
                  </p>
                  {g.habitIds.length > 0 && (
                    <p className="text-sm text-ink/55 mt-0.5">عادات مرتبطة: {g.habitIds.map(habitName).filter(Boolean).join('، ')}</p>
                  )}
                </div>
              </div>
              <div className="h-2.5 rounded-full bg-sand-100 mt-3 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`تقدم ${pct}٪`}>
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: ACCENT }} />
              </div>

              {g.measure === 'steps' && g.status === 'active' && (
                <div className="mt-3 space-y-1">
                  {g.steps.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={s.done} data-testid="goal-step"
                        onChange={() => goals.update(g.id, { steps: g.steps.map((x) => x.id === s.id ? { ...x, done: !x.done } : x) })} />
                      <span className={cx(s.done && 'line-through text-ink/45')}>{s.title}</span>
                    </label>
                  ))}
                  {linked.map((t) => (
                    <p key={t.id} className="text-sm text-ink/60 flex items-center gap-2">
                      <span aria-hidden>{t.status === 'done' ? '✅' : '⬜'}</span>
                      <span className={cx(t.status === 'done' && 'line-through')}>{t.title}</span>
                      <span className="text-xs text-ink/45">من مهامي</span>
                    </p>
                  ))}
                  <div className="flex gap-1.5 pt-1">
                    <Input value={stepDraft[g.id] || ''} placeholder="خطوة جديدة…" data-testid="goal-step-input"
                      onChange={(e) => setStepDraft({ ...stepDraft, [g.id]: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return
                        const title = (stepDraft[g.id] || '').trim()
                        if (!title) return
                        goals.update(g.id, { steps: [...g.steps, { id: uid(), title, done: false }] })
                        setStepDraft({ ...stepDraft, [g.id]: '' })
                      }} />
                    <Button size="sm" variant="soft" onClick={() => {
                      const title = (stepDraft[g.id] || '').trim()
                      if (!title) return
                      goals.update(g.id, { steps: [...g.steps, { id: uid(), title, done: false }] })
                      setStepDraft({ ...stepDraft, [g.id]: '' })
                    }}><Plus size={15} />خطوة</Button>
                  </div>
                </div>
              )}

              {goalReviews.length > 0 && (
                <div className="mt-3 border-t border-sand-200/70 pt-2 space-y-1">
                  {goalReviews.slice(0, 2).map((r) => (
                    <p key={r.id} className="text-sm text-ink/60">
                      <b>{fmtDate(r.date)}:</b> {r.progressed}{r.stuck && <> · تعثر: {r.stuck}</>}{r.next && <> · التالي: {r.next}</>}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 mt-3">
                {g.status === 'active' && (
                  <>
                    <Button size="sm" variant={due ? 'primary' : 'soft'} onClick={() => setReviewFor(g)} data-testid="goal-review">
                      <NotebookPen size={15} />{due ? 'مراجعة مستحقة' : 'مراجعة شهرية'}
                    </Button>
                    <Button size="sm" onClick={() => achieve(g)} data-testid="goal-achieve"><Trophy size={15} />حقّقته</Button>
                    <Button size="sm" variant="ghost" onClick={() => goals.update(g.id, { status: 'paused' })}><Pause size={15} />إيقاف</Button>
                  </>
                )}
                {g.status === 'paused' && (
                  <Button size="sm" onClick={() => goals.update(g.id, { status: 'active' })}><Play size={15} />استئناف</Button>
                )}
                {(g.status === 'achieved' || g.status === 'paused') && (
                  <Button size="sm" variant="ghost" onClick={() => goals.update(g.id, { status: 'archived' })}><Archive size={15} />أرشفة</Button>
                )}
                {g.status === 'archived' && (
                  <Button size="sm" variant="soft" onClick={() => goals.update(g.id, { status: 'active' })}><RotateCcw size={15} />استعادة</Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setSheet(g)} aria-label={`تعديل ${g.title}`}><Pencil size={15} />تعديل</Button>
                <DeleteButton label="" onConfirm={() => goals.remove(g.id)} />
              </div>
            </Card>
          )
        })}
        <p className="text-[11px] text-ink/50 px-1">أهدافك ومراجعاتها على جهازك؛ أرشفة الهدف لا تحذف مراجعاته، وحذفه نهائي لا يمسّ مهامك أو عاداتك المرتبطة.</p>
      </div>
      <GoalSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        tasks={tasks.items} habits={habits.items} onSave={saveGoal} />
      <ReviewSheet open={reviewFor !== null} onClose={() => setReviewFor(null)} goal={reviewFor}
        onSave={(f) => { reviews.add({ goalId: reviewFor.id, date: today, ...f }); setToast('حُفظت المراجعة الشهرية') }} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function GoalsWidget() {
  const goals = useGoals(); const reviews = useReviews()
  const tasks = useCollection('tasks', 'tasks', [])
  const nav = useNavigate()
  const sum = summary(goals.items, tasks.items, reviews.items, todayISO())
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/goals')} data-testid="goals-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Target size={18} style={{ color: ACCENT }} />أهدافي
          {sum.reviewDueCount > 0 && <span className="text-xs text-amber-700 font-bold">مراجعة مستحقة</span>}
        </p>
        <p className="text-sm">
          {sum.activeCount
            ? <>{sum.activeCount} هدفًا نشطًا · متوسط التقدم <b>{sum.avgProgress}٪</b>
              {sum.nearest && <> · الأقرب: {sum.nearest.title} {fmtDate(sum.nearest.targetDate)}</>}</>
            : 'أضف هدفًا بخطوات ومراجعة شهرية'}
        </p>
      </Card>
    </button>
  )
}
