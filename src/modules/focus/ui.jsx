import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Timer, Play, Pause, RotateCcw, SkipForward, Check, Wind, BarChart3,
  Volume2, VolumeX, Vibrate, Settings2, Flame, Trash2,
} from 'lucide-react'
import { Page, Card, Button, Chip, Empty, Toast, Tabs, Select, Input, Field, cx } from '../../components/ui.jsx'
import { useCollection, useStore } from '../../core/storage.js'
import { fmtShortDate, fmtTime, todayISO } from '../../core/format.js'
import {
  NS, ACCENT, phaseLabel, DEFAULT_PREFS, normalizePrefs, phaseDurationSec,
  nextPhase, remainingSec, progressFraction, formatClock, minutesLabel,
  buildSession, focusStats, lastDaysMinutes, recentSessions,
  BREATHING_PATTERNS, breathingPattern, breathingPhaseAt, breathingScale,
} from './logic.js'

const useSessions = () => useCollection(NS, 'sessions', [])
const usePrefs = () => useStore(NS, 'prefs', DEFAULT_PREFS)
// حالة المؤقّت محفوظة بلحظة انتهائها: إغلاق الصفحة أو تصغير التبويب لا
// يضيّع الجلسة، وعند العودة يُحسب المتبقي من الساعة مباشرة.
const useTimerState = () => useStore(NS, 'timer', null)

/** تنبيه صوتي مولّد محليًا (WebAudio) — لا ملفات صوت خارجية أبدًا */
let audioCtx = null
function unlockAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    if (audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* متصفح بلا صوت: الاهتزاز والتنبيه البصري يكفيان */ }
}
function beep(times = 3) {
  try {
    unlockAudio()
    if (!audioCtx) return
    const t0 = audioCtx.currentTime
    for (let i = 0; i < times; i++) {
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, t0 + i * 0.35)
      gain.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.35 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.35 + 0.3)
      osc.connect(gain).connect(audioCtx.destination)
      osc.start(t0 + i * 0.35)
      osc.stop(t0 + i * 0.35 + 0.32)
    }
  } catch { /* تجاهل */ }
}
const buzz = () => { try { navigator.vibrate?.([200, 100, 200]) } catch { /* تجاهل */ } }

function Ring({ fraction, children }) {
  const r = 84
  const c = 2 * Math.PI * r
  return (
    <div className="relative mx-auto size-52" role="timer" aria-label="الوقت المتبقي">
      <svg viewBox="0 0 200 200" className="size-full -rotate-90">
        <circle cx="100" cy="100" r={r} fill="none" strokeWidth="12" className="stroke-sand-200" />
        <circle cx="100" cy="100" r={r} fill="none" strokeWidth="12" strokeLinecap="round"
          stroke={ACCENT} strokeDasharray={c} strokeDashoffset={c * (1 - fraction)}
          style={{ transition: 'stroke-dashoffset .3s linear' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

function TimerTab({ sessions, toast }) {
  const [rawPrefs, setPrefs] = usePrefs()
  const prefs = useMemo(() => normalizePrefs(rawPrefs), [rawPrefs])
  const [timer, setTimer] = useTimerState()
  const tasks = useCollection('tasks', 'tasks', []) // قراءة فقط لربط الجلسة بمهمة
  const [taskId, setTaskId] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const finalizedRef = useRef(null)

  const state = timer || { phase: 'focus', round: 1, status: 'ready' }
  const totalSec = state.status === 'ready' ? phaseDurationSec(prefs, state.phase) : (state.totalSec || phaseDurationSec(prefs, state.phase))
  const remain = state.status === 'running' ? remainingSec(state.endsAt, now)
    : state.status === 'paused' ? (state.remainingSec ?? totalSec) : totalSec
  const elapsed = Math.max(0, totalSec - remain)
  const openTasks = tasks.items.filter((t) => !t.archived && t.status !== 'done')

  useEffect(() => {
    if (state.status !== 'running') return
    const id = setInterval(() => setNow(Date.now()), 250)
    const onVis = () => setNow(Date.now()) // العودة من تصغير التبويب: حساب فوري من الساعة
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [state.status])

  useEffect(() => {
    if (state.status !== 'running') return
    const prev = document.title
    document.title = `${formatClock(remain)} · ${phaseLabel(state.phase)} — تركيزي`
    return () => { document.title = prev }
  }, [state.status, state.phase, remain])

  const alertDone = () => { if (prefs.sound) beep(3); if (prefs.vibrate) buzz() }

  const recordFocus = (s, actualSec) => {
    sessions.add(buildSession({
      startedAt: s.startedAt, date: s.date, plannedMin: Math.round((s.totalSec || totalSec) / 60),
      actualSec, kind: 'focus', taskId: s.taskId || null, taskTitle: s.taskTitle || '',
    }))
  }

  // انتهاء مرحلة: تسجيل التركيز، تنبيه، وتحميل المرحلة التالية
  useEffect(() => {
    if (state.status !== 'running' || remain > 0) return
    if (finalizedRef.current === state.endsAt) return
    finalizedRef.current = state.endsAt
    const away = Date.now() - state.endsAt > 60000
    if (state.phase === 'focus') recordFocus(state, totalSec)
    const next = nextPhase(state, prefs)
    if (!away) alertDone()
    toast(state.phase === 'focus'
      ? (away ? `انتهت جلسة تركيزك أثناء غيابك وسُجّلت ${minutesLabel(totalSec / 60)} ✓ خذ ${phaseLabel(next.phase)}` : `أحسنت! اكتملت جلسة التركيز ✓ الآن ${phaseLabel(next.phase)}`)
      : `انتهت ${phaseLabel(state.phase)} — جاهز لجولة تركيز جديدة؟`)
    if (prefs.autoStart && !away) {
      const dur = phaseDurationSec(prefs, next.phase)
      setTimer({
        phase: next.phase, round: next.round, status: 'running', totalSec: dur,
        endsAt: Date.now() + dur * 1000, startedAt: new Date().toISOString(), date: todayISO(),
        taskId: state.taskId || null, taskTitle: state.taskTitle || '',
      })
    } else {
      setTimer({ phase: next.phase, round: next.round, status: 'ready', taskId: state.taskId || null, taskTitle: state.taskTitle || '' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remain, state.status])

  const start = () => {
    unlockAudio()
    const task = openTasks.find((t) => t.id === taskId)
    const fresh = state.status === 'ready'
    setTimer({
      phase: state.phase, round: state.round, status: 'running', totalSec,
      endsAt: Date.now() + remain * 1000,
      startedAt: fresh ? new Date().toISOString() : state.startedAt,
      date: fresh ? todayISO() : state.date,
      taskId: fresh ? (task?.id || null) : (state.taskId || null),
      taskTitle: fresh ? (task?.title || '') : (state.taskTitle || ''),
    })
    setNow(Date.now())
  }
  const pause = () => setTimer({ ...state, status: 'paused', totalSec, remainingSec: remain })
  const reset = () => setTimer({ phase: state.phase, round: state.round, status: 'ready' })
  const skip = () => {
    const next = nextPhase(state, prefs)
    setTimer({ phase: next.phase, round: next.round, status: 'ready' })
    toast(`تخطّيت إلى ${phaseLabel(next.phase)} دون تسجيل`)
  }
  const finishEarly = () => {
    if (state.phase === 'focus' && elapsed >= 30) {
      recordFocus(state, elapsed)
      toast(`سُجّلت جلسة تركيز ${minutesLabel(elapsed / 60)} ✓`)
    }
    const next = nextPhase(state, prefs)
    setTimer({ phase: next.phase, round: next.round, status: 'ready' })
  }
  const setPref = (patch) => setPrefs(normalizePrefs({ ...prefs, ...patch }))

  return (
    <div className="space-y-3">
      <Card className="p-4 text-center">
        <div className="flex items-center justify-center gap-1.5 mb-3" aria-label={`الجولة ${state.round} من ${prefs.rounds}`}>
          {Array.from({ length: prefs.rounds }, (_, i) => (
            <span key={i} className={cx('size-2.5 rounded-full', i < state.round - (state.phase === 'focus' ? 1 : 0) ? '' : 'bg-sand-200')}
              style={i < state.round - (state.phase === 'focus' ? 1 : 0) ? { background: ACCENT } : undefined} />
          ))}
          <span className="text-xs font-bold text-ink/55 ms-1">الجولة {state.round} من {prefs.rounds}</span>
        </div>
        <Ring fraction={progressFraction(totalSec, remain)}>
          <div>
            <p className="text-sm font-extrabold" style={{ color: ACCENT }} data-testid="focus-phase">{phaseLabel(state.phase)}</p>
            <p className="text-5xl font-extrabold tabular-nums" dir="ltr" data-testid="focus-clock">{formatClock(remain)}</p>
            <p className="text-xs text-ink/55 mt-1">
              {state.status === 'running' ? 'جارية…' : state.status === 'paused' ? 'متوقفة مؤقتًا' : 'جاهزة للبدء'}
              {state.taskTitle && state.status !== 'ready' ? ` · ${state.taskTitle}` : ''}
            </p>
          </div>
        </Ring>

        {state.status === 'ready' && state.phase === 'focus' && (
          <div className="mt-3 text-start">
            <Field label="اربط الجلسة بمهمة من «مهامي» (اختياري)">
              <Select value={taskId} data-testid="focus-task" onChange={(e) => setTaskId(e.target.value)}>
                <option value="">بلا مهمة — تركيز عام</option>
                {openTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </Select>
            </Field>
            {openTasks.length === 0 && (
              <p className="text-[11px] text-ink/50 -mt-1">لا مهام مفتوحة في «مهامي» بعد — أضفها من <Link to="/tasks" className="font-bold underline">قسم مهامي</Link> واربط جلستك بها. ربط «أهدافي» يأتي مع قسمه.</p>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2 mt-3">
          {state.status !== 'running'
            ? <Button size="lg" onClick={start} data-testid="focus-start"><Play size={20} />{state.status === 'paused' ? 'استئناف' : `ابدأ ${phaseLabel(state.phase)}`}</Button>
            : <Button size="lg" variant="ember" onClick={pause} data-testid="focus-pause"><Pause size={20} />إيقاف مؤقت</Button>}
          {state.status !== 'ready' && (
            <Button size="lg" variant="outline" onClick={reset}><RotateCcw size={18} />تصفير</Button>
          )}
          {state.phase === 'focus' && state.status !== 'ready' && elapsed >= 30 && (
            <Button size="lg" variant="soft" onClick={finishEarly} data-testid="focus-finish"><Check size={18} />إنهاء وتسجيل</Button>
          )}
          <Button size="lg" variant="ghost" onClick={skip}><SkipForward size={18} />تخطي</Button>
        </div>
        <p className="text-[11px] text-ink/50 mt-3 leading-relaxed">
          المؤقّت يعمل عند تصغير التبويب أو مغادرة الصفحة قدر ما يسمح المتصفح: يُحسب من ساعة الجهاز،
          فعند عودتك تجد المتبقي صحيحًا ولو انتهت الجلسة أثناء غيابك سُجّلت. لكن الصوت والاهتزاز قد لا يعملان
          إذا أُغلق التطبيق أو قُفل الجهاز — أبقِ التطبيق مفتوحًا لتنبيه مضمون.
        </p>
      </Card>

      <Card className="p-3">
        <button type="button" className="w-full flex items-center gap-2 font-extrabold" onClick={() => setShowSettings((v) => !v)}
          aria-expanded={showSettings} data-testid="focus-settings-toggle">
          <Settings2 size={18} style={{ color: ACCENT }} />إعدادات البومودورو
          <span className="text-xs text-ink/50 font-bold">{prefs.focusMin} تركيز · {prefs.shortMin} قصيرة · {prefs.longMin} طويلة · {prefs.rounds} جولات</span>
        </button>
        {showSettings && (
          <div className="mt-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Field label="التركيز (دقيقة)"><Input type="number" min="1" max="180" dir="ltr" value={prefs.focusMin} data-testid="focus-pref-focus"
                onChange={(e) => setPref({ focusMin: e.target.value })} /></Field>
              <Field label="استراحة قصيرة"><Input type="number" min="1" max="60" dir="ltr" value={prefs.shortMin}
                onChange={(e) => setPref({ shortMin: e.target.value })} /></Field>
              <Field label="استراحة طويلة"><Input type="number" min="1" max="90" dir="ltr" value={prefs.longMin}
                onChange={(e) => setPref({ longMin: e.target.value })} /></Field>
              <Field label="عدد الجولات"><Input type="number" min="1" max="12" dir="ltr" value={prefs.rounds}
                onChange={(e) => setPref({ rounds: e.target.value })} /></Field>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={prefs.sound} onClick={() => setPref({ sound: !prefs.sound })}>
                {prefs.sound ? <Volume2 size={15} className="inline" /> : <VolumeX size={15} className="inline" />} صوت التنبيه
              </Chip>
              <Chip active={prefs.vibrate} onClick={() => setPref({ vibrate: !prefs.vibrate })}>
                <Vibrate size={15} className="inline" /> الاهتزاز
              </Chip>
              <Chip active={prefs.autoStart} onClick={() => setPref({ autoStart: !prefs.autoStart })}>بدء المرحلة التالية تلقائيًا</Chip>
            </div>
            <p className="text-[11px] text-ink/50 mt-2">الصوت يُولَّد على جهازك ولا تُستخدم أي ملفات صوت خارجية. تغيير المدد يطبق على المرحلة الجاهزة والتالية، لا على الجارية.</p>
          </div>
        )}
      </Card>
    </div>
  )
}

function BreathingTab({ sessions, toast }) {
  const [saved, setSaved] = useStore(NS, 'breathing', {})
  const pattern = breathingPattern(saved.patternId)
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const startedAtRef = useRef(null)
  const baseRef = useRef(0)
  const systemReduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, [])
  const reduced = saved.reduceMotion ?? systemReduced

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setElapsed(baseRef.current + (Date.now() - startedAtRef.current) / 1000), 100)
    return () => clearInterval(id)
  }, [running])

  const phase = breathingPhaseAt(pattern, elapsed)
  const scale = reduced ? 0.55 : 0.45 + breathingScale(pattern, elapsed) * 0.55

  const toggle = () => {
    if (running) {
      baseRef.current = elapsed
      setRunning(false)
    } else {
      unlockAudio()
      startedAtRef.current = Date.now()
      setRunning(true)
    }
  }
  const stop = () => {
    setRunning(false)
    if (phase.completedCycles >= 1) {
      sessions.add(buildSession({
        startedAt: new Date(Date.now() - elapsed * 1000).toISOString(), date: todayISO(),
        plannedMin: Math.round(elapsed / 60), actualSec: Math.round(elapsed), kind: 'breathing',
        taskTitle: pattern.label,
      }))
      toast(`أتممت ${phase.completedCycles} دورة تنفس — سُجّلت في إحصاءاتك 🌿`)
    }
    baseRef.current = 0
    setElapsed(0)
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {BREATHING_PATTERNS.map((p) => (
          <Chip key={p.id} active={pattern.id === p.id} data-testid={`breathing-${p.id}`}
            onClick={() => { setSaved({ ...saved, patternId: p.id }); baseRef.current = 0; setElapsed(0); setRunning(false) }}>
            {p.label}
          </Chip>
        ))}
      </div>
      <Card className="p-4 text-center">
        <p className="text-sm text-ink/60">{pattern.hint}</p>
        <div className="relative mx-auto my-4 size-52 grid place-items-center">
          <div className="rounded-full grid place-items-center text-white shadow-lg"
            style={{
              width: 180, height: 180, background: ACCENT,
              transform: `scale(${scale})`,
              transition: reduced ? 'none' : 'transform .12s linear',
              opacity: 0.92,
            }}>
            <div className="text-center px-4">
              <p className="text-2xl font-extrabold" data-testid="breathing-step">{elapsed === 0 && !running ? 'جاهز؟' : phase.step.label}</p>
              {(running || elapsed > 0) && <p className="text-4xl font-extrabold tabular-nums" dir="ltr">{phase.stepRemaining}</p>}
            </div>
          </div>
        </div>
        <div className="h-2 rounded-full bg-sand-200 overflow-hidden max-w-xs mx-auto" aria-hidden="true">
          <div className="h-full rounded-full" style={{ width: `${phase.stepFraction * 100}%`, background: ACCENT, transition: 'width .12s linear' }} />
        </div>
        <p className="text-sm font-bold text-ink/60 mt-2" data-testid="breathing-cycles">
          الدورة {phase.cycle} · أتممت {phase.completedCycles} دورة · {formatClock(elapsed)}
        </p>
        <div className="flex justify-center gap-2 mt-3">
          <Button size="lg" onClick={toggle} data-testid="breathing-toggle">
            {running ? <><Pause size={20} />إيقاف مؤقت</> : <><Play size={20} />{elapsed > 0 ? 'استئناف' : 'ابدأ التنفس'}</>}
          </Button>
          {elapsed > 0 && <Button size="lg" variant="outline" onClick={stop} data-testid="breathing-stop"><Check size={18} />إنهاء وتسجيل</Button>}
        </div>
        <div className="flex justify-center mt-3">
          <Chip active={!!reduced} onClick={() => setSaved({ ...saved, reduceMotion: !reduced })}>
            تقليل الحركة{systemReduced ? ' (مفعّل من نظامك)' : ''}
          </Chip>
        </div>
        <p className="text-[11px] text-ink/50 mt-3">
          تتبع الدائرة وهي تكبر مع الشهيق وتصغر مع الزفير، أو فعّل «تقليل الحركة» لعدّاد هادئ بلا حركة.
          تُسجَّل الجلسة عند إنهائها بعد دورة كاملة على الأقل.
        </p>
      </Card>
    </div>
  )
}

function StatsTab({ sessions }) {
  const today = todayISO()
  const stats = useMemo(() => focusStats(sessions.items, today), [sessions.items, today])
  const days = useMemo(() => lastDaysMinutes(sessions.items, today, 7), [sessions.items, today])
  const recent = useMemo(() => recentSessions(sessions.items, 20), [sessions.items])
  const max = Math.max(1, ...days.map((d) => d.minutes))
  const dayName = (iso) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { weekday: 'short' }).format(new Date(`${iso}T12:00:00`))

  if (sessions.items.length === 0) {
    return <Empty icon={Timer} title="لا جلسات مسجلة بعد" text="ابدأ أول جلسة بومودورو أو تمرين تنفس، وستظهر إحصاءات اليوم والأسبوع هنا." />
  }
  return (
    <div className="space-y-3" data-testid="focus-stats">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          ['اليوم', `${stats.today.minutes} د`, `${stats.today.count} جلسة`],
          ['هذا الأسبوع', `${stats.week.minutes} د`, `${stats.week.count} جلسة`],
          ['المجموع', `${stats.total.minutes} د`, `${stats.total.count} جلسة`],
          ['سلسلة الأيام', `${stats.streak}`, stats.streak > 0 ? 'يوم متتالٍ 🔥' : 'ابدأ اليوم'],
        ].map(([label, value, sub]) => (
          <Card key={label} className="p-3 text-center">
            <p className="text-xs font-bold text-ink/55">{label}</p>
            <p className="text-2xl font-extrabold" style={{ color: ACCENT }}>{value}</p>
            <p className="text-[11px] text-ink/55">{sub}</p>
          </Card>
        ))}
      </div>
      {stats.breathingToday > 0 && (
        <p className="text-sm text-ink/60 flex items-center gap-1.5"><Wind size={16} style={{ color: ACCENT }} />تمارين تنفس اليوم: {stats.breathingToday}</p>
      )}
      <Card className="p-3">
        <p className="font-extrabold mb-2 flex items-center gap-1.5"><BarChart3 size={17} style={{ color: ACCENT }} />دقائق التركيز — آخر ٧ أيام</p>
        <div className="flex items-end gap-2 h-28" role="img" aria-label={days.map((d) => `${dayName(d.date)} ${d.minutes} دقيقة`).join('، ')}>
          {days.map((d) => (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-[11px] font-bold text-ink/60 tabular-nums">{d.minutes || ''}</span>
              <div className={cx('w-full rounded-t-lg', d.date === today ? '' : 'bg-sand-200')}
                style={{ height: `${Math.max(4, (d.minutes / max) * 72)}px`, ...(d.date === today ? { background: ACCENT } : {}) }} />
              <span className={cx('text-[11px]', d.date === today ? 'font-extrabold' : 'text-ink/55')}>{dayName(d.date)}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card className="p-3">
        <p className="font-extrabold mb-1 flex items-center gap-1.5"><Flame size={17} style={{ color: ACCENT }} />أحدث الجلسات</p>
        <div className="divide-y divide-sand-200/70">
          {recent.map((s) => (
            <div key={s.id} className="flex items-center gap-2 py-2" data-testid="focus-session-row">
              {s.kind === 'breathing' ? <Wind size={17} style={{ color: ACCENT }} /> : <Timer size={17} style={{ color: ACCENT }} />}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">
                  {s.kind === 'breathing' ? `تنفس ${s.taskTitle || ''}` : 'جلسة تركيز'}
                  {s.taskTitle && s.kind !== 'breathing' ? ` · ${s.taskTitle}` : ''}
                </p>
                <p className="text-[11px] text-ink/55">{fmtShortDate(s.date)} · {s.startedAt ? fmtTime(s.startedAt) : ''}</p>
              </div>
              <span className="text-sm font-extrabold tabular-nums">{minutesLabel(s.actualSec / 60)}</span>
              <button type="button" aria-label="حذف الجلسة" className="text-ink/40 hover:text-red-700 p-1"
                onClick={() => sessions.remove(s.id)}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      </Card>
      <p className="text-[11px] text-ink/50 px-1">سجل جلساتك محلي على جهازك، ويدخل نسختك الاحتياطية ومزامنتك الاختيارية كبيانات «تركيزي» فقط.</p>
    </div>
  )
}

export default function FocusPage() {
  const sessions = useSessions()
  const [tab, setTab] = useState('timer')
  const [toastMsg, setToastMsg] = useState('')
  return (
    <Page title="تركيزي" subtitle="بومودورو وتنفس هادئ" icon={Timer} accent={ACCENT} back="/">
      <div className="pb-6">
        <Tabs value={tab} onChange={setTab} tabs={[
          { id: 'timer', label: 'المؤقّت', icon: Timer },
          { id: 'breathing', label: 'التنفس', icon: Wind },
          { id: 'stats', label: 'إحصاءاتي', icon: BarChart3, count: sessions.items.length || null },
        ]} />
        {tab === 'timer' && <TimerTab sessions={sessions} toast={setToastMsg} />}
        {tab === 'breathing' && <BreathingTab sessions={sessions} toast={setToastMsg} />}
        {tab === 'stats' && <StatsTab sessions={sessions} />}
      </div>
      <Toast message={toastMsg} onDone={() => setToastMsg('')} />
    </Page>
  )
}

export function FocusWidget() {
  const sessions = useSessions()
  const nav = useNavigate()
  const stats = focusStats(sessions.items, todayISO())
  return (
    <Card className="p-3" data-testid="focus-widget">
      <button type="button" className="w-full text-start" onClick={() => nav('/focus')}>
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Timer size={18} style={{ color: ACCENT }} />تركيزي اليوم
          {stats.streak > 0 && <span className="text-xs text-ink/50 font-bold">سلسلة {stats.streak} يوم 🔥</span>}
        </p>
      </button>
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm text-ink/70">
          {stats.today.count > 0
            ? `${stats.today.count} جلسة · ${minutesLabel(stats.today.minutes)} تركيز`
            : 'لا جلسات تركيز اليوم بعد'}
          {stats.breathingToday > 0 ? ` · ${stats.breathingToday} تنفس 🌿` : ''}
        </p>
        <Button size="sm" variant="soft" onClick={() => nav('/focus')}><Play size={15} />ابدأ جلسة</Button>
      </div>
    </Card>
  )
}
