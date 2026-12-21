import { useEffect } from 'react'
import { Moon, CalendarPlus, BellRing, Check } from 'lucide-react'
import { useState } from 'react'
import { Card, Button, Input, Checkbox, Toast, cx } from '../../components/ui.jsx'
import { fmtTime, todayISO } from '../../core/format.js'
import { downloadIcs } from '../../core/ics.js'
import { useStore } from '../../core/storage.js'
import { permission, askPermission, canNotify, notifyOnce } from '../../core/notify.js'
import { formatCount } from '../../core/plural.js'
import { fajrMaghrib, fmtCountdown } from './prayer.js'
import { addDays } from './fasting.js'
import { ACCENT, NS, useLocation, useNow } from './store.js'
import { currentNight, qiyamStreak, lastNights, countRecent, qiyamIcsEvents } from './qiyam.js'

export const useQiyam = () => {
  const [q, set] = useStore(NS, 'qiyam', { days: {}, remind: false })
  const setDay = (key, patch) => set((x) => ({ ...x, days: { ...x.days, [key]: { ...(x.days?.[key] || {}), ...patch } } }))
  return [{ days: {}, remind: false, ...q }, set, setDay]
}

/** تذكير داخل التطبيق عند دخول الثلث الأخير — يتجاوز «ساعات النوم» لأن المستخدم فعّله بنفسه. يعمل والتطبيق مفتوح فقط. */
export function useQiyamReminder() {
  const loc = useLocation()
  const now = useNow(60000)
  const [q] = useQiyam()
  useEffect(() => {
    if (!q.remind || permission() !== 'granted') return
    const n = currentNight(now, todayISO(), (d) => fajrMaghrib(loc, d))
    if (n.phase === 'in' && !q.days[n.key]?.done) notifyOnce(NS, `qiyam-${n.key}`, 'قيام الليل', `دخل الثلث الأخير من الليل — الفجر ${fmtTime(n.end)}`)
  }, [now, q, loc])
}

export default function QiyamSection() {
  const loc = useLocation()
  const now = useNow(30000)
  const [q, set, setDay] = useQiyam()
  const [toast, setToast] = useState('')
  const timesFor = (d) => fajrMaghrib(loc, d)
  const n = currentNight(now, todayISO(), timesFor)
  const rec = q.days[n.key] || {}
  const streak = qiyamStreak(q.days, n.key)
  const dots = lastNights(q.days, n.key, 14)
  const label = n.tonight ? 'قمتُ الليلة' : 'قمتُ الليلة الماضية'
  const status = n.phase === 'in' ? `الثلث الأخير الآن — ينتهي بالفجر بعد ${fmtCountdown(n.end - now)}` : n.phase === 'before' ? `يبدأ الثلث الأخير بعد ${fmtCountdown(n.lastThirdStart - now)}` : 'انتهت الليلة بأذان الفجر'
  const exportIcs = () => {
    downloadIcs('rafeqi-qiyam', qiyamIcsEvents(n.tonight ? n.key : addDays(todayISO(), 1), 14, timesFor))
    setToast(`تم تصدير تذكير الثلث الأخير لـ ${formatCount(14, 'night', { oblique: true })} قادمة (حسب ${loc.label})`)
  }
  const toggleRemind = async (v) => {
    set((x) => ({ ...x, remind: v }))
    if (v && canNotify() && permission() === 'default') await askPermission()
  }
  return (
    <div data-testid="qiyam-section">
      <Card className="p-4 bg-gradient-to-l from-indigo-50 to-white border-indigo-100">
        <p className="font-extrabold flex items-center gap-2"><Moon size={18} style={{ color: ACCENT }} />{n.tonight ? 'ليلة اليوم' : 'الليلة الماضية'}</p>
        <div className="grid grid-cols-3 gap-2 mt-3 text-center">
          <div className="rounded-xl bg-white border border-sand-100 p-2"><p className="text-[11px] text-ink/55">المغرب</p><p className="font-extrabold text-sm" dir="ltr">{fmtTime(n.start)}</p></div>
          <div className="rounded-xl bg-white border border-sand-100 p-2"><p className="text-[11px] text-ink/55">منتصف الليل</p><p className="font-extrabold text-sm" dir="ltr">{fmtTime(n.midnight)}</p></div>
          <div className="rounded-xl bg-indigo-100/70 border border-indigo-200 p-2"><p className="text-[11px] text-ink/60">الثلث الأخير</p><p className="font-extrabold text-sm" dir="ltr" data-testid="qiyam-last-third">{fmtTime(n.lastThirdStart)}</p></div>
        </div>
        <p className="text-sm font-bold text-center mt-3" data-testid="qiyam-status">{status}</p>
        <p className="text-[11px] text-ink/50 text-center mt-1">الليل من المغرب إلى الفجر حسب مواقيت {loc.label} (أم القرى).</p>
      </Card>

      <Card className="p-4 mt-3">
        <div className="flex items-center gap-3">
          <Checkbox checked={!!rec.done} onChange={(v) => setDay(n.key, { done: v })} label={label} />
          <span className="font-bold flex-1">{label}</span>
          <Input type="number" min="0" max="99" inputMode="numeric" className="!w-24 !h-9" aria-label="عدد الركعات" placeholder="الركعات" value={rec.rakaat || ''} onChange={(e) => setDay(n.key, { rakaat: Math.max(0, Math.min(99, Math.round(+e.target.value) || 0)) })} />
        </div>
        <div className="flex gap-1 mt-4 justify-center" aria-label="آخر ١٤ ليلة" role="img">
          {dots.map((d) => <span key={d.iso} title={d.iso} className={cx('size-4 rounded-full border', d.done ? 'border-transparent' : 'bg-white border-sand-200')} style={d.done ? { background: ACCENT } : undefined} />)}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3 text-center">
          <div className="rounded-xl bg-sand-50 p-2"><p className="text-xl font-extrabold" data-testid="qiyam-streak">{streak}</p><p className="text-[11px] font-bold">{streak === 1 ? 'ليلة متتالية' : 'ليالٍ متتالية'}</p></div>
          <div className="rounded-xl bg-sand-50 p-2"><p className="text-xl font-extrabold" data-testid="qiyam-30">{countRecent(q.days, n.key, 30)}</p><p className="text-[11px] font-bold">من آخر ٣٠ ليلة</p></div>
        </div>
      </Card>

      <Card className="p-4 mt-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-2"><BellRing size={16} />التذكير</p>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={q.remind} onChange={toggleRemind} label="ذكّرني بالثلث الأخير" />ذكّرني حين يدخل الثلث الأخير</label>
        <p className="text-xs text-ink/55 mt-2 leading-relaxed">التنبيه داخل التطبيق يعمل والتطبيق مفتوح فقط (لا خادم إشعارات). لتنبيه موثوق والجوال مقفل أضف الليالي لتقويم جوالك:</p>
        {q.remind && canNotify() && permission() !== 'granted' && <Button size="sm" variant="soft" className="mt-2" onClick={askPermission}>اسمح بالإشعارات</Button>}
        <Button variant="soft" className="w-full mt-2" onClick={exportIcs} data-testid="qiyam-ics"><CalendarPlus size={16} />أضف تذكير ١٤ ليلة لتقويم جوالك (.ics)</Button>
      </Card>
      <p className="text-[11px] text-ink/50 mt-3 flex items-start gap-1"><Check size={12} className="mt-0.5 shrink-0" />المتابعة خاصة بك على جهازك وضمن نسختك الاحتياطية.</p>
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  )
}
