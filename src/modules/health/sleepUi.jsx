// تبويب «نومي ومزاجي» داخل «صحتي» — تسجيل يومي سريع (ثوانٍ) ورسوم أسبوعية/
// شهرية ومتوسطات وصفية، ومصاحبة حذرة مع «عاداتي» لا تدّعي سببية.
// البيانات rafeqi:health:dayLogs (نسخة احتياطية ومزامنة اختيارية) وتبدأ فارغة.
// لا أحكام طبية ولا تشخيص ولا توصية — يعرض ما سجّله المستخدم فقط.
import { useMemo, useState } from 'react'
import { MoonStar, Plus, Trash2, Pencil, Info, Repeat } from 'lucide-react'
import { Card, Button, Chip, Empty, Field, Input, Toast, cx } from '../../components/ui.jsx'
import { useStore } from '../../core/storage.js'
import { todayISO, fmtShortDate } from '../../core/format.js'
import { NS } from './logic.js'
import {
  DAY_TAGS, SCALE_LABELS, sleepHoursBetween, normalizeDayLogs, upsertDayLog,
  removeDayLog, periodStats, chartBars, fmtSleepHours, habitCompanions,
} from './sleepLogic.js'

const MAROON = '#7a1f2b'
const EMBER = '#f2711c'

const blankForm = () => ({
  date: todayISO(), mode: 'hours', sleepHours: '', sleepStart: '23:00', sleepEnd: '07:00',
  sleepQuality: null, mood: null, energy: null, tags: [], note: '',
})

function ScaleRow({ label, value, labels, onChange, testid }) {
  return (
    <div className="mb-3">
      <p className="text-sm font-extrabold mb-1.5">{label}
        {value != null && <span className="text-ink/55 font-bold"> — {labels[value - 1]}</span>}
      </p>
      <div className="flex gap-1.5" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" data-testid={`${testid}-${n}`}
            aria-pressed={value === n} aria-label={`${label}: ${labels[n - 1]}`}
            onClick={() => onChange(value === n ? null : n)}
            className={cx('flex-1 min-h-11 rounded-xl font-extrabold border transition',
              value === n
                ? 'text-white border-transparent'
                : 'bg-sand-50 text-ink/60 border-sand-200 hover:border-maroon-300')}
            style={value === n ? { background: MAROON } : undefined}>
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

function BarsChart({ title, bars, color, format, testid }) {
  const W = 300; const H = 90; const base = H - 14
  const slot = W / bars.length
  const bw = Math.max(3, slot * 0.62)
  return (
    <div data-testid={testid}>
      <p className="font-extrabold mb-1">{title}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24" dir="ltr" role="img" aria-label={title}>
        <line x1="0" y1={base} x2={W} y2={base} stroke="currentColor" strokeOpacity="0.18" />
        {bars.map((b, i) => {
          const h = b.value == null ? 3 : Math.max(3, (b.heightPct / 100) * (base - 6))
          return (
            <rect key={b.date} x={i * slot + (slot - bw) / 2} y={base - h} width={bw} height={h} rx="2"
              fill={b.value == null ? 'currentColor' : color}
              fillOpacity={b.value == null ? 0.12 : 0.9}>
              <title>{`${b.date}: ${b.value == null ? 'لا تسجيل' : format(b.value)}`}</title>
            </rect>
          )
        })}
      </svg>
      <p className="text-[11px] text-ink/50 flex justify-between">
        <span>{fmtShortDate(bars[0].date)}</span>
        <span>الأعمدة الباهتة أيام بلا تسجيل</span>
        <span>{fmtShortDate(bars[bars.length - 1].date)}</span>
      </p>
    </div>
  )
}

const daySummary = (l) => [
  l.sleepHours != null && `نوم ${fmtSleepHours(l.sleepHours)}`,
  l.sleepQuality != null && `جودة ${SCALE_LABELS.sleepQuality[l.sleepQuality - 1]}`,
  l.mood != null && `مزاج ${SCALE_LABELS.mood[l.mood - 1]}`,
  l.energy != null && `طاقة ${SCALE_LABELS.energy[l.energy - 1]}`,
].filter(Boolean).join(' · ')

export function SleepMoodTab() {
  const [raw, setRaw] = useStore(NS, 'dayLogs', [])
  const [rawHabits] = useStore('habits', 'habits', [])
  const [rawHabitLogs] = useStore('habits', 'logs', [])
  const logs = useMemo(() => normalizeDayLogs(raw), [raw])
  const [f, setF] = useState(blankForm)
  const [customTag, setCustomTag] = useState('')
  const [period, setPeriod] = useState(7)
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')
  const today = todayISO()
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const existing = logs.find((l) => l.date === f.date)
  const computed = f.mode === 'times' ? sleepHoursBetween(f.sleepStart, f.sleepEnd) : null

  const stats = useMemo(() => periodStats(logs, today, period), [logs, today, period])
  const sleepBars = useMemo(() => chartBars(logs, today, period, 'sleepHours'), [logs, today, period])
  const moodBars = useMemo(() => chartBars(logs, today, period, 'mood'), [logs, today, period])
  const companions = useMemo(
    () => habitCompanions(logs, rawHabits, rawHabitLogs),
    [logs, rawHabits, rawHabitLogs],
  )

  const toggleTag = (t) => set('tags', f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t])
  const addCustomTag = () => {
    const t = customTag.trim()
    if (t && !f.tags.includes(t)) set('tags', [...f.tags, t])
    setCustomTag('')
  }
  const save = () => {
    if (!f.date) return setErr('اختر التاريخ.')
    const hours = f.mode === 'times' ? computed : (f.sleepHours === '' ? null : +f.sleepHours)
    if (f.mode === 'times' && (f.sleepStart || f.sleepEnd) && computed == null
      && f.sleepQuality == null && f.mood == null && f.energy == null) {
      return setErr('وقتا النوم والاستيقاظ متساويان أو ناقصان — عدّلهما أو سجّل قيمة أخرى.')
    }
    if (hours != null && !(hours > 0 && hours <= 24)) return setErr('ساعات النوم بين صفر و٢٤.')
    const log = {
      date: f.date, sleepHours: hours,
      sleepStart: f.mode === 'times' ? f.sleepStart : '',
      sleepEnd: f.mode === 'times' ? f.sleepEnd : '',
      sleepQuality: f.sleepQuality, mood: f.mood, energy: f.energy,
      tags: f.tags, note: f.note.trim(),
    }
    if (hours == null && log.sleepQuality == null && log.mood == null
      && log.energy == null && !log.tags.length && !log.note) {
      return setErr('سجّل قيمة واحدة على الأقل (نوم أو جودة أو مزاج أو طاقة).')
    }
    setErr('')
    setRaw((prev) => upsertDayLog(prev, log))
    setF(blankForm())
    setToast(existing ? 'حُدّث تسجيل اليوم ✓' : 'حُفظ تسجيل اليوم ✓')
  }
  const edit = (l) => {
    setF({
      date: l.date,
      mode: l.sleepStart && l.sleepEnd ? 'times' : 'hours',
      sleepHours: l.sleepHours ?? '',
      sleepStart: l.sleepStart || '23:00', sleepEnd: l.sleepEnd || '07:00',
      sleepQuality: l.sleepQuality, mood: l.mood, energy: l.energy,
      tags: l.tags, note: l.note,
    })
    setErr('')
    document.querySelector('[data-testid="sleep-form"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const remove = (l) => {
    if (!window.confirm(`حذف تسجيل ${fmtShortDate(l.date)}؟`)) return
    setRaw((prev) => removeDayLog(prev, l.date))
  }

  const statCard = (label, value) => (
    <div className="flex-1 min-w-24 rounded-2xl bg-sand-50 border border-sand-200 p-2.5 text-center">
      <p className="text-lg font-extrabold" style={{ color: MAROON }}>{value}</p>
      <p className="text-[11px] font-bold text-ink/55">{label}</p>
    </div>
  )

  return (
    <div>
      <Card className="p-3 mb-3 print:hidden" data-testid="sleep-disclaimer">
        <p className="text-sm text-ink/70 leading-relaxed flex gap-2">
          <Info size={17} className="shrink-0 mt-0.5" style={{ color: MAROON }} />
          <span>تسجيل <b>وصفي</b> لنومك ومزاجك وطاقتك كما تلاحظها أنت — متوسطات ورسوم لما
            سجّلته فقط، <b>دون أحكام طبية ولا تشخيص ولا توصية</b>.</span>
        </p>
      </Card>

      <Card className="p-3 mb-3" data-testid="sleep-form">
        <p className="font-extrabold mb-2 flex items-center gap-1.5">
          <MoonStar size={18} style={{ color: MAROON }} />تسجيل يوم
        </p>
        <Field label="التاريخ">
          <Input type="date" value={f.date} data-testid="sleep-date" onChange={(e) => set('date', e.target.value)} />
        </Field>
        {existing && (
          <p className="text-xs font-bold text-ember-600 mb-2" data-testid="sleep-existing">
            يوجد تسجيل لهذا اليوم — الحفظ سيحدّثه.
          </p>
        )}
        <div className="flex gap-1.5 mb-3">
          <Chip active={f.mode === 'hours'} data-testid="sleep-mode-hours" onClick={() => set('mode', 'hours')}>ساعات النوم</Chip>
          <Chip active={f.mode === 'times'} data-testid="sleep-mode-times" onClick={() => set('mode', 'times')}>وقت نوم واستيقاظ</Chip>
        </div>
        {f.mode === 'hours' ? (
          <Field label="ساعات النوم (اختياري)">
            <Input type="number" inputMode="decimal" step="0.25" min="0" max="24" value={f.sleepHours}
              data-testid="sleep-hours" onChange={(e) => set('sleepHours', e.target.value)} placeholder="مثال: 7.5" />
          </Field>
        ) : (
          <>
            <div className="flex gap-2">
              <div className="flex-1">
                <Field label="وقت النوم">
                  <Input type="time" value={f.sleepStart} data-testid="sleep-start" onChange={(e) => set('sleepStart', e.target.value)} />
                </Field>
              </div>
              <div className="flex-1">
                <Field label="وقت الاستيقاظ">
                  <Input type="time" value={f.sleepEnd} data-testid="sleep-end" onChange={(e) => set('sleepEnd', e.target.value)} />
                </Field>
              </div>
            </div>
            <p className="text-sm font-bold text-ink/60 mb-3" data-testid="sleep-computed">
              {computed != null ? `= ${fmtSleepHours(computed)}` : 'اختر وقتين مختلفين'}
            </p>
          </>
        )}
        <ScaleRow label="جودة النوم" value={f.sleepQuality} labels={SCALE_LABELS.sleepQuality}
          testid="sleep-quality" onChange={(v) => set('sleepQuality', v)} />
        <ScaleRow label="المزاج" value={f.mood} labels={SCALE_LABELS.mood}
          testid="sleep-mood" onChange={(v) => set('mood', v)} />
        <ScaleRow label="الطاقة" value={f.energy} labels={SCALE_LABELS.energy}
          testid="sleep-energy" onChange={(v) => set('energy', v)} />
        <p className="text-sm font-extrabold mb-1.5">وسوم سريعة</p>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {[...new Set([...DAY_TAGS, ...f.tags])].map((t) => (
            <Chip key={t} active={f.tags.includes(t)} data-testid={`sleep-tag-${t}`} onClick={() => toggleTag(t)}>{t}</Chip>
          ))}
        </div>
        <div className="flex gap-2 mb-3">
          <Input value={customTag} data-testid="sleep-tag-custom" onChange={(e) => setCustomTag(e.target.value)}
            placeholder="وسم من عندك…" aria-label="وسم مخصص"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomTag() } }} />
          <Button variant="outline" onClick={addCustomTag} data-testid="sleep-tag-add">إضافة وسم</Button>
        </div>
        <Field label="ملاحظة (اختياري)">
          <Input value={f.note} data-testid="sleep-note" onChange={(e) => set('note', e.target.value)}
            placeholder="سطر واحد عن يومك…" />
        </Field>
        {err && <p className="text-sm font-bold text-red-700 mb-2" role="alert">{err}</p>}
        <Button className="w-full" style={{ background: MAROON }} onClick={save} data-testid="sleep-save">
          <Plus size={17} />{existing ? 'تحديث التسجيل' : 'حفظ التسجيل'}
        </Button>
      </Card>

      {logs.length ? (
        <>
          <div className="flex gap-1.5 mb-3">
            <Chip active={period === 7} data-testid="sleep-period-7" onClick={() => setPeriod(7)}>أسبوع</Chip>
            <Chip active={period === 30} data-testid="sleep-period-30" onClick={() => setPeriod(30)}>شهر</Chip>
          </div>
          <Card className="p-3 mb-3" data-testid="sleep-stats">
            <p className="font-extrabold mb-2">
              {period === 7 ? 'آخر ٧ أيام' : 'آخر ٣٠ يومًا'}
              <span className="text-sm text-ink/55 font-bold"> · {stats.count} يوم مسجل</span>
            </p>
            <div className="flex flex-wrap gap-2 mb-2">
              {statCard('متوسط النوم', stats.avgSleep != null ? fmtSleepHours(stats.avgSleep) : '—')}
              {statCard('متوسط جودة النوم /٥', stats.avgQuality ?? '—')}
              {statCard('متوسط المزاج /٥', stats.avgMood ?? '—')}
              {statCard('متوسط الطاقة /٥', stats.avgEnergy ?? '—')}
            </div>
            {stats.bestDay && (
              <p className="text-sm text-ink/70" data-testid="sleep-best">
                أعلى يوم مزاجًا في الفترة: <b>{fmtShortDate(stats.bestDay.date)}</b> — {daySummary(stats.bestDay)}
              </p>
            )}
            {stats.worstDay && (
              <p className="text-sm text-ink/70" data-testid="sleep-worst">
                أدنى يوم مزاجًا في الفترة: <b>{fmtShortDate(stats.worstDay.date)}</b> — {daySummary(stats.worstDay)}
              </p>
            )}
            <p className="text-[11px] text-ink/45 mt-2">وصف لما سجّلته فقط — ليس حكمًا طبيًا ولا توصية.</p>
          </Card>

          <Card className="p-3 mb-3">
            <BarsChart title="ساعات النوم" bars={sleepBars} color={MAROON}
              format={(v) => fmtSleepHours(v)} testid="sleep-chart-hours" />
          </Card>
          <Card className="p-3 mb-3">
            <BarsChart title="المزاج (١–٥)" bars={moodBars} color={EMBER}
              format={(v) => `${v}/٥`} testid="sleep-chart-mood" />
          </Card>

          {companions.length > 0 && (
            <Card className="p-3 mb-3" data-testid="sleep-companions">
              <p className="font-extrabold mb-1 flex items-center gap-1.5">
                <Repeat size={17} style={{ color: MAROON }} />مصاحبة مع عاداتي
              </p>
              <p className="text-xs text-ink/55 mb-2 leading-relaxed">
                مقارنة وصفية لمتوسطات أيامك المسجلة فقط — <b>مصاحبة لا تعني أن أحدهما سبب الآخر</b>.
              </p>
              <div className="space-y-2">
                {companions.map((c) => (
                  <p key={c.habitId} className="text-sm text-ink/75 leading-relaxed">
                    في أيام إنجاز «<b>{c.name}</b>» ({c.doneDays} يوم مسجل) كان متوسط
                    {c.avgQualityDone != null && <> جودة النوم <b>{c.avgQualityDone}/٥</b> مقابل <b>{c.avgQualityOther ?? '—'}/٥</b> في أيام عدم إنجازها ({c.otherDays} يوم)</>}
                    {c.avgMoodDone != null && <>{c.avgQualityDone != null ? '، و' : ' '}متوسط المزاج <b>{c.avgMoodDone}/٥</b> مقابل <b>{c.avgMoodOther ?? '—'}/٥</b></>}.
                  </p>
                ))}
              </div>
            </Card>
          )}

          <p className="font-extrabold mb-2">أيامي المسجلة</p>
          <div className="space-y-2">
            {logs.slice(0, 31).map((l) => (
              <Card key={l.date} className="p-3" data-testid="sleep-row">
                <div className="flex items-start gap-3">
                  <span className="grid place-items-center size-11 rounded-2xl text-white shrink-0" style={{ background: MAROON }}>
                    <MoonStar size={20} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold">{fmtShortDate(l.date)}
                      {l.date === today && <span className="text-xs text-ember-600 font-bold"> · اليوم</span>}
                    </p>
                    <p className="text-sm text-ink/65">{daySummary(l) || 'وسوم/ملاحظة فقط'}</p>
                    {(l.tags.length > 0 || l.note) && (
                      <p className="text-sm text-ink/55">
                        {l.tags.join('، ')}{l.tags.length > 0 && l.note ? ' · ' : ''}{l.note}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5 mt-2.5">
                  <Button size="sm" variant="outline" aria-label={`تعديل تسجيل ${l.date}`}
                    data-testid={`sleep-edit-${l.date}`} onClick={() => edit(l)}>
                    <Pencil size={14} />تعديل
                  </Button>
                  <Button size="sm" variant="danger" aria-label={`حذف تسجيل ${l.date}`}
                    data-testid={`sleep-delete-${l.date}`} onClick={() => remove(l)}>
                    <Trash2 size={14} />حذف
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <Empty icon={MoonStar} title="لا تسجيلات بعد"
          text="سجّل نومك ومزاجك وطاقتك بثوانٍ كل يوم، وستظهر متوسطاتك ورسومك الأسبوعية والشهرية هنا. بياناتك على جهازك فقط." />
      )}
      {toast && <Toast message={toast} onDone={() => setToast('')} />}
    </div>
  )
}
