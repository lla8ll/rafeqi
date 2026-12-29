import { progressOf } from '../../modules/goals/logic.js'
import React, { useState, useEffect, useRef } from 'react'
import { Gate, Status, useList, persist } from '../bridge.jsx'
import Classic from '../../modules/goals/ui.jsx'
import css from './style.css?inline'
export default function Center() {
  return (
    <Gate css={css} Classic={Classic}>
      <App />
    </Gate>
  )
}
import {
  MountainSnow,
  House,
  CalendarDays,
  CalendarCheck,
  ChartNoAxesCombined,
  LayoutGrid,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Target,
  Medal,
  Trophy,
  Flame,
  Footprints,
  BookOpen,
  Wallet,
  Briefcase,
  Moon,
  Users,
  Palette,
  Sprout,
  Check,
  ChevronDown,
  Flag,
  Compass,
  NotebookPen,
  LibraryBig,
  CircleDollarSign,
  Lightbulb,
  ArrowUpLeft,
  RefreshCcw,
  Archive,
  Trash2,
  Pencil,
  Clock3,
  CalendarRange,
  Star,
  ChartPie,
  Sparkles,
  ListChecks,
  Timer,
  CheckCheck,
  LockKeyhole,
  Ellipsis,
} from 'lucide-react'
import Mountain from './Mountain.jsx'
import {
  axes,
  colors,
  templates,
  uid,
  day,
  date,
  plus,
  dist,
  fmt,
  num,
  sum,
  total,
  percent,
  achieved,
  status,
  avg,
  task,
  draft,
  plan,
  inPeriod,
  currentStreak,
} from './model.js'

const icons = [Footprints, BookOpen, Wallet, Briefcase, Moon, Users, Palette, Sprout]
const pages = {
  home: ['اليوم', House],
  goals: ['أهدافي', Target],
  planner: ['خطتي', CalendarDays],
  stats: ['التحليلات', ChartNoAxesCombined],
  more: ['المزيد', LayoutGrid],
  coach: ['المدرب', Compass],
  wheel: ['عجلة الحياة', ChartPie],
  finance: ['الأهداف المالية', Wallet],
  challenge: ['التحديات', Flame],
  wins: ['الإنجازات', Trophy],
  library: ['قوالب الأهداف', LibraryBig],
  reviews: ['المراجعات', NotebookPen],
  detail: ['تفاصيل الهدف', Flag],
}
const nav = ['home', 'planner', 'add', 'stats', 'more']
const phases = ['الانطلاق', 'التنفيذ', 'المراجعة']

const stamp = (s) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' })
const textLeft = (g, t) =>
  achieved(g)
    ? 'اكتمل'
    : dist(t, g.end) < 0
      ? 'تجاوز الموعد'
      : g.end === t
        ? 'الموعد اليوم'
        : num(dist(t, g.end)) + ' يوم متبقٍ'
const joinCls = (a, b) => a + (b ? ' active' : '')
function badge(i, Sym = icons[i]) {
  return (
    <span className="badge" style={{ color: colors[i], background: colors[i] + '17' }}>
      <Sym />
    </span>
  )
}
function Bar({ n, i = 1 }) {
  return (
    <div className="bar" role="progressbar" aria-valuenow={n} aria-valuemin="0" aria-valuemax="100">
      <i style={{ width: n + '%', background: colors[i] }} />
    </div>
  )
}
function Ring({ n, size = 58, c = colors[1] }) {
  return (
    <span className="ring" style={{ width: size, height: size, color: c }}>
      <svg viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" opacity=".13" strokeWidth="3.5" />
        <circle
          cx="20"
          cy="20"
          r="17"
          pathLength="100"
          strokeDasharray={n + ' 100'}
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
          transform="rotate(-90 20 20)"
        />
      </svg>
      <strong>{n}٪</strong>
    </span>
  )
}
function Tabs({ names, current, set }) {
  return (
    <div className="tabs">
      {names.map((s) => (
        <button
          key={s}
          className={joinCls('', s === current)}
          aria-pressed={s === current}
          onClick={() => set(s)}
        >
          {s}
        </button>
      ))}
    </div>
  )
}
function Wheel({ scores }) {
  const pt = (i, r) => [150 + Math.sin((Math.PI * i) / 4) * r, 150 - Math.cos((Math.PI * i) / 4) * r]
  const poly = (arr) => arr.map((n, i) => pt(i, n * 10).join(',')).join(' ')
  return (
    <svg className="wheel" viewBox="0 0 300 300" role="img" aria-label="توازن مجالات الحياة">
      {[2, 4, 6, 8, 10].map((n) => (
        <polygon key={n} points={poly(Array(8).fill(n))} stroke="#d8d9f1" fill="none" />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 100),
          [tx, ty] = pt(i, 125)
        return (
          <g key={a}>
            <path d={'M150 150L' + x + ' ' + y} stroke="#e5e4f5" />
            <text x={tx} y={ty + 4} textAnchor="middle" fontSize="12" fill={colors[i]} fontWeight="bold">
              {a}
            </text>
          </g>
        )
      })}
      <polygon points={poly(scores)} stroke="#5750be" strokeWidth="2" fill="#a79bff" fillOpacity=".35" />
      {scores.map((n, i) => (
        <circle key={i} cx={pt(i, n * 10)[0]} cy={pt(i, n * 10)[1]} r="4" fill={colors[i]} />
      ))}
    </svg>
  )
}
function GoalEditor({ data, save, t }) {
  const [g, put] = useState(data),
    [err, error] = useState('')
  function field(k, title, type = 'text', extra = {}) {
    return (
      <label>
        {title}
        <input
          type={type}
          required
          value={g[k]}
          onChange={(e) => put({ ...g, [k]: e.target.value })}
          {...extra}
        />
      </label>
    )
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!g.title.trim() || !g.unit.trim() || !g.why.trim())
          return error('أكمل العنوان والوحدة وسبب اختيارك.')
        if (g.end < g.start || (!g.id && g.end < t)) return error('اختر موعدًا مناسبًا بعد البداية.')
        if (!g.id && g.tasks.some((a) => !a.title.trim()))
          return error('اكتب أسماء الخطوات أو احذف الخطوة الفارغة.')
        save({
          ...g,
          title: g.title.trim(),
          target: Number(g.target),
          id: g.id || uid(),
          tasks: g.tasks.map((a) => ({ ...a, date: g.id ? a.date : a.date > g.end ? g.end : a.date })),
        })
      }}
    >
      <h2>{g.id ? 'تعديل الهدف' : 'هدف جديد'}</h2>
      <p>حدّد نتيجة تقدر تقيسها وموعدًا يناسبك.</p>
      {field('title', 'وش تبي تحقّق؟', 'text', { placeholder: 'مثلاً قراءة 12 كتابًا', maxLength: 90 })}
      <label>
        المجال
        <select value={g.axis} onChange={(e) => put({ ...g, axis: +e.target.value })}>
          {axes.map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <div className="pair">
        {field('target', 'الكمية المستهدفة', 'number', {
          min: 0.01,
          max: 1e10,
          step: 0.01,
          inputMode: 'decimal',
        })}
        {field('unit', 'الوحدة', 'text', { maxLength: 20 })}
      </div>
      {field('end', 'تاريخ الوصول', 'date')}
      {field('why', 'ليش يهمّك هذا الهدف؟', 'text', { maxLength: 200 })}
      {field('pace', 'وتيرة تناسبك (اختياري)', 'text', {
        required: false,
        placeholder: 'مثلاً نصف ساعة بعد العشاء',
        maxLength: 100,
      })}
      {!g.id && (
        <>
          <h3>خطة التنفيذ</h3>
          {g.tasks.map((a, i) => (
            <div className="row" key={a.id}>
              <label>
                {a.phase}
                <input
                  value={a.title}
                  maxLength={120}
                  onChange={(e) =>
                    put({
                      ...g,
                      tasks: g.tasks.map((x) => (x.id === a.id ? { ...x, title: e.target.value } : x)),
                    })
                  }
                />
              </label>
              <button
                type="button"
                aria-label="حذف الخطوة"
                onClick={() => put({ ...g, tasks: g.tasks.filter((x) => x.id !== a.id) })}
              >
                <X />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="soft"
            onClick={() =>
              put({ ...g, tasks: [...g.tasks, task('', t, phases[Math.min(2, g.tasks.length)])] })
            }
          >
            + خطوة جديدة
          </button>
        </>
      )}
      {err && <p role="alert">{err}</p>}
      <footer>
        <button className="primary">حفظ الهدف</button>
      </footer>
    </form>
  )
}
function App() {
  const surface = useRef()
  const [t, today] = useState(day),
    [page, P] = useState('home'),
    [sheet, show] = useState(null),
    [sel, S] = useState(''),
    [tab, F] = useState('الكل'),
    [period, R] = useState('أسبوع'),
    [at, D] = useState(day),
    [msg, say] = useState(''),
    [back, B] = useState('home')
  const items = useList('goals', 'items'),
    history = useList('goals', 'reviews'),
    challenges = useList('goals', 'challenges'),
    wheel = useList('goals', 'wheel')
  const linked = useList('tasks', 'tasks')
  const previous = items.rows.filter(
    (x) =>
      !x.center ||
      x.measure !== 'number' ||
      (x.status === 'achieved' && Number(x.current) < Number(x.target)) ||
      x.status === 'paused' ||
      !x.targetDate ||
      !x.target,
  )
  const goals = items.rows
    .filter((x) => !previous.includes(x))
    .map((x) => {
      const g = { ...x, end: x.targetDate, archived: x.status === 'archived' }
      if (total(g) !== Number(x.current)) g.log = x.current ? [{ id: 'balance', date: t, n: +x.current }] : []
      return g
    })
  const reviews = history.rows.map((x) => ({
    ...x,
    did: x.progressed,
    block: x.stuck,
    goal: items.rows.find((y) => y.id === x.goalId)?.title || x.goal || 'الخطة كاملة',
    period: x.period || 'شهرية',
  }))
  const db = {
    goals,
    reviews,
    challenges: challenges.rows,
    wheel: axes.map((_, i) => wheel.rows.find((x) => x.id === 'axis' + i)?.score ?? 5),
  }
  function set(input) {
    const v = typeof input === 'function' ? input(db) : input
    const changes = []
    if (v.goals !== goals) {
      const converted = v.goals.map((x) => {
        if (goals.includes(x)) return items.rows.find((y) => x.id === y.id)
        const done = achieved(x)
        return {
          ...x,
          center: 1,
          measure: 'number',
          targetDate: x.end,
          current: total(x),
          status: x.archived ? 'archived' : done ? 'achieved' : 'active',
          createdAt: x.createdAt || t,
          achievedAt: done ? x.achievedAt || t : '',
        }
      })
      changes.push([items, [...converted, ...previous]])
    }
    if (v.reviews !== reviews)
      changes.push([
        history,
        v.reviews.map((x) =>
          reviews.includes(x)
            ? history.rows.find((y) => y.id === x.id)
            : { ...x, goalId: x.host, progressed: x.did, stuck: x.block },
        ),
      ])
    if (v.challenges !== db.challenges) changes.push([challenges, v.challenges])
    if (v.wheel !== db.wheel)
      changes.push([
        wheel,
        v.wheel.map((score, i) => {
          const id = 'axis' + i,
            old = wheel.rows.find((x) => x.id === id)
          return old?.score === score ? old : { id, score }
        }),
      ])
    try {
      persist(changes)
    } catch (e) {
      alert(e.message)
      throw e
    }
  }

  const timer = useRef()
  const editing = sheet?.g || sheet?.draft || sheet?.a?.g
  const latest = items.rows.find((x) => x.id === editing?.id)
  useEffect(() => {
    if (editing?.id && (!latest || editing.updatedAt !== latest.updatedAt)) {
      show(null)
      notify('تغيّر الهدف على جهاز آخر. افتحه لمراجعة التعديل.')
    }
  }, [editing, latest])
  function notify(s) {
    clearTimeout(timer.current)
    say(s)
    timer.current = setTimeout(() => say(''), 2800)
  }

  useEffect(() => {
    const h = setInterval(() => today(day()), 30000)
    return () => clearInterval(h)
  }, [])
  useEffect(() => {
    if (!sheet) return
    function keydown(e) {
      if (e.key === 'Escape') show(null)
    }
    window.addEventListener('keydown', keydown)
    return () => {
      window.removeEventListener('keydown', keydown)
      document.body.style.overflow = ''
    }
  }, [sheet])
  const { goals: gs, challenges: cs, wheel: w } = db,
    visible = gs.filter((g) => !g.archived),
    active = visible.filter((g) => !achieved(g)),
    won = gs.filter(achieved)
  const all = visible
    .flatMap((g) => g.tasks.map((a) => ({ ...a, g })))
    .sort((a, b) => a.date.localeCompare(b.date))
  const daily = all.filter((a) => a.date === t).sort((a, b) => Number(a.done) - Number(b.done)),
    done = daily.filter((a) => a.done).length
  const current = gs.find((g) => g.id === sel),
    focus = active[0],
    low = w.indexOf(Math.min(...w))
  function go(p) {
    if (p === 'add') {
      show({ type: 'add' })
      return
    }
    show(null)
    P(p)
    F('الكل')
    D(t)
    surface.current?.closest('.surface')?.scrollTo(0, 0)
  }
  function open(g) {
    if (page !== 'detail') B(page)
    S(g.id)
    go('detail')
  }
  function patch(g, d) {
    set((prev) => ({ ...prev, goals: prev.goals.map((x) => (x.id === g.id ? { ...x, ...d } : x)) }))
  }
  function newG(i = -1, extra = {}) {
    show({ type: 'goal', draft: { ...draft(i, t), ...extra } })
  }
  function addTask(g, patch = {}) {
    show({
      type: 'task',
      g: g || focus || visible[0],
      task: { ...task('', page === 'planner' ? at : t), ...patch },
    })
  }
  function record(g) {
    show({ type: 'log', g })
  }
  function review(type = 'أسبوعية', g) {
    show({ type: 'review', period: type, g })
  }
  function toggle(a) {
    const { g } = a
    patch(g, {
      tasks: g.tasks.map((v) => (v.id === a.id ? { ...v, done: !v.done, doneAt: v.done ? null : t } : v)),
    })
    notify(a.done ? 'أُعيدت المهمة' : 'تم إنجاز المهمة')
  }
  function tile(p, i = 1) {
    const [label, Icon] = pages[p]
    return (
      <button className="tile" key={p} onClick={() => go(p)}>
        {badge(i % 8, Icon)}
        {label}
      </button>
    )
  }
  function heading(text, p) {
    return (
      <div className="section">
        <h3>{text}</h3>
        {p && (
          <button onClick={() => go(p)}>
            عرض الكل <ChevronLeft />
          </button>
        )}
      </div>
    )
  }
  function line(a) {
    return (
      <div key={a.id} className="task">
        <button
          className={'tick ' + (a.done ? 'checked' : '')}
          onClick={() => toggle(a)}
          aria-label={'إنجاز ' + a.title}
          aria-pressed={a.done}
        >
          {a.done && <Check />}
        </button>
        <button className="taskbody" onClick={() => show({ type: 'task', task: a, g: a.g, edit: true })}>
          <span>
            <b className={a.done ? 'strike' : ''}>{a.title}</b>
            <small>
              <i style={{ background: colors[a.g.axis] }} />
              {page === 'detail' ? a.phase : a.g.title}
              {a.date !== t ? ' · ' + fmt(a.date) : ''}
            </small>
          </span>
          <ChevronLeft />
        </button>
      </div>
    )
  }
  function card(g) {
    return (
      <article className="goal" key={g.id}>
        <button className="goalhead" onClick={() => open(g)}>
          {badge(g.axis)}
          <span>
            <b>{g.title}</b>
            <small>
              {num(total(g))} من {num(g.target)} {g.unit}
            </small>
          </span>
          <strong style={{ color: colors[g.axis] }}>{percent(g)}٪</strong>
        </button>
        <Bar n={percent(g)} i={g.axis} />
        <div className="between">
          <small>{g.archived ? 'مؤرشف' : textLeft(g, t)}</small>
          {!g.archived && !achieved(g) ? (
            <button className="text" onClick={() => record(g)}>
              <Plus />
              تسجيل تقدّم
            </button>
          ) : (
            <button className="text" onClick={() => open(g)}>
              التفاصيل
            </button>
          )}
        </div>
      </article>
    )
  }
  function home() {
    return (
      <>
        <section className="hero">
          <Mountain />
          <div>
            <small>
              <Flag /> {stamp(t)}
            </small>
            <h1>{__CENTERS_TRIAL__ ? 'رحلة القمّة' : 'رحلتي'}</h1>
            <p>
              {daily.length ? (
                <>
                  أنجزت{' '}
                  <b>
                    {done} من {daily.length}
                  </b>{' '}
                  مهام اليوم
                </>
              ) : (
                'يوم جديد، خطوة جديدة'
              )}
            </p>
            <button
              onClick={() =>
                daily.some((a) => !a.done)
                  ? show({ type: 'next', a: daily.find((a) => !a.done) })
                  : focus
                    ? addTask(focus)
                    : newG()
              }
            >
              {' '}
              {daily.some((a) => !a.done) ? 'خطوتي التالية' : focus ? 'أضف مهمة' : 'أضف هدفًا'}
              <ChevronLeft />
            </button>
          </div>
        </section>
        {!gs.length ? (
          <>
            <div className="section">
              <h3>اختر نقطة البداية</h3>
              <button onClick={() => go('library')}>كل القوالب</button>
            </div>
            <article className="stack">
              {[0, 1, 2].map((i) => (
                <button key={i} className="goalhead" onClick={() => newG(i)}>
                  {badge(templates[i][1])}
                  <span>
                    <b>{templates[i][0]}</b>
                    <small>
                      {templates[i][6]} · {templates[i][4]} يوم
                    </small>
                  </span>
                  <Plus />
                </button>
              ))}
            </article>
          </>
        ) : (
          <div className="metrics">
            {[
              ['goals', Target, active.length, 'أهداف نشطة'],
              ['stats', ChartNoAxesCombined, avg(visible) + '٪', 'متوسط التقدّم'],
              ['wins', Trophy, won.length, 'أهداف مكتملة'],
            ].map(([p, I, n, l]) => (
              <button key={l} onClick={() => go(p)}>
                <I />
                <b>{n}</b>
                <small>{l}</small>
              </button>
            ))}
          </div>
        )}
        {gs.length > 0 && (
          <div className="cols">
            <div>
              {heading('مهام اليوم', 'planner')}
              <article className="stack">
                {daily.map(line)}
                <button className="text" onClick={() => (visible.length ? addTask() : newG())}>
                  <Plus />
                  إضافة مهمة
                </button>
              </article>
              {cs.length > 0 && (
                <button className="challenge" onClick={() => go('challenge')}>
                  <Flame />
                  <span>
                    <b>{cs[0].title}</b>
                    <small>سلسلة الإنجاز · {currentStreak(cs[0], t)} أيام متتالية</small>
                  </span>
                  <ChevronLeft />
                </button>
              )}
            </div>
            <div>
              {heading('أهداف أعمل عليها', 'goals')}
              {active.slice(0, 3).map(card)}
              {!active.length && (
                <button className="soft" onClick={() => newG()}>
                  إضافة هدف
                </button>
              )}
            </div>
          </div>
        )}
        {previous.length > 0 && (
          <>
            <h3>أهدافك السابقة والمرتبطة</h3>
            {previous.map((x) => (
              <article key={x.id}>
                <a href="/goals?classic=1" style={{ color: 'inherit' }}>
                  {x.title} · {progressOf(x, linked.rows)}٪ ↗
                </a>
              </article>
            ))}
          </>
        )}
        {heading('أدوات التخطيط', 'more')}
        <div className="grid">{['coach', 'library', 'wheel', 'reviews'].map(tile)}</div>
      </>
    )
  }
  function detail(g) {
    const n = percent(g),
      a = plan(g, t)
    return (
      <>
        <article>
          <div className="row">
            <Ring n={n} size={76} c={colors[g.axis]} />
            <span>
              <small>
                {axes[g.axis]} · {status(g)}
              </small>
              <h2>{g.title}</h2>
              <b>
                {num(total(g))} من {num(g.target)} {g.unit}
              </b>
            </span>
          </div>
          <p>{g.why}</p>
          <small>
            {fmt(g.start)} — {fmt(g.end, { day: 'numeric', month: 'long', year: 'numeric' })} ·{' '}
            {textLeft(g, t)}
          </small>
          {g.pace && <p>{g.pace}</p>}
          <div className="actions">
            {!g.archived && !achieved(g) && (
              <button className="primary" onClick={() => record(g)}>
                <Plus />
                تسجيل تقدّم
              </button>
            )}
            <button className="soft" onClick={() => show({ type: 'goal', draft: g })}>
              <Pencil />
              تعديل
            </button>
          </div>
        </article>
        {achieved(g) ? (
          <article className="warm">
            <Trophy /> حققت هذا الهدف · {fmt(g.log.at(-1)?.date || t)}
          </article>
        ) : (
          <article>
            <h3>
              <Compass />
              الخطوة المقترحة
            </h3>
            <p>{a.message}</p>
            {a.days > 0 && (
              <b>
                {num(a.per)} {g.unit} {a.period === 7 ? 'في الأسبوع' : 'في اليوم'} تقريبًا
              </b>
            )}
          </article>
        )}
        <div className="section">
          <h3>مراحل التنفيذ</h3>
          <button onClick={() => addTask(g)}>
            <Plus />
            مهمة
          </button>
        </div>
        <article className="stack">
          {phases.map((ph) => (
            <div key={ph}>
              <button className="phase" onClick={() => addTask(g, { phase: ph })}>
                {ph}
                <Plus />
              </button>
              {g.tasks.filter((x) => x.phase === ph).map((x) => line({ ...x, g }))}
            </div>
          ))}
          <p>تأشير المهام مستقل عن الكمية المنجزة. سجّل الكمية مرة واحدة من «تسجيل تقدّم».</p>
        </article>
        {heading('سجل التقدّم')}
        <article>
          {[...g.log].reverse().map((x) => (
            <div className="between" key={x.id}>
              <b>
                +{num(x.n)} {g.unit}
              </b>
              <small>{fmt(x.date)}</small>
              <button
                aria-label="حذف التسجيل"
                onClick={() => {
                  if (confirm('حذف هذا التسجيل فقط؟')) patch(g, { log: g.log.filter((l) => l.id !== x.id) })
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          {!g.log.length && <p>ابدأ بأول تسجيل.</p>}
        </article>
        <div className="actions">
          <button className="soft" onClick={() => review('شهرية', g)}>
            مراجعة الهدف
          </button>
          <button
            onClick={() => {
              patch(g, { archived: !g.archived })
              go('goals')
            }}
          >
            <Archive />
            {g.archived ? 'استعادة' : 'أرشفة'}
          </button>
        </div>
      </>
    )
  }
  function planner() {
    const start = plus(at, -((date(at).getDay() + 1) % 7))
    const weekly = period === 'أسبوع'
    const label = weekly
      ? fmt(start) + ' – ' + fmt(plus(start, 6))
      : period === 'شهر'
        ? fmt(at, { month: 'long', year: 'numeric' })
        : period === 'ربع سنة'
          ? 'الربع ' + (Math.floor(date(at).getMonth() / 3) + 1) + ' · ' + at.slice(0, 4)
          : at.slice(0, 4)
    function move(n) {
      if (weekly) D(plus(at, n * 7))
      else {
        const d = date(at)
        d.setDate(1)
        d.setMonth(d.getMonth() + n * { شهر: 1, 'ربع سنة': 3, سنة: 12 }[period])
        D(day(d))
      }
    }
    const within = all.filter((a) => inPeriod(a.date, period, at)),
      filtered = within.filter((a) => !weekly || a.date === at),
      ends = visible.filter((g) => inPeriod(g.end, period, at))
    return (
      <>
        <Tabs names={['أسبوع', 'شهر', 'ربع سنة', 'سنة']} current={period} set={R} />
        <article>
          <div className="between">
            <button aria-label="السابق" onClick={() => move(-1)}>
              <ChevronRight />
            </button>
            <b>{label}</b>
            <button aria-label="التالي" onClick={() => move(1)}>
              <ChevronLeft />
            </button>
          </div>
          {weekly && (
            <div className="days">
              {Array.from({ length: 7 }, (_, i) => {
                const s = plus(start, i)
                return (
                  <button key={s} className={joinCls('', s === at)} onClick={() => D(s)}>
                    {'سحنثرخج'[i]}
                    <b>{Number(s.slice(-2))}</b>
                    {within.some((a) => a.date === s) && <i />}
                  </button>
                )
              })}
            </div>
          )}
          <div className="between">
            <small>
              {within.filter((a) => a.done).length} من {within.length} مهام الفترة مكتملة
            </small>
            <button className="text" onClick={() => D(t)}>
              اليوم
            </button>
          </div>
          <Bar n={within.length ? (within.filter((a) => a.done).length * 100) / within.length : 0} />
        </article>
        <div className="section">
          <h3>{weekly ? stamp(at) : 'مهام الفترة'}</h3>
          <button onClick={() => (visible.length ? addTask() : newG())}>
            <Plus />
            مهمة
          </button>
        </div>
        <article className="stack">
          {filtered.length ? filtered.map(line) : <p>لا مهام هنا. اختر يومًا آخر أو أضف مهمة.</p>}
        </article>
        {heading('أهداف يحين موعدها في الفترة')}
        {ends.length ? ends.map(card) : <p>ما عندك أهداف تنتهي في هذه الفترة.</p>}
      </>
    )
  }
  function challenge(c) {
    const i = dist(c.start, t),
      marked = c.checks.includes(t)
    return (
      <article key={c.id}>
        <div className="row">
          <Ring n={Math.round((100 * c.checks.length) / c.days)} c="#d16636" />
          <span>
            <h3>{c.title}</h3>
            <small>
              {c.checks.length} من {c.days} يومًا · السلسلة {currentStreak(c, t)}
            </small>
          </span>
        </div>
        <div className="dots">
          {Array.from({ length: c.days }, (_, j) => (
            <i
              className={c.checks.includes(plus(c.start, j)) ? 'filled' : i === j ? 'current' : ''}
              key={j}
            />
          ))}
        </div>
        {i >= 0 && i < c.days ? (
          <button
            className="soft"
            onClick={() =>
              set({
                ...db,
                challenges: cs.map((x) =>
                  x.id === c.id
                    ? { ...x, checks: marked ? x.checks.filter((s) => s !== t) : [...x.checks, t] }
                    : x,
                ),
              })
            }
          >
            {marked ? 'تراجع عن إنجاز اليوم' : 'أنجزت اليوم'}
          </button>
        ) : (
          <small>انتهى التحدي</small>
        )}
      </article>
    )
  }
  function stats() {
    const len = tab === '30 يومًا' ? 30 : 7,
      dates = Array.from({ length: len }, (_, i) => plus(t, i - len + 1))
    const hits = (s) =>
      all.filter((a) => a.doneAt === s).length +
      sum(gs.map((g) => g.log.filter((x) => x.date === s).length)) +
      cs.filter((c) => c.checks.includes(s)).length
    const counts = dates.map(hits),
      last = sum(dates.map((s) => hits(plus(s, -len)))),
      change = sum(counts) - last
    return (
      <>
        <Tabs names={['7 أيام', '30 يومًا']} current={tab === 'الكل' ? '7 أيام' : tab} set={F} />
        <article>
          <h3>نشاطك اليومي</h3>
          <h2>{sum(counts)} عملية إنجاز</h2>
          <small>
            {change === 0
              ? 'نفس عدد الفترة السابقة'
              : (change > 0 ? 'أكثر بـ ' : 'أقل بـ ') + Math.abs(change) + ' مقارنة بالفترة السابقة'}
          </small>
          <div className="chart">
            {counts.map((x, i) => (
              <div key={i} title={fmt(dates[i]) + ' · ' + x}>
                <i style={{ height: Math.max(3, (x * 85) / Math.max(1, ...counts)) + '%' }}>
                  {(len === 7 && x) || ''}
                </i>
                {len === 7 && <small>{Number(dates[i].slice(-2))}</small>}
              </div>
            ))}
          </div>
          <div className="between">
            <small>{fmt(dates[0])}</small>
            <small>{fmt(t)}</small>
          </div>
          <p>يشمل المهام المكتملة وتسجيلات التقدّم وأيام التحديات. كل تسجيل يحسب مرة واحدة.</p>
        </article>
        {heading('متوسط التقدّم حسب المجال')}
        <article>
          {axes.map((s, i) => {
            const group = visible.filter((g) => g.axis === i)
            return group.length ? (
              <div className="stat" key={s}>
                <div className="between">
                  <b>{s}</b>
                  <strong>{avg(group)}٪</strong>
                </div>
                <Bar n={avg(group)} i={i} />
              </div>
            ) : null
          })}
        </article>
        <button className="primary" onClick={() => review()}>
          مراجعة أسبوعية
        </button>
      </>
    )
  }
  function body() {
    switch (page) {
      case 'home':
        return home()
      case 'planner':
        return planner()
      case 'detail':
        return current ? detail(current) : home()
      case 'goals': {
        const list = gs.filter((g) => tab === 'الكل' || status(g) === tab)
        return (
          <>
            <Tabs names={['الكل', 'نشط', 'مكتمل', 'مؤرشف']} current={tab} set={F} />
            {list.length ? list.map(card) : <p>ما فيه أهداف بهذا التصنيف.</p>}
            <button className="soft" onClick={() => go('library')}>
              استعراض القوالب
            </button>
          </>
        )
      }
      case 'stats':
        return stats()
      case 'more':
        return (
          <>
            <div className="grid large">
              {[
                'goals',
                'library',
                'coach',
                'wheel',
                'finance',
                'challenge',
                'wins',
                'reviews',
                'planner',
                'stats',
              ].map(tile)}
            </div>
            <article>
              <a href="/settings">النسخ الاحتياطي في رفيقي</a>
            </article>
          </>
        )
      case 'finance':
        return (
          <>
            <article className="tint">
              <h3>الادخار وسداد الالتزامات</h3>
              <p>كل دفعة تزيد المبلغ المنجز وتقلّل المتبقي. لا يوجد اتصال مصرفي.</p>
              <div className="actions">
                <button className="soft" onClick={() => newG(2)}>
                  هدف ادخار
                </button>
                <button className="soft" onClick={() => newG(9)}>
                  سداد التزام
                </button>
              </div>
            </article>
            {visible
              .filter((g) => g.axis === 2)
              .map((g) => (
                <div key={g.id}>
                  <p>
                    المتبقي {num(Math.max(0, g.target - total(g)))} {g.unit}
                  </p>
                  {card(g)}
                </div>
              ))}
          </>
        )
      case 'coach':
        return (
          <>
            <article className="tint">
              <h3>
                <Compass />
                اقتراحات من خطتك
              </h3>
              <p>
                مدرب محلي يحسب الوتيرة من الكمية والموعد، ويرصد المهام المتأخرة. لا يستخدم محادثة ذكاء
                اصطناعي.
              </p>
            </article>
            {!active.length && <button onClick={() => newG()}>حدّد هدفًا جديدًا</button>}
            {active.map((g) => {
              const a = plan(g, t),
                amount = num(Math.min(a.per, a.remain)) + ' ' + g.unit
              return (
                <article key={g.id}>
                  <h3>{g.title}</h3>
                  <p>{a.message}</p>
                  <b>
                    {a.days > 0
                      ? amount + ' تقريبًا ' + (a.period === 7 ? 'كل أسبوع' : 'كل يوم')
                      : 'متبقٍ ' + num(a.remain) + ' ' + g.unit}
                  </b>
                  <div className="actions">
                    <button
                      className="soft"
                      onClick={() =>
                        a.days > 0
                          ? addTask(g, {
                              title: 'إنجاز ' + amount,
                              date: plus(t, Math.min(a.days, a.period) - 1),
                            })
                          : show({ type: 'goal', draft: g })
                      }
                    >
                      {a.days > 0 ? 'جدولة الخطوة' : 'تعديل الموعد'}
                    </button>
                    <button className="text" onClick={() => open(g)}>
                      تفاصيل
                    </button>
                  </div>
                </article>
              )
            })}
          </>
        )
      case 'wheel':
        return (
          <>
            <article>
              <h3>كيف تقيّم رضاك عن كل مجال؟</h3>
              <Wheel scores={w} />
              <button className="soft" onClick={() => newG(templates.findIndex((x) => x[1] === low))}>
                اقتراح هدف في {axes[low]}
              </button>
            </article>
            <article>
              {axes.map((s, i) => (
                <label className="slider" key={s}>
                  {s}
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={w[i]}
                    style={{ accentColor: colors[i] }}
                    onChange={(e) => set({ ...db, wheel: w.map((x, j) => (j === i ? +e.target.value : x)) })}
                  />
                  {w[i]}
                </label>
              ))}
            </article>
          </>
        )
      case 'challenge':
        return (
          <>
            <article className="warm">
              <h3>
                <Flame />
                اختر مدّة التحدّي
              </h3>
              <div className="actions">
                {[7, 21, 30, 90].map((n) => (
                  <button className="soft" key={n} onClick={() => show({ type: 'challenge', days: n })}>
                    {n} يوم
                  </button>
                ))}
              </div>
            </article>
            {cs.map(challenge)}
          </>
        )
      case 'wins':
        return (
          <>
            <article className="warm">
              <h3>
                <Trophy /> حصيلة رحلتك
              </h3>
              <p>
                {won.length} أهداف مكتملة · {all.filter((a) => a.done).length} مهام منجزة
              </p>
            </article>
            <div className="grid large">
              {[
                ['الخطوة الأولى', gs.some((g) => g.log.length)],
                ['أول قمّة', won.length],
                ['أسبوع متواصل', cs.some((c) => currentStreak(c, t) >= 7)],
                ['وقت للتأمل', reviews.length],
              ].map(([name, on]) => (
                <div key={name} className={'tile ' + (on ? '' : 'locked')}>
                  <Medal />
                  {name}
                  <small>{on ? 'مكتسبة' : 'لم تُفتح'}</small>
                </div>
              ))}
            </div>
            {heading('سجل الأهداف المكتملة')}
            {won.map(card)}
          </>
        )
      case 'library':
        return (
          <>
            <p>اضغط على قالب وعدّل الكمية والتاريخ والخطوات قبل الحفظ.</p>
            <div className="library">
              {templates.map(([title, i, n, unit, days], j) => (
                <button key={j} className="tile" onClick={() => newG(j)}>
                  {badge(i)}
                  <b>{title}</b>
                  <small>
                    {axes[i]} · {days} يوم
                  </small>
                </button>
              ))}
            </div>
          </>
        )
      case 'reviews':
        return (
          <>
            <article>
              <h3>وقفة مع خطتك</h3>
              <p>راجع ما أنجزته، واختر خطوة عملية للفترة القادمة.</p>
              <div className="actions">
                {['أسبوعية', 'شهرية'].map((n) => (
                  <button key={n} className="soft" onClick={() => review(n)}>
                    مراجعة {n}
                  </button>
                ))}
              </div>
            </article>
            {reviews.map((r) => (
              <article key={r.id}>
                <small>
                  {fmt(r.date)} · {r.period}
                </small>
                <h3>{r.goal}</h3>
                <p>أنجزت {r.did}</p>
                {r.block && <p>العائق · {r.block}</p>}
                <b>التالي · {r.next}</b>
              </article>
            ))}
          </>
        )
    }
  }
  function modal() {
    const { type, g, a } = sheet
    const form = (title, inner, submit, action = 'حفظ') => (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const values = Object.fromEntries(new FormData(e.target))
          if (Object.values(values).some((v) => v && !v.trim())) return notify('اكتب قيمة صحيحة')
          submit(values)
        }}
      >
        <h2>{title}</h2>
        {inner}
        <footer>
          <button className="primary">{action}</button>
        </footer>
      </form>
    )
    const selectG = (
      <label>
        الهدف
        <select name="goal" defaultValue={g?.id}>
          {(g?.archived ? [g, ...visible] : visible).map((x) => (
            <option key={x.id} value={x.id}>
              {x.title}
            </option>
          ))}
        </select>
      </label>
    )
    switch (type) {
      case 'add':
        return (
          <>
            <h2>ماذا تبي تضيف؟</h2>
            {[
              ['هدف جديد', Target, () => newG()],
              ['هدف من قالب', LibraryBig, () => go('library')],
              ['مهمة', ListChecks, () => (visible.length ? addTask() : newG())],
              ['تحدٍّ', Flame, () => go('challenge')],
              ['مراجعة', NotebookPen, () => review()],
            ].map(([label, I, fn]) => (
              <button className="choice" key={label} onClick={fn}>
                <I />
                {label}
                <ChevronLeft />
              </button>
            ))}
          </>
        )
      case 'next':
        return (
          <>
            <h2>{a.title}</h2>
            <p>
              {a.g.title} · {a.phase}
            </p>
            <div className="actions">
              <button
                className="primary"
                onClick={() => {
                  toggle(a)
                  show(null)
                }}
              >
                أنجزت المهمة
              </button>
              <button className="soft" onClick={() => open(a.g)}>
                فتح الهدف
              </button>
            </div>
          </>
        )
      case 'goal':
        return (
          <GoalEditor
            data={sheet.draft}
            t={t}
            save={(v) => {
              set({
                ...db,
                goals: gs.some((x) => x.id === v.id) ? gs.map((x) => (x.id === v.id ? v : x)) : [v, ...gs],
              })
              open(v)
              notify('تم حفظ الهدف')
            }}
          />
        )
      case 'task':
        return form(
          sheet.edit ? 'تعديل المهمة' : 'مهمة جديدة',
          <>
            {sheet.edit ? <p>{g.title}</p> : selectG}
            <label>
              عنوان المهمة
              <input name="title" required maxLength={120} defaultValue={sheet.task.title} />
            </label>
            <label>
              التاريخ
              <input type="date" name="date" required defaultValue={sheet.task.date} />
            </label>
            <label>
              المرحلة
              <select name="phase" defaultValue={sheet.task.phase}>
                {phases.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            {sheet.edit && (
              <button
                type="button"
                className="text"
                onClick={() => {
                  if (confirm('حذف المهمة؟')) {
                    patch(g, { tasks: g.tasks.filter((x) => x.id !== sheet.task.id) })
                    show(null)
                  }
                }}
              >
                <Trash2 />
                حذف المهمة
              </button>
            )}
          </>,
          (v) => {
            const host = sheet.edit ? g : gs.find((x) => x.id === v.goal),
              { g: discard, ...taskData } = sheet.task
            const updated = { ...taskData, title: v.title.trim(), date: v.date, phase: v.phase }
            patch(host, {
              tasks: sheet.edit
                ? host.tasks.map((x) => (x.id === updated.id ? updated : x))
                : [...host.tasks, updated],
            })
            show(null)
            if (page === 'planner') D(v.date)
            notify('حُفظت المهمة')
          },
        )
      case 'log':
        return form(
          'تسجيل تقدّم',
          <>
            <p>
              {g.title} · المتبقي {num(g.target - total(g))} {g.unit}
            </p>
            <label>
              الكمية المنجزة الآن ({g.unit})
              <input
                name="n"
                type="number"
                min=".01"
                step=".01"
                max={Math.round(100 * (g.target - total(g))) / 100}
                required
                inputMode="decimal"
                defaultValue={Math.min(1, Math.round(100 * (g.target - total(g))) / 100)}
              />
            </label>
          </>,
          (v) => {
            const next = { log: [...g.log, { id: uid(), date: t, n: +v.n }] }
            patch(g, next)
            show(null)
            notify(achieved({ ...g, ...next }) ? 'مبروك! اكتمل الهدف' : 'تحدّث تقدّمك')
          },
          'تسجيل',
        )
      case 'challenge':
        return form(
          'تحدّي ' + sheet.days + ' يوم',
          <label>
            ماذا ستفعل كل يوم؟
            <input name="title" maxLength={100} required placeholder="مثلاً تعلّم خمس كلمات" />
          </label>,
          (v) => {
            set({
              ...db,
              challenges: [{ id: uid(), title: v.title, days: sheet.days, start: t, checks: [] }, ...cs],
            })
            show(null)
          },
          'ابدأ اليوم',
        )
      case 'review':
        return form(
          'مراجعة ' + sheet.period,
          <>
            <label>
              الهدف
              <select name="host" defaultValue={g?.id || ''}>
                <option value="">الخطة كاملة</option>
                {gs.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              وش أنجزت؟
              <textarea name="did" maxLength={400} required />
            </label>
            <label>
              وش عطّلك؟
              <textarea name="block" maxLength={400} />
            </label>
            <label>
              خطوتك الجاية
              <input name="next" required maxLength={120} />
            </label>
            <small>عند اختيار هدف، تضاف الخطوة إلى مهام الغد.</small>
          </>,
          (v) => {
            const host = gs.find((x) => x.id === v.host)
            set({
              ...db,
              goals: gs.map((x) =>
                x === host ? { ...x, tasks: [...x.tasks, task(v.next, plus(t, 1))] } : x,
              ),
              reviews: [
                { ...v, goal: host?.title || 'الخطة كاملة', id: uid(), date: t, period: sheet.period },
                ...reviews,
              ],
            })
            go('reviews')
            notify('حُفظت المراجعة')
          },
        )
    }
  }
  const activeNav = nav.includes(page) ? page : 'more'
  return (
    <>
      <aside>
        <h2>
          <MountainSnow />
          أهدافي
        </h2>
        {Object.keys(pages)
          .filter((x) => !['detail', 'more'].includes(x))
          .map((k) => (
            <button className={joinCls('', page === k)} key={k} onClick={() => go(k)}>
              {React.createElement(pages[k][1])}
              {pages[k][0]}
            </button>
          ))}
        <button className="primary" onClick={() => newG()}>
          + هدف جديد
        </button>
      </aside>
      <main ref={surface}>
        <header>
          <button className="logo" onClick={() => go('home')}>
            <span>
              <MountainSnow />
            </span>
            أهدافي
          </button>
          <button className="demo" onClick={() => go('library')}>
            قوالب الأهداف
          </button>
        </header>
        <Status id="goals" />

        {page !== 'home' && (
          <div className="title">
            <button aria-label="رجوع" onClick={() => go(page === 'detail' ? back : 'home')}>
              <ArrowRight />
            </button>
            <h2>{pages[page][0]}</h2>
            {page === 'goals' && (
              <button className="primary" onClick={() => newG()}>
                + هدف جديد
              </button>
            )}
          </div>
        )}
        {body()}
      </main>
      <nav>
        {nav.map((k) => (
          <button
            key={k}
            className={k === 'add' ? 'add' : joinCls('', activeNav === k)}
            aria-label={k === 'add' ? 'إضافة' : pages[k][0]}
            onClick={() => go(k)}
          >
            {k === 'add' ? (
              <Plus />
            ) : (
              <>
                {React.createElement(pages[k][1])}
                {pages[k][0]}
              </>
            )}
          </button>
        ))}
      </nav>
      {sheet && (
        <div className="veil" onClick={(e) => e.target === e.currentTarget && show(null)}>
          <section className="sheet" role="dialog" aria-modal="true" key={sheet.type}>
            <button className="close" aria-label="إغلاق" onClick={() => show(null)}>
              <X />
            </button>
            {modal()}
          </section>
        </div>
      )}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </>
  )
}
