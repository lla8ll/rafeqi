import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Repeat, Flame, Plus, Check, Minus, Pencil, Archive, ArchiveRestore, CalendarDays,
  ChevronUp, ChevronDown, ChevronRight, ChevronLeft, Bell, BellRing, Trophy,
  BookOpen, Dumbbell, Droplets, Moon, Sun, Heart, Brain, PenLine, Footprints,
  Coffee, Music, Leaf, Pill, Sparkles, Target,
} from 'lucide-react'
import { Page, Card, Button, Chip, Sheet, Field, Input, Empty, DeleteButton, Toast, cx } from '../../components/ui.jsx'
import { useCollection } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, todayISO } from '../../core/format.js'
import { formatCount } from '../../core/plural.js'
import { canNotify, permission, askPermission, notifyOnce } from '../../core/notify.js'
import {
  DAY_SHORT, goalOf, tapValue, stepOf, logsMap, valueOn, setLog, isTargetDay,
  isDoneValue, currentStreak, longestStreak, weekRate, monthRate, calendarMonth,
  monthKeyOf, shiftMonthKey, sortHabits, moveHabit, archiveHabit, remindersDue,
} from './logic.js'

export const NS = 'habits'
export const ACCENT = '#ea580c'

const HABIT_ICONS = {
  repeat: Repeat, flame: Flame, book: BookOpen, dumbbell: Dumbbell, droplets: Droplets,
  moon: Moon, sun: Sun, heart: Heart, brain: Brain, pen: PenLine, footprints: Footprints,
  coffee: Coffee, music: Music, leaf: Leaf, pill: Pill, sparkles: Sparkles, target: Target,
}
const ICON_LABELS = {
  repeat: 'تكرار', flame: 'لهب', book: 'كتاب', dumbbell: 'رياضة', droplets: 'ماء', moon: 'ليل',
  sun: 'صباح', heart: 'قلب', brain: 'عقل', pen: 'كتابة', footprints: 'مشي', coffee: 'قهوة',
  music: 'موسيقى', leaf: 'طبيعة', pill: 'دواء', sparkles: 'بريق', target: 'هدف',
}
const COLOR_CHOICES = ['#ea580c', '#7a1f2b', '#047857', '#0369a1', '#7c3aed', '#db2777', '#b45309', '#0891b2', '#65a30d', '#4f46e5']
const GOAL_TYPES = [['once', 'مرة واحدة'], ['count', 'عدد'], ['minutes', 'دقائق']]

function useHabits() {
  const habits = useCollection(NS, 'habits')
  const logs = useCollection(NS, 'logs')
  const map = useMemo(() => logsMap(logs.items), [logs.items])
  const active = useMemo(() => sortHabits(habits.items.filter((h) => !h.archived)), [habits.items])
  const archived = useMemo(() => sortHabits(habits.items.filter((h) => h.archived)), [habits.items])
  const tapToday = (habit) => {
    const today = todayISO()
    logs.setItems((l) => setLog(l, habit.id, today, tapValue(habit, valueOn(logsMap(l), habit.id, today))))
  }
  const setToday = (habit, value) => logs.setItems((l) => setLog(l, habit.id, todayISO(), Math.max(0, value)))
  return { habits, logs, map, active, archived, tapToday, setToday }
}

/** تذكيرات اليوم: تعمل والتطبيق مفتوح فقط (لا خادم Push) — مرة واحدة يوميًا لكل عادة */
function useReminders(active, map) {
  useEffect(() => {
    const check = () => {
      const now = new Date()
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      for (const h of remindersDue(active, map, todayISO(), hhmm)) {
        notifyOnce(NS, `habit-${h.id}`, `عاداتي: ${h.name}`, 'حان وقت عادتك اليوم — أشّرها بضغطة من رفيقي')
      }
    }
    check()
    const t = setInterval(check, 60000)
    return () => clearInterval(t)
  }, [active, map])
}

function HabitBadge({ habit, size = 40 }) {
  const Icon = HABIT_ICONS[habit.icon] || Repeat
  const color = habit.color || ACCENT
  return (
    <span className="grid place-items-center rounded-xl shrink-0" style={{ width: size, height: size, background: `${color}22`, color }}>
      <Icon size={size * 0.52} />
    </span>
  )
}

const daysLabel = (habit) => {
  const days = habit.days?.length ? habit.days : [0, 1, 2, 3, 4, 5, 6]
  if (days.length === 7) return 'كل يوم'
  return [...days].sort((a, b) => a - b).map((d) => DAY_SHORT[d]).join('، ')
}
const goalLabel = (habit) => (habit.goalType === 'count' ? `الهدف ${formatCount(goalOf(habit), 'time')}`
  : habit.goalType === 'minutes' ? `الهدف ${formatCount(goalOf(habit), 'minute')}` : '')

function HabitSheet({ open, onClose, initial, onSave, onDelete }) {
  const blank = { name: '', icon: 'repeat', color: ACCENT, days: [0, 1, 2, 3, 4, 5, 6], goalType: 'once', goalValue: 8, reminder: '' }
  const [form, setForm] = useState(blank)
  useEffect(() => { if (open) setForm(initial ? { ...blank, ...initial } : blank) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setForm((x) => ({ ...x, ...p }))
  const toggleDay = (d) => set({ days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d].sort((a, b) => a - b) })
  const valid = form.name.trim() && form.days.length > 0 && (form.goalType === 'once' || +form.goalValue > 0)
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل العادة' : 'عادة جديدة'}
      footer={
        <div className="flex gap-2">
          {initial && onDelete && <DeleteButton label="حذف نهائي" onConfirm={() => { onDelete(initial.id); onClose() }} />}
          <Button className="flex-1" style={{ background: ACCENT }} disabled={!valid}
            onClick={() => {
              onSave({
                name: form.name.trim(), icon: form.icon, color: form.color, days: form.days,
                goalType: form.goalType, goalValue: form.goalType === 'once' ? 1 : Math.max(1, Math.round(+form.goalValue) || 1),
                reminder: form.reminder || '',
              })
              onClose()
            }}>
            حفظ
          </Button>
        </div>
      }>
      <Field label="اسم العادة">
        <Input autoFocus={!initial} value={form.name} placeholder="مثال: قراءة قبل النوم" data-testid="habit-name"
          onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <Field label="الأيقونة">
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(HABIT_ICONS).map(([id, Icon]) => (
            <button key={id} type="button" aria-label={ICON_LABELS[id]} aria-pressed={form.icon === id} onClick={() => set({ icon: id })}
              className={cx('size-10 grid place-items-center rounded-xl border transition active:scale-95', form.icon !== id && 'bg-white border-sand-200 text-ink/60')}
              style={form.icon === id ? { background: `${form.color}22`, borderColor: form.color, color: form.color } : undefined}>
              <Icon size={18} />
            </button>
          ))}
        </div>
      </Field>
      <Field label="اللون">
        <div className="flex flex-wrap gap-1.5">
          {COLOR_CHOICES.map((c) => (
            <button key={c} type="button" aria-label={`لون ${c}`} aria-pressed={form.color === c} onClick={() => set({ color: c })}
              className={cx('size-8 rounded-full transition active:scale-95 grid place-items-center text-white', form.color === c && 'ring-2 ring-offset-2 ring-ink/30')}
              style={{ background: c }}>
              {form.color === c && <Check size={15} />}
            </button>
          ))}
        </div>
      </Field>
      <Field label="أيام الأسبوع المستهدفة" hint={form.days.length === 0 ? 'اختر يومًا واحدًا على الأقل' : undefined}>
        <div className="flex flex-wrap gap-1.5">
          <Chip type="button" active={form.days.length === 7} onClick={() => set({ days: [0, 1, 2, 3, 4, 5, 6] })}>كل يوم</Chip>
          <Chip type="button" active={form.days.join() === '0,1,2,3,4'} onClick={() => set({ days: [0, 1, 2, 3, 4] })}>الأحد–الخميس</Chip>
          {DAY_SHORT.map((label, d) => (
            <Chip key={d} type="button" active={form.days.includes(d)} aria-pressed={form.days.includes(d)} onClick={() => toggleDay(d)}>{label}</Chip>
          ))}
        </div>
      </Field>
      <Field label="الهدف اليومي">
        <div className="flex gap-1 p-1 bg-sand-100 rounded-2xl" role="tablist" aria-label="نوع الهدف">
          {GOAL_TYPES.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={form.goalType === id} onClick={() => set({ goalType: id })}
              className={cx('flex-1 h-9 rounded-xl text-sm font-extrabold transition', form.goalType === id ? 'bg-white shadow-sm' : 'text-ink/60')}
              style={form.goalType === id ? { color: ACCENT } : undefined}>{label}</button>
          ))}
        </div>
        {form.goalType !== 'once' && (
          <Input type="number" inputMode="numeric" min="1" className="mt-2 text-center font-extrabold" value={form.goalValue}
            aria-label={form.goalType === 'minutes' ? 'هدف الدقائق' : 'هدف العدد'}
            onChange={(e) => set({ goalValue: e.target.value })} />
        )}
      </Field>
      <Field label="تذكير يومي (اختياري)"
        hint="إشعار متصفح يصلك والتطبيق مفتوح على هذا الجهاز، في أيام العادة المستهدفة إن لم تُنجز بعد — لا يعمل والتطبيق مغلق.">
        <div className="flex items-center gap-2">
          <Input type="time" value={form.reminder} className="flex-1" aria-label="وقت التذكير" onChange={(e) => set({ reminder: e.target.value })} />
          {form.reminder && <Button type="button" variant="ghost" size="sm" onClick={() => set({ reminder: '' })}>بدون تذكير</Button>}
        </div>
        {form.reminder && canNotify() && permission() !== 'granted' && (
          <Button type="button" variant="soft" size="sm" className="mt-2" onClick={askPermission}><BellRing size={15} />اسمح بالإشعارات</Button>
        )}
        {form.reminder && !canNotify() && <p className="text-xs text-ink/50 mt-1">هذا المتصفح لا يدعم الإشعارات، فلن يصلك التذكير هنا.</p>}
      </Field>
      {initial && <p className="text-xs text-ink/50">«حذف نهائي» يزيل العادة وسجلها كاملًا؛ إن أردت إيقافها مع حفظ تاريخها فاستخدم الأرشفة من بطاقتها.</p>}
    </Sheet>
  )
}

const STATUS_STYLE = {
  done: 'text-white font-extrabold',
  partial: 'bg-ember-100 text-ember-600 font-extrabold',
  missed: 'bg-red-50 text-red-600',
  today: 'border-2 border-dashed font-extrabold',
  future: 'text-ink/35',
  off: 'text-ink/30',
  before: 'text-ink/20',
}

function HabitCalendar({ habit, map, today }) {
  const [mk, setMk] = useState(() => monthKeyOf(today))
  const cells = calendarMonth(habit, map, mk, today)
  const color = habit.color || ACCENT
  return (
    <div className="mt-3 pt-3 border-t border-sand-200/70" data-testid="habit-calendar">
      <div className="flex items-center justify-between mb-2">
        <Button variant="ghost" size="sm" aria-label="الشهر الماضي" onClick={() => setMk(shiftMonthKey(mk, -1))}><ChevronRight size={17} /></Button>
        <p className="text-sm font-extrabold">{fmtDate(`${mk}-15`, { month: 'long', year: 'numeric' })}</p>
        <Button variant="ghost" size="sm" aria-label="الشهر التالي" disabled={mk >= monthKeyOf(today)} onClick={() => setMk(shiftMonthKey(mk, 1))}><ChevronLeft size={17} /></Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" dir="rtl">
        {DAY_SHORT.map((d) => <span key={d} className="text-[10px] font-bold text-ink/45 pb-0.5">{d}</span>)}
        {cells.map((c, i) => (c === null
          ? <span key={`x${i}`} />
          : (
            <span key={c.date} title={c.date} data-status={c.status}
              className={cx('aspect-square grid place-items-center rounded-lg text-xs', STATUS_STYLE[c.status])}
              style={c.status === 'done' ? { background: color } : c.status === 'today' ? { borderColor: color, color } : undefined}>
              {c.day}
            </span>
          )))}
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink/55 mt-2">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded" style={{ background: color }} />منجز</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded bg-ember-100" />جزئي</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded bg-red-50 border border-red-100" />فائت</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded bg-sand-100" />غير مستهدف</span>
      </p>
    </div>
  )
}

function TodayControl({ habit, value, onTap, onSet }) {
  const done = isDoneValue(habit, value)
  const goal = goalOf(habit)
  const color = habit.color || ACCENT
  if (habit.goalType === 'once' || !habit.goalType) {
    return (
      <button type="button" onClick={onTap} aria-pressed={done} aria-label={`تأشير ${habit.name} اليوم`}
        className={cx('shrink-0 size-11 rounded-full grid place-items-center border-2 transition active:scale-90', done ? 'text-white' : 'bg-white text-ink/25')}
        style={done ? { background: color, borderColor: color } : { borderColor: 'var(--color-sand-200)' }}>
        <Check size={20} strokeWidth={3} />
      </button>
    )
  }
  return (
    <div className="shrink-0 flex items-center gap-1">
      <button type="button" aria-label={`إنقاص ${habit.name}`} disabled={value <= 0} onClick={() => onSet(value - stepOf(habit))}
        className="size-8 grid place-items-center rounded-full bg-sand-100 text-ink/70 active:scale-90 disabled:opacity-40"><Minus size={15} /></button>
      <button type="button" onClick={onTap} aria-pressed={done} aria-label={`تأشير ${habit.name} اليوم`}
        className={cx('min-w-14 h-11 px-2 rounded-full grid place-items-center border-2 font-extrabold text-sm transition active:scale-95', done ? 'text-white' : 'bg-white')}
        style={done ? { background: color, borderColor: color } : { borderColor: color, color }}>
        {done ? <Check size={18} strokeWidth={3} /> : `${value}/${goal}`}
      </button>
      <button type="button" aria-label={`زيادة ${habit.name}`} disabled={done} onClick={() => onSet(Math.min(goal, value + stepOf(habit)))}
        className="size-8 grid place-items-center rounded-full bg-sand-100 text-ink/70 active:scale-90 disabled:opacity-40"><Plus size={15} /></button>
    </div>
  )
}

function HabitCard({ habit, map, today, first, last, onTap, onSet, onEdit, onArchive, onMove }) {
  const [showCal, setShowCal] = useState(false)
  const value = valueOn(map, habit.id, today)
  const done = isDoneValue(habit, value)
  const targeted = isTargetDay(habit, today)
  const streak = currentStreak(habit, map, today)
  const longest = longestStreak(habit, map, today)
  const week = weekRate(habit, map, today)
  const month = monthRate(habit, map, today)
  const pct = (r) => (r.pct == null ? '—' : `${r.pct}٪`)
  return (
    <Card className={cx('p-3', !targeted && !done && 'opacity-75')} data-testid="habit-card">
      <div className="flex items-center gap-3">
        <HabitBadge habit={habit} />
        <div className="flex-1 min-w-0">
          <p className={cx('font-extrabold truncate', done && 'text-ink/60')}>{habit.name}</p>
          <p className="text-xs text-ink/55 truncate">
            {daysLabel(habit)}{goalLabel(habit) && ` · ${goalLabel(habit)}`}
            {habit.reminder && <> · <Bell size={11} className="inline -mt-0.5" /> {habit.reminder}</>}
            {!targeted && ' · غير مستهدفة اليوم'}
          </p>
        </div>
        <TodayControl habit={habit} value={value} onTap={onTap} onSet={onSet} />
      </div>
      <div className="flex items-center gap-3 mt-2.5 text-xs font-bold text-ink/65 flex-wrap">
        <span className="flex items-center gap-1" data-testid="habit-streak">
          <Flame size={14} style={{ color: streak > 0 ? ACCENT : undefined }} className={streak > 0 ? '' : 'text-ink/30'} />
          السلسلة {formatCount(streak, 'day')}
        </span>
        <span className="flex items-center gap-1"><Trophy size={13} className="text-ink/40" />الأطول {formatCount(longest, 'day')}</span>
        <span>الأسبوع {pct(week)}</span>
        <span>الشهر {pct(month)}</span>
        <span className="flex-1" />
        <span className="flex items-center">
          <button type="button" aria-label={`تقديم ${habit.name}`} disabled={first} onClick={() => onMove(-1)} className="size-7 grid place-items-center rounded-full hover:bg-sand-100 active:scale-90 disabled:opacity-30"><ChevronUp size={15} /></button>
          <button type="button" aria-label={`تأخير ${habit.name}`} disabled={last} onClick={() => onMove(1)} className="size-7 grid place-items-center rounded-full hover:bg-sand-100 active:scale-90 disabled:opacity-30"><ChevronDown size={15} /></button>
          <button type="button" aria-label={`تقويم ${habit.name}`} aria-expanded={showCal} onClick={() => setShowCal((v) => !v)} className="size-7 grid place-items-center rounded-full hover:bg-sand-100 active:scale-90"><CalendarDays size={15} /></button>
          <button type="button" aria-label={`تعديل ${habit.name}`} onClick={onEdit} className="size-7 grid place-items-center rounded-full hover:bg-sand-100 active:scale-90"><Pencil size={14} /></button>
          <button type="button" aria-label={`أرشفة ${habit.name}`} onClick={onArchive} className="size-7 grid place-items-center rounded-full hover:bg-sand-100 active:scale-90"><Archive size={14} /></button>
        </span>
      </div>
      {showCal && <HabitCalendar habit={habit} map={map} today={today} />}
    </Card>
  )
}

export default function HabitsPage({ module }) {
  const h = useHabits()
  const [sheetOpen, setSheetOpen] = useNewParam()
  const [editing, setEditing] = useState(null)
  const [showArchived, setShowArchived] = useState(false)
  const [toast, setToast] = useState('')
  const today = todayISO()
  useReminders(h.active, h.map)

  const todayTargeted = h.active.filter((x) => isTargetDay(x, today))
  const todayDone = todayTargeted.filter((x) => isDoneValue(x, valueOn(h.map, x.id, today))).length

  const save = (v) => {
    if (editing) { h.habits.update(editing.id, v); setToast('حُفظت العادة') }
    else {
      const sort = h.habits.items.reduce((m, x) => Math.max(m, x.sort ?? 0), -1) + 1
      h.habits.add({ ...v, archived: false, sort, startDate: today })
      setToast('أُضيفت العادة — أشّرها اليوم بضغطة')
    }
    setEditing(null)
  }
  const move = (id, dir) => {
    const reordered = moveHabit(h.active, id, dir)
    const byId = new Map(reordered.map((x) => [x.id, x.sort]))
    h.habits.setItems((l) => l.map((x) => (byId.has(x.id) ? { ...x, sort: byId.get(x.id) } : x)))
  }

  return (
    <Page title={module.title} subtitle="عاداتك اليومية وسلاسلها — على جهازك" icon={Repeat} accent={ACCENT}
      actions={
        <>
          {canNotify() && permission() !== 'granted' && h.active.some((x) => x.reminder) && (
            <Button size="sm" variant="soft" onClick={askPermission} aria-label="تفعيل التنبيهات"><BellRing size={15} /></Button>
          )}
          <Button size="sm" style={{ background: ACCENT }} onClick={() => { setEditing(null); setSheetOpen(true) }}><Plus size={16} />عادة</Button>
        </>
      }>
      {!h.habits.items.length ? (
        <Empty icon={Repeat} title="ابدأ أول عادة"
          text="عادة صغيرة تتكرر كل يوم تصنع سلسلة. أنشئ عادتك، أشّرها بضغطة، وتابع سلسلتك وتقويمك الشهري. بياناتك تبقى على جهازك وتدخل النسخة الاحتياطية والمزامنة تلقائيًا."
          action={<Button style={{ background: ACCENT }} onClick={() => { setEditing(null); setSheetOpen(true) }}><Plus size={16} />أول عادة</Button>} />
      ) : (
        <div className="space-y-3">
          {todayTargeted.length > 0 && (
            <Card className="p-3">
              <p className="font-extrabold flex items-center gap-1.5">
                <Flame size={17} style={{ color: ACCENT }} />
                اليوم: أنجزت {todayDone} من {todayTargeted.length}
                {todayDone === todayTargeted.length && <span className="text-sm" style={{ color: ACCENT }}>— اكتمل يومك</span>}
              </p>
              <div className="h-2 rounded-full bg-sand-100 mt-2 overflow-hidden" role="progressbar" aria-valuenow={todayDone} aria-valuemax={todayTargeted.length} aria-label="إنجاز عادات اليوم">
                <div className="h-full rounded-full transition-all" style={{ width: `${(todayDone / todayTargeted.length) * 100}%`, background: ACCENT }} />
              </div>
            </Card>
          )}
          {h.active.map((habit, i) => (
            <HabitCard key={habit.id} habit={habit} map={h.map} today={today}
              first={i === 0} last={i === h.active.length - 1}
              onTap={() => h.tapToday(habit)} onSet={(v) => h.setToday(habit, v)}
              onEdit={() => { setEditing(habit); setSheetOpen(true) }}
              onArchive={() => { h.habits.update(habit.id, archiveHabit(habit)); setToast('أُرشفت العادة وتاريخها محفوظ') }}
              onMove={(dir) => move(habit.id, dir)} />
          ))}
          {!h.active.length && (
            <Empty icon={Archive} title="كل عاداتك مؤرشفة" text="تاريخها محفوظ بالأسفل، أعد أيًّا منها متى شئت أو أنشئ عادة جديدة." />
          )}
          {h.archived.length > 0 && (
            <div>
              <button type="button" aria-expanded={showArchived} onClick={() => setShowArchived((v) => !v)}
                className="w-full flex items-center gap-1.5 text-sm font-extrabold text-ink/60 py-1">
                <Archive size={15} />المؤرشفة ({h.archived.length})
                {showArchived ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              {showArchived && (
                <div className="space-y-2 mt-1">
                  {h.archived.map((habit) => (
                    <Card key={habit.id} className="p-3 flex items-center gap-3 opacity-80">
                      <HabitBadge habit={habit} size={36} />
                      <div className="flex-1 min-w-0">
                        <p className="font-extrabold truncate">{habit.name}</p>
                        <p className="text-xs text-ink/55">
                          أطول سلسلة {formatCount(longestStreak(habit, h.map, today), 'day')} · سجلها محفوظ
                        </p>
                      </div>
                      <Button size="sm" variant="soft" onClick={() => {
                        const sort = h.habits.items.reduce((m, x) => Math.max(m, x.sort ?? 0), -1) + 1
                        h.habits.update(habit.id, { ...archiveHabit(habit, false), sort })
                        setToast('عادت العادة بسجلها كاملًا')
                      }}>
                        <ArchiveRestore size={15} />إعادة
                      </Button>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      <HabitSheet open={sheetOpen} onClose={() => { setSheetOpen(false); setEditing(null) }} initial={editing}
        onSave={save}
        onDelete={(id) => {
          h.habits.remove(id)
          h.logs.setItems((l) => l.filter((x) => x.habitId !== id))
          setToast('حُذفت العادة وسجلها')
        }} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function HabitsWidget() {
  const h = useHabits()
  const nav = useNavigate()
  const today = todayISO()
  useReminders(h.active, h.map)
  if (!h.active.length) return null
  const targeted = h.active.filter((x) => isTargetDay(x, today))
  if (!targeted.length) return null
  const pending = targeted.filter((x) => !isDoneValue(x, valueOn(h.map, x.id, today)))
  const doneCount = targeted.length - pending.length
  return (
    <Card className="p-3">
      <button type="button" className="w-full text-start" onClick={() => nav('/habits')}>
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Repeat size={18} style={{ color: ACCENT }} />عاداتي
          <span className="text-xs font-bold text-ink/50">{doneCount}/{targeted.length} اليوم</span>
        </p>
      </button>
      {pending.length === 0 ? (
        <p className="text-sm font-bold flex items-center gap-1.5" style={{ color: ACCENT }}>
          <Check size={16} strokeWidth={3} />أنجزت كل عادات اليوم
        </p>
      ) : (
        <ul className="space-y-1.5">
          {pending.slice(0, 5).map((habit) => (
            <li key={habit.id} className="flex items-center gap-2.5">
              <HabitBadge habit={habit} size={30} />
              <span className="flex-1 min-w-0 truncate text-sm font-bold">{habit.name}</span>
              {currentStreak(habit, h.map, today) > 0 && (
                <span className="text-xs font-bold text-ink/55 flex items-center gap-0.5">
                  <Flame size={13} style={{ color: ACCENT }} />{currentStreak(habit, h.map, today)}
                </span>
              )}
              <TodayControl habit={habit} value={valueOn(h.map, habit.id, today)}
                onTap={() => h.tapToday(habit)} onSet={(v) => h.setToday(habit, v)} />
            </li>
          ))}
          {pending.length > 5 && (
            <li><button type="button" className="text-xs font-bold text-ink/55" onClick={() => nav('/habits')}>و{pending.length - 5} عادات أخرى…</button></li>
          )}
        </ul>
      )}
    </Card>
  )
}
