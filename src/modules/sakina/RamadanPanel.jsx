import { useMemo, useState } from 'react'
import { Moon, Sunset, Sunrise, CalendarPlus, Star, Check } from 'lucide-react'
import { Card, Button, Chip, Input, Toast, cx } from '../../components/ui.jsx'
import { fmtDate, fmtTime, todayISO } from '../../core/format.js'
import { downloadIcs } from '../../core/ics.js'
import { useStore } from '../../core/storage.js'
import { formatCount, unitWord } from '../../core/plural.js'
import { fajrMaghrib, fmtCountdown } from './prayer.js'
import { addDays } from './fasting.js'
import { ACCENT, NS, useLocation, useNow } from './store.js'
import { ramadanStatus, tonightNumber, lastTenNights, ramadanStats, ramadanIcsEvents, EMPTY_YEAR, TARAWIH_PRESETS } from './ramadan.js'

const timesOn = fajrMaghrib

export function useRamadanData(year) {
  const [all, setAll] = useStore(NS, 'ramadan', {})
  const data = all[year] || EMPTY_YEAR
  const setNight = (n, patch) => setAll((a) => {
    const y = a[year] || EMPTY_YEAR
    return { ...a, [year]: { ...y, nights: { ...y.nights, [n]: { ...(y.nights[n] || {}), ...patch } } } }
  })
  return [data, setNight]
}

export default function RamadanPanel() {
  const loc = useLocation()
  const now = useNow(30000)
  const iso = todayISO()
  const st = useMemo(() => ramadanStatus(iso), [iso])
  const [data, setNight] = useRamadanData(st.y)
  const [log, setLog] = useStore(NS, 'log', {})
  const [toast, setToast] = useState('')
  const today = timesOn(loc, iso)
  const tomorrow = timesOn(loc, addDays(iso, 1))
  const tonight = tonightNumber(st, now >= today.maghrib)
  const [sel, setSel] = useState(null)
  const night = sel ?? tonight ?? Math.min(st.day || 1, st.length)
  const cur = data.nights[night] || {}
  const stats = ramadanStats(data, st, log)
  const exportIcs = () => {
    const ev = ramadanIcsEvents(st, (d) => timesOn(loc, d))
    downloadIcs('rafeqi-ramadan', ev); setToast(`تم تصدير مواعيد الإمساك والإفطار لشهر رمضان (حسب ${loc.label})`)
  }

  if (st.phase === 'before') {
    return (
      <Card className="p-4 mb-3 bg-gradient-to-l from-emerald-50 to-white border-emerald-100" data-testid="ramadan-panel" data-phase="before">
        <p className="font-extrabold flex items-center gap-2"><Moon size={18} style={{ color: ACCENT }} />رمضان {st.y} هـ</p>
        <p className="text-sm mt-1">{st.daysToStart === 0 ? 'يبدأ اليوم' : `يبدأ بعد ${formatCount(st.daysToStart, 'day', { oblique: true })}`} — الموافق {fmtDate(st.start, { weekday: 'long', day: 'numeric', month: 'long' })} (أم القرى).</p>
        <p className="text-xs text-ink/55 mt-1">عند دخول الشهر تفتح هنا لوحة كاملة: السحور والإفطار، التراويح، العشر الأواخر وليلة القدر، والاعتكاف.</p>
        <Button size="sm" variant="soft" className="mt-3" onClick={exportIcs}><CalendarPlus size={15} />أضف الإمساك والإفطار لتقويمك (.ics)</Button>
        <Toast message={toast} onDone={() => setToast('')} />
      </Card>
    )
  }

  const fasting = now < today.maghrib
  const cd = now < today.fajr ? { label: 'الإمساك بعد', ms: today.fajr - now } : fasting ? { label: 'الإفطار بعد', ms: today.maghrib - now } : { label: 'الإمساك غدًا بعد', ms: tomorrow.fajr - now }
  const pct = Math.round((st.day / st.length) * 100)
  const nights = lastTenNights(st.length)
  const fastedToday = !!log[iso]?.fasted
  return (
    <div className="space-y-3 mb-3" data-testid="ramadan-panel" data-phase="during">
      <Card className="p-4 bg-gradient-to-l from-emerald-50 to-white border-emerald-100">
        <div className="flex items-center justify-between">
          <p className="font-extrabold flex items-center gap-2"><Moon size={18} style={{ color: ACCENT }} />رمضان {st.y} هـ</p>
          <span className="text-sm font-bold" data-testid="ramadan-day">اليوم {st.day} من {st.length}</span>
        </div>
        <div className="h-2 rounded-full bg-emerald-100 mt-2 overflow-hidden" role="progressbar" aria-valuenow={st.day} aria-valuemin={1} aria-valuemax={st.length}><div className="h-full rounded-full" style={{ width: `${pct}%`, background: ACCENT }} /></div>
        <p className="text-xs text-ink/55 mt-1">{st.left ? `باقٍ ${formatCount(st.left, 'day')}` : 'آخر يوم في الشهر'}{tonight ? ` · الليلة هي ليلة ${tonight}` : ''}</p>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <div className="rounded-xl bg-white border border-emerald-100 p-2 text-center"><Sunrise size={16} className="mx-auto text-emerald-700" /><p className="text-[11px] text-ink/55">السحور حتى (الفجر)</p><p className="font-extrabold" dir="ltr">{fmtTime(today.fajr)}</p></div>
          <div className="rounded-xl bg-white border border-emerald-100 p-2 text-center"><Sunset size={16} className="mx-auto text-ember-600" /><p className="text-[11px] text-ink/55">الإفطار (المغرب)</p><p className="font-extrabold" dir="ltr">{fmtTime(today.maghrib)}</p></div>
        </div>
        <p className="text-sm font-bold text-center mt-2" data-testid="ramadan-countdown">{cd.label} {fmtCountdown(cd.ms)}</p>
        <div className="flex justify-center mt-2"><Chip active={fastedToday} onClick={() => setLog((l) => ({ ...l, [iso]: { ...(l[iso] || {}), fasted: !l[iso]?.fasted } }))}>{fastedToday ? '✓ صمتُ اليوم' : 'صمتُ اليوم؟'}</Chip></div>
      </Card>

      <Card className="p-4">
        <p className="font-extrabold mb-1">التراويح</p>
        <p className="text-xs text-ink/55 mb-2">اختر الليلة ثم سجّل عدد ركعاتك. الليلة المحددة: <b data-testid="ramadan-night-label">ليلة {night}</b>{night === tonight ? ' (الليلة)' : ''}</p>
        <div className="grid grid-cols-10 gap-1 mb-3" role="group" aria-label="ليالي رمضان">
          {Array.from({ length: st.length }, (_, i) => i + 1).map((n) => {
            const done = (data.nights[n]?.tarawih || 0) > 0
            return <button key={n} aria-label={`ليلة ${n}`} aria-pressed={n === night} onClick={() => setSel(n)}
              className={cx('h-8 rounded-lg text-[11px] font-bold border', done ? 'text-white border-transparent' : 'bg-white border-sand-200 text-ink/70', n === night && 'ring-2 ring-emerald-700', n === tonight && !done && 'border-emerald-600')} style={done ? { background: ACCENT } : undefined}>{n}</button>
          })}
        </div>
        <div className="flex gap-1.5 flex-wrap items-center">
          {TARAWIH_PRESETS.map((r) => <Chip key={r} active={cur.tarawih === r} onClick={() => setNight(night, { tarawih: cur.tarawih === r ? 0 : r })} data-testid={`tarawih-${r}`}>{formatCount(r, 'rakah')}</Chip>)}
          <Input type="number" min="0" max="100" inputMode="numeric" className="!w-24 !h-8" aria-label="عدد ركعات أخرى" placeholder="أخرى" value={cur.tarawih && !TARAWIH_PRESETS.includes(cur.tarawih) ? cur.tarawih : ''} onChange={(e) => setNight(night, { tarawih: Math.max(0, Math.min(100, Math.round(+e.target.value) || 0)) })} />
          {cur.tarawih > 0 && <Button size="sm" variant="ghost" onClick={() => setNight(night, { tarawih: 0 })}>مسح</Button>}
        </div>
      </Card>

      <Card className={cx('p-4', st.lastTen && 'border-amber-300 bg-amber-50/40')} data-testid="ramadan-lastten">
        <p className="font-extrabold flex items-center gap-1.5"><Star size={16} className="text-amber-600" />العشر الأواخر وليلة القدر</p>
        <p className="text-xs text-ink/60 mt-1 leading-relaxed">ليلة القدر في العشر الأواخر، وتُتحرّى في الليالي الوتر منها (٢١ و٢٣ و٢٥ و٢٧ و٢٩) — البخاري (٢٠١٧). بداية الشهر قد تختلف يومًا عن التقويم، فالأحوط إحياء الليالي كلها.</p>
        <ul className="mt-3 space-y-1.5">
          {nights.map(({ n, odd }) => {
            const v = data.nights[n] || {}
            return (
              <li key={n} className={cx('flex items-center gap-2 rounded-xl border p-2', odd ? 'bg-amber-50 border-amber-200' : 'bg-white border-sand-100', n === tonight && 'ring-2 ring-emerald-600/60')} data-testid={`night-${n}`}>
                <span className="w-24 text-sm font-bold">ليلة {n}{odd && <span className="text-[10px] text-amber-700 font-extrabold ms-1">وتر</span>}</span>
                <Chip active={!!v.qiyam} onClick={() => setNight(n, { qiyam: !v.qiyam })} className="!h-7 !px-2.5 text-xs">{v.qiyam ? '✓ أحييتها' : 'أحييتها'}</Chip>
                <Chip active={!!v.itikaf} onClick={() => setNight(n, { itikaf: !v.itikaf })} className="!h-7 !px-2.5 text-xs">{v.itikaf ? '✓ اعتكاف' : 'اعتكاف'}</Chip>
              </li>
            )
          })}
        </ul>
      </Card>

      <Card className="p-4">
        <p className="font-extrabold mb-2">حصادي في رمضان</p>
        <div className="grid grid-cols-4 gap-2 text-center" data-testid="ramadan-stats">
          {[['صمت', stats.fasted, `من ${st.length}`], ['تراويح', stats.tarawih, unitWord(stats.tarawih, 'night')], ['إحياء', stats.qiyam, unitWord(stats.qiyam, 'night')], ['اعتكاف', stats.itikaf, unitWord(stats.itikaf, 'night')]].map(([l, v, sub]) => (
            <div key={l} className="rounded-xl bg-sand-50 p-2"><p className="text-xl font-extrabold">{v}</p><p className="text-[11px] font-bold">{l}</p><p className="text-[10px] text-ink/50">{sub}</p></div>
          ))}
        </div>
        {stats.rakaat > 0 && <p className="text-xs text-ink/60 mt-2 flex items-center gap-1"><Check size={13} />مجموع ركعات التراويح: {stats.rakaat}</p>}
      </Card>
      <Button variant="soft" className="w-full" onClick={exportIcs}><CalendarPlus size={17} />أضف الإمساك والإفطار لتقويم جوالك (.ics)</Button>
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  )
}
