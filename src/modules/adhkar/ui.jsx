import { Siblings } from '../unified/Shared.jsx'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Sparkles, Star, Check, ChevronLeft, ChevronRight, RotateCcw, Flame, Info, Minus, Plus } from 'lucide-react'
import { Page, Card, Button, Chip, Tabs, Empty, Input, cx } from '../../components/ui.jsx'
import { useStore } from '../../core/storage.js'
import { todayISO } from '../../core/format.js'
import { ADHKAR_SOURCE } from '../sakina/adhkar.js'
import {
  NS, ACCENT, GROUPS, groupOf, groupItems, groupProgress, increment, mergeDone,
  isWirdDone, wirdStreak, bestWirdStreak, pruneProgress,
  TASBIH_PHRASES, TASBIH_GOALS, DEFAULT_TASBIH, normalizeTasbih,
  tasbihTap, tasbihResetToday, tasbihProgress, clampFont, FONT_MIN, FONT_MAX,
} from './logic.js'

const vibrate = (p) => { try { navigator.vibrate?.(p) } catch { /* غير مدعوم */ } }
const SERIF = '"Amiri", "Traditional Arabic", "Tajawal", serif'

function useAdhkarState() {
  const today = todayISO()
  const [progress, setProgress] = useStore(NS, 'progress', {})
  const [done, setDone] = useStore(NS, 'done', {})
  const [favorites, setFavorites] = useStore(NS, 'favorites', [])
  const [tasbih, setTasbih] = useStore(NS, 'tasbih', DEFAULT_TASBIH)
  const [prefs, setPrefs] = useStore(NS, 'prefs', { font: 1 })
  // علم إتمام سكينة نفسه: نقرؤه ونكتبه عند الإتمام (المعنى واحد)
  const [sakinaLog, setSakinaLog] = useStore('sakina', 'log', {})
  const merged = useMemo(() => mergeDone(done, sakinaLog), [done, sakinaLog])
  const countsOf = (groupId) => progress?.[today]?.[groupId] || {}

  const markComplete = (groupId) => {
    setDone((d) => ({ ...d, [today]: { ...(d?.[today] || {}), [groupId]: true } }))
    const log = groupOf(groupId).sakinaLog
    if (log) setSakinaLog((l) => ({ ...l, [today]: { ...(l?.[today] || {}), [log]: true } }))
  }
  const tap = (groupId, item, items) => {
    const next = increment(countsOf(groupId), item)
    setProgress((p) => pruneProgress({ ...p, [today]: { ...(p?.[today] || {}), [groupId]: next } }, today))
    const prog = groupProgress(items, next)
    if (prog.complete) { markComplete(groupId); vibrate([40, 60, 40]) } else vibrate(12)
    return prog
  }
  const resetGroup = (groupId) =>
    setProgress((p) => ({ ...p, [today]: { ...(p?.[today] || {}), [groupId]: {} } }))
  // ملاحظة: تصفير العدّ (لصلاة تالية مثلًا) لا يلغي علم إتمام اليوم في سكينة/هنا
  const toggleFavorite = (id) =>
    setFavorites((f) => ((f || []).includes(id) ? f.filter((x) => x !== id) : [...(f || []), id]))

  return {
    today, progress, done, favorites: favorites || [], tasbih: normalizeTasbih(tasbih), setTasbih,
    font: clampFont(prefs?.font), setFont: (v) => setPrefs((p) => ({ ...p, font: clampFont(v) })),
    merged, countsOf, tap, resetGroup, toggleFavorite,
  }
}

function ProgressBar({ pct, testid }) {
  return (
    <div className="h-2 rounded-full bg-sand-100 overflow-hidden" data-testid={testid}>
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: ACCENT }} />
    </div>
  )
}

function GroupReader({ st, groupId }) {
  const items = groupItems(groupId, st.favorites)
  const counts = st.countsOf(groupId)
  const prog = groupProgress(items, counts)
  const sakinaDone = !!st.merged[st.today]?.[groupId]
  const firstOpen = items.findIndex((it) => (counts[it.id] || 0) < it.count)
  const [sel, setSel] = useState(null)
  const idx = sel != null && sel < items.length ? sel : (firstOpen === -1 ? 0 : firstOpen)
  const item = items[idx]

  if (!items.length) return (
    <Empty icon={Star} title="لا أذكار مختارة بعد"
      text="افتح أي مجموعة واضغط النجمة على ذكر يعجبك ليظهر هنا بعدّاده الخاص." />
  )
  const n = Math.min(item.count, counts[item.id] || 0)
  const pct = Math.round((n / item.count) * 100)
  const fav = st.favorites.includes(item.id)
  const onTap = () => {
    st.tap(groupId, item, items)
    if (n + 1 >= item.count && idx < items.length - 1) setTimeout(() => setSel(idx + 1), 320)
  }
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <p className="text-sm font-bold text-ink/60" data-testid="group-summary">
          أذكار {groupOf(groupId).label} · أنجزت {prog.doneItems} من {prog.totalItems}
          {prog.complete ? ' · اكتملت ✓' : sakinaDone ? ' · أنجزتها اليوم في «سكينة» ✓' : ''}
        </p>
        <Button size="sm" variant="ghost" onClick={() => { st.resetGroup(groupId); setSel(0) }} data-testid="group-reset">
          <RotateCcw size={14} />تصفير العدّ
        </Button>
      </div>
      <ProgressBar pct={prog.pct} testid="group-progress" />
      <Card className="p-5 mt-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-ink/50">{idx + 1} من {items.length}</p>
          <button type="button" onClick={() => st.toggleFavorite(item.id)} aria-label={fav ? 'إزالة من المختارة' : 'إضافة للمختارة'}
            data-testid="favorite-toggle" className="p-1.5 rounded-full active:scale-90 transition">
            <Star size={20} className={fav ? 'fill-amber-400 text-amber-500' : 'text-ink/30'} />
          </button>
        </div>
        <button type="button" onClick={onTap} aria-label="عدّ" data-testid="dhikr-tap"
          className="mx-auto block relative size-36 rounded-full active:scale-95 transition mt-1"
          style={{ background: `conic-gradient(${ACCENT} ${pct}%, #e6f0ee 0)` }}>
          <span className="absolute inset-3 rounded-full bg-white grid place-items-center">
            <span>
              <span className="block text-4xl font-extrabold" data-testid="dhikr-count">{n}</span>
              <span className="text-xs text-ink/55">من {item.count} · اضغط للعدّ</span>
            </span>
          </span>
        </button>
        <p className="mt-5 text-center font-medium" data-testid="dhikr-text"
          style={{ fontFamily: SERIF, fontSize: `${1.35 * st.font}rem`, lineHeight: 2.1 }}>{item.text}</p>
        {item.note && <p className="mt-3 text-xs text-ink/55 leading-relaxed border-t border-sand-100 pt-2"><Info size={12} className="inline ms-1" />{item.note}</p>}
        <div className="flex justify-center gap-2 mt-4">
          <Button variant="outline" size="sm" disabled={idx === 0} onClick={() => setSel(idx - 1)}><ChevronRight size={16} />السابق</Button>
          <Button size="sm" style={{ background: ACCENT }} disabled={idx === items.length - 1} onClick={() => setSel(idx + 1)}>التالي<ChevronLeft size={16} /></Button>
        </div>
      </Card>
      <div className="mt-3 space-y-1.5">
        {items.map((it, i) => {
          const c = Math.min(it.count, counts[it.id] || 0)
          const doneIt = c >= it.count
          return (
            <button key={it.id} type="button" onClick={() => setSel(i)}
              className={cx('w-full text-start rounded-2xl border px-3 py-2 flex items-center gap-2 transition active:scale-[.99]',
                i === idx ? 'border-teal-700/50 bg-teal-50/60' : 'border-sand-200 bg-white')}>
              <span className={cx('size-6 shrink-0 rounded-full grid place-items-center text-[11px] font-extrabold',
                doneIt ? 'text-white' : 'bg-sand-100 text-ink/55')} style={doneIt ? { background: ACCENT } : undefined}>
                {doneIt ? <Check size={13} /> : c}
              </span>
              <span className="flex-1 min-w-0 truncate text-sm" style={{ fontFamily: SERIF }}>{it.text.replace(/[()﴿﴾]/g, '')}</span>
              <span className="text-[11px] font-bold text-ink/45 shrink-0">×{it.count}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Tasbih({ st }) {
  const t = st.tasbih
  const prog = tasbihProgress(t, st.today)
  const [custom, setCustom] = useState('')
  const tap = () => {
    const next = tasbihTap(t, st.today)
    st.setTasbih(next)
    vibrate(tasbihProgress(next, st.today).count === next.goal ? [40, 60, 40] : 12)
  }
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {TASBIH_PHRASES.map((p) => (
          <Chip key={p} active={t.phrase === p} onClick={() => st.setTasbih({ ...t, phrase: p })}>{p}</Chip>
        ))}
      </div>
      <Card className="p-5 text-center">
        <p className="font-medium mb-3" data-testid="tasbih-phrase"
          style={{ fontFamily: SERIF, fontSize: `${1.6 * st.font}rem`, lineHeight: 1.9 }}>{t.phrase}</p>
        <button type="button" onClick={tap} aria-label="سبّح" data-testid="tasbih-tap"
          className="mx-auto block relative size-48 rounded-full active:scale-95 transition"
          style={{ background: `conic-gradient(${ACCENT} ${prog.pct}%, #e6f0ee 0)` }}>
          <span className="absolute inset-3.5 rounded-full bg-white grid place-items-center">
            <span>
              <span className="block text-5xl font-extrabold" data-testid="tasbih-count">{prog.count}</span>
              <span className="text-xs text-ink/55">هدف اليوم {prog.goal}{prog.reached ? ' · أدركته ✓' : ''} · اضغط للتسبيح</span>
            </span>
          </span>
        </button>
        <div className="mt-4"><ProgressBar pct={prog.pct} testid="tasbih-progress" /></div>
        <p className="text-xs text-ink/55 mt-2">مجموع تسبيحك الكلي: <b data-testid="tasbih-total">{t.total}</b> · عدّ اليوم يبدأ من صفر كل يوم جديد ولا يضيع عند إغلاق الصفحة</p>
        <div className="flex justify-center gap-2 mt-3">
          <Button size="sm" variant="ghost" onClick={() => st.setTasbih(tasbihResetToday(t, st.today))} data-testid="tasbih-reset">
            <RotateCcw size={14} />تصفير اليوم
          </Button>
        </div>
      </Card>
      <Card className="p-4 mt-3">
        <p className="font-extrabold mb-2">هدف يومي</p>
        <div className="flex flex-wrap gap-1.5">
          {TASBIH_GOALS.map((g) => (
            <Chip key={g} active={t.goal === g} onClick={() => st.setTasbih({ ...t, goal: g })} data-testid={`tasbih-goal-${g}`}>{g}</Chip>
          ))}
        </div>
        <div className="flex gap-2 mt-3">
          <Input type="number" min="1" inputMode="numeric" placeholder="هدف مخصص" value={custom}
            onChange={(e) => setCustom(e.target.value)} data-testid="tasbih-goal-custom" />
          <Button size="sm" variant="soft" disabled={!(+custom > 0)}
            onClick={() => { st.setTasbih({ ...t, goal: Math.floor(+custom) }); setCustom('') }}>ضبط</Button>
        </div>
        <p className="font-extrabold mt-4 mb-2">ذكر مخصص</p>
        <div className="flex gap-2">
          <Input placeholder="اكتب ذكرك…" value={TASBIH_PHRASES.includes(t.phrase) ? '' : t.phrase}
            onChange={(e) => st.setTasbih({ ...t, phrase: e.target.value })} data-testid="tasbih-phrase-custom" />
        </div>
      </Card>
    </div>
  )
}

export default function AdhkarPage() {
  const st = useAdhkarState()
  const [params] = useSearchParams()
  const [tab, setTab] = useState(params.get('tab') === 'tasbih' ? 'tasbih' : 'groups')
  const [groupId, setGroupId] = useState(GROUPS.some((g) => g.id === params.get('group')) ? params.get('group') : 'sabah')
  const streak = wirdStreak(st.merged, st.today)
  const best = bestWirdStreak(st.merged)
  const wirdToday = isWirdDone(st.merged[st.today])
  const tasbih = tasbihProgress(st.tasbih, st.today)

  return (
    <Page title="أذكاري" subtitle="أذكار «حصن المسلم» بعدّاد محفوظ ومسبحة حرة — دون اتصال" icon={Sparkles} accent={ACCENT}>
      <Siblings ids={['sakina', 'prayer']} />
      <Card className="p-4 mb-3" data-testid="wird-card">
        <div className="flex items-center gap-3">
          <span className="size-11 rounded-2xl grid place-items-center text-white shrink-0" style={{ background: ACCENT }}>
            <Flame size={22} />
          </span>
          <div className="flex-1 min-w-0">
            <p className="font-extrabold" data-testid="wird-streak">
              سلسلة الورد: {streak} {streak === 1 ? 'يوم' : 'أيام'}{best > streak ? ` · الأطول ${best}` : ''}
            </p>
            <p className="text-xs text-ink/55">
              الورد = الصباح والمساء · اليوم: {st.merged[st.today]?.sabah ? 'الصباح ✓' : 'الصباح لم يكتمل'}،{' '}
              {st.merged[st.today]?.masa ? 'المساء ✓' : 'المساء لم يكتمل'}{wirdToday ? ' — وردك مكتمل 🌿' : ''}
              {' '}· المسبحة {tasbih.count}/{tasbih.goal}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0" aria-label="حجم خط الأذكار">
            <button type="button" className="p-2 rounded-full bg-sand-100 active:scale-90 transition disabled:opacity-40"
              disabled={st.font <= FONT_MIN} onClick={() => st.setFont(st.font - 0.1)} data-testid="font-minus" aria-label="تصغير الخط">
              <Minus size={15} />
            </button>
            <span className="text-xs font-extrabold w-9 text-center" data-testid="font-size">{Math.round(st.font * 100)}٪</span>
            <button type="button" className="p-2 rounded-full bg-sand-100 active:scale-90 transition disabled:opacity-40"
              disabled={st.font >= FONT_MAX} onClick={() => st.setFont(st.font + 0.1)} data-testid="font-plus" aria-label="تكبير الخط">
              <Plus size={15} />
            </button>
          </div>
        </div>
      </Card>

      <Tabs tabs={[{ id: 'groups', label: 'المجموعات' }, { id: 'tasbih', label: 'المسبحة' }]} value={tab} onChange={setTab} />

      {tab === 'tasbih' ? <Tasbih st={st} /> : (
        <div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {GROUPS.map((g) => {
              const items = groupItems(g.id, st.favorites)
              const prog = groupProgress(items, st.countsOf(g.id))
              const doneToday = prog.complete || !!st.merged[st.today]?.[g.id]
              return (
                <button key={g.id} type="button" onClick={() => setGroupId(g.id)} data-testid={`group-${g.id}`}
                  className={cx('text-start rounded-2xl border p-3 transition active:scale-[.98]',
                    groupId === g.id ? 'border-teal-700/60 bg-teal-50/70' : 'border-sand-200 bg-white')}>
                  <p className="font-extrabold text-sm flex items-center gap-1">{g.label}{doneToday && <Check size={14} style={{ color: ACCENT }} />}</p>
                  <p className="text-[11px] text-ink/55 mb-1.5">{items.length} ذكرًا · {prog.doneItems} منجز</p>
                  <ProgressBar pct={doneToday && !prog.complete ? 100 : prog.pct} />
                </button>
              )
            })}
          </div>
          <GroupReader key={groupId} st={st} groupId={groupId} />
          <p className="text-[11px] text-ink/45 text-center mt-3">{ADHKAR_SOURCE}</p>
        </div>
      )}

      <Card className="p-4 mt-4" data-testid="adhkar-about">
        <p className="font-extrabold flex items-center gap-1.5 mb-1"><Info size={16} style={{ color: ACCENT }} />حول القسم</p>
        <ul className="text-sm text-ink/70 leading-relaxed list-disc ps-5 space-y-1">
          <li>النصوص حرفيًا من «حصن المسلم» للشيخ سعيد بن علي بن وهف القحطاني (hisnmuslim.com) — نفس نصوص قسم «سكينة» وحواشيها (المصدر/التخريج تحت كل ذكر)، دون أي نص مضاف من خارج الكتاب؛ المجموعات الخمس كلها مغطاة بها.</li>
          <li>إتمام مجموعة هنا يُسجَّل في «سكينة» أيضًا (والعكس يظهر هنا) لأنه نفس المعنى؛ عدّك التفصيلي لكل ذكر محفوظ على جهازك ولا يضيع عند إغلاق الصفحة، ويبدأ من صفر كل يوم جديد.</li>
          <li>يعمل دون اتصال بعد أول تحميل، ولا يُرسل شيء لأي خادم؛ بياناتك في تخزين متصفحك وتدخل النسخة الاحتياطية والمزامنة الاختيارية كسائر الأقسام.</li>
        </ul>
      </Card>
    </Page>
  )
}

export function AdhkarWidget() {
  const st = useAdhkarState()
  const nav = useNavigate()
  const streak = wirdStreak(st.merged, st.today)
  const tasbih = tasbihProgress(st.tasbih, st.today)
  const sabah = !!st.merged[st.today]?.sabah
  const masa = !!st.merged[st.today]?.masa
  return (
    <Card className="p-3" data-testid="adhkar-widget">
      <button type="button" className="w-full text-start" onClick={() => nav('/adhkar')}>
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <Sparkles size={18} style={{ color: ACCENT }} />ورد اليوم
          {streak > 0 && <span className="text-xs text-ink/50 font-bold">سلسلة {streak} {streak === 1 ? 'يوم' : 'أيام'} 🔥</span>}
        </p>
        <p className="text-sm text-ink/65">
          الصباح {sabah ? '✓' : '…'} · المساء {masa ? '✓' : '…'} · المسبحة {tasbih.count}/{tasbih.goal}
          {sabah && masa ? ' — وردك مكتمل 🌿' : ''}
        </p>
      </button>
    </Card>
  )
}
