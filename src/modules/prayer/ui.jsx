import { Siblings } from '../unified/Shared.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MoonStar, Compass, Navigation, MapPin, LocateFixed, BellRing, ChevronLeft, ChevronRight, Sunrise } from 'lucide-react'
import { Page, Card, Button, Field, Input, Select, Checkbox, cx } from '../../components/ui.jsx'
import { useStore, readJSON, writeJSON } from '../../core/storage.js'
import { fmtTime, fmtDate, fmtHijri, todayISO } from '../../core/format.js'
import { toHijri, HIJRI_MONTHS } from '../../core/hijri.js'
import { getPosition } from '../../core/geo.js'
import { permission, askPermission, canNotify } from '../../core/notify.js'
import {
  NS, ACCENT, CITIES, PRAYERS, METHODS, MADHABS, DEFAULT_PREFS, normalizePrefs,
  resolveLocation, dayTimes, currentNext, fmtHMS, clampAdjust, qibla, compassRotation,
  hijriMonth, shiftHijriMonth, dueAlerts, resolveCitySync, validCoords,
} from './logic.js'

/**
 * تفضيلات «مواقيتي» في rafeqi:prayer:prefs فقط. المدينة وحدها تُزامَن مع سكينة
 * (نفس المعنى): نرث مدينتها ونتبع تغييرها، وتغييرنا يُكتب لإعداداتها دون مسّ بقيتها.
 * إحداثيات GPS لا تُحفظ إلا بزر صريح؛ قبلها موقع جلسة في الذاكرة فقط.
 */
export function usePrefs() {
  const [raw, setRaw] = useStore(NS, 'prefs', DEFAULT_PREFS)
  const [sakina] = useStore('sakina', 'settings', null)
  const sakinaCity = sakina?.cityId
  const prefs = useMemo(() => resolveCitySync(raw, sakinaCity), [raw, sakinaCity])
  const patch = (p) => setRaw((x) => {
    const next = { ...normalizePrefs(resolveCitySync(x, sakinaCity)), ...p }
    if (p.cityId && p.cityId !== sakinaCity) {
      // نكتب حتى لو لم تُفتح سكينة بعد (تدمج افتراضياتها) وإلا عاد افتراضيها فطغى علينا
      const s = readJSON('sakina', 'settings', null) || {}
      writeJSON('sakina', 'settings', { ...s, cityId: p.cityId })
      next.syncedCityId = p.cityId
    }
    return next
  })
  return [prefs, patch]
}

const useNow = (ms = 1000) => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t) }, [ms])
  return now
}

// منع تكرار التنبيه داخل الجلسة فقط (لا مفاتيح تخزين إضافية)
const sentAlerts = new Set()
function usePrayerAlerts(prefs, loc) {
  const now = useNow(15000)
  useEffect(() => {
    if (!prefs.notify.enabled || permission() !== 'granted') return
    // اليوم وغد (تنبيه قبل فجر غد قد يحلّ الليلة)
    const tm = new Date(now); tm.setDate(tm.getDate() + 1)
    const times = [...dayTimes(loc, now, prefs), ...dayTimes(loc, tm, prefs)]
    for (const a of dueAlerts(times, now, prefs.notify)) {
      if (sentAlerts.has(a.key)) continue
      sentAlerts.add(a.key)
      const title = a.kind === 'before' ? `بعد ${prefs.notify.before} دقيقة: ${a.prayer.label}` : `حان وقت ${a.prayer.label}`
      const body = `${a.prayer.label} ${fmtTime(a.prayer.time)} · ${loc.label}`
      navigator.serviceWorker?.getRegistration?.()
        .then((reg) => reg ? reg.showNotification(title, { body, tag: a.key, icon: '/icons/icon-192.png', lang: 'ar', dir: 'rtl' })
          : new Notification(title, { body, icon: '/icons/icon-192.png' }))
        .catch(() => {})
    }
  }, [now, prefs, loc])
}

function QiblaCard({ loc }) {
  const deg = qibla(loc)
  const [heading, setHeading] = useState(null)
  const [err, setErr] = useState('')
  const handler = useRef(null)
  useEffect(() => () => { if (handler.current) window.removeEventListener('deviceorientation', handler.current) }, [])
  const start = async () => {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
        if (await DeviceOrientationEvent.requestPermission() !== 'granted') { setErr('لم يُسمح بالبوصلة'); return }
      }
      const h = (e) => { const v = e.webkitCompassHeading ?? (e.alpha != null ? 360 - e.alpha : null); if (v != null) setHeading(v) }
      handler.current = h
      window.addEventListener('deviceorientation', h)
      setErr('')
    } catch { setErr('البوصلة غير مدعومة في هذا الجهاز') }
  }
  const rot = compassRotation(deg, heading)
  return (
    <Card className="p-4 text-center">
      <h2 className="font-extrabold flex items-center justify-center gap-1.5 mb-3"><Compass size={18} style={{ color: ACCENT }} />اتجاه القبلة</h2>
      <div className="mx-auto relative size-52 rounded-full border-4 border-sand-200 bg-sand-50 grid place-items-center" data-testid="qibla-compass">
        {['ش', 'ق', 'ج', 'غ'].map((l, i) => (
          <span key={l} className="absolute text-xs font-bold text-ink/40"
            style={{ transform: `rotate(${i * 90 - (heading || 0)}deg) translateY(-88px)` }}>{l}</span>
        ))}
        <Navigation size={64} style={{ color: ACCENT, transform: `rotate(${rot}deg)` }} className="transition-transform" />
      </div>
      <p className="mt-3 font-extrabold text-lg" data-testid="qibla-deg">القبلة {Math.round(deg)}° من الشمال الحقيقي</p>
      <p className="text-xs text-ink/55">{loc.label}{heading != null ? ' · البوصلة مفعّلة، أدر الجوال حتى يستقيم السهم للأعلى' : ''}</p>
      {heading == null && <Button variant="soft" className="mt-3" onClick={start} data-testid="qibla-start"><Compass size={16} />تفعيل بوصلة الجهاز</Button>}
      {err && <p className="text-xs text-red-700 mt-1">{err}</p>}
      <p className="text-[11px] text-ink/50 mt-2">إن لم يدعم جهازك البوصلة فالسهم ثابت على الزاوية بالنسبة للشمال: وجّه أعلى الجوال شمالًا ثم أدره بمقدار الزاوية. أبعد الجوال عن المعادن للدقة.</p>
    </Card>
  )
}

function HijriCalendar() {
  const today = todayISO()
  const h0 = toHijri(today)
  const [cur, setCur] = useState({ y: h0.y, m: h0.m })
  const cal = hijriMonth(cur.y, cur.m)
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-2">
        <button aria-label="الشهر السابق" className="grid place-items-center size-9 rounded-full hover:bg-sand-200" onClick={() => setCur(shiftHijriMonth(cur, -1))}><ChevronRight size={20} /></button>
        <h2 className="font-extrabold" data-testid="hijri-month">{cal.label}</h2>
        <button aria-label="الشهر التالي" className="grid place-items-center size-9 rounded-full hover:bg-sand-200" onClick={() => setCur(shiftHijriMonth(cur, 1))}><ChevronLeft size={20} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-ink/50 mb-1">
        {['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" data-testid="hijri-calendar">
        {cal.cells.map((c, i) => c == null
          ? <span key={`x${i}`} />
          : (
            <span key={c.iso} title={c.iso}
              className={cx('rounded-lg py-1.5 text-sm font-bold', c.iso === today ? 'text-white' : c.weekday === 5 ? 'bg-sand-100 text-maroon-700' : 'bg-sand-50')}
              style={c.iso === today ? { background: ACCENT } : undefined}>{c.d}</span>
          ))}
      </div>
      <p className="text-[11px] text-ink/50 mt-2">تقويم أم القرى ({cal.days} يومًا هذا الشهر) — مرّر/اضغط مطولًا لعرض التاريخ الميلادي.</p>
    </Card>
  )
}

export default function PrayerPage() {
  const [prefs, patch] = usePrefs()
  const [sessionLoc, setSessionLoc] = useState(null)
  const [locErr, setLocErr] = useState('')
  const [custom, setCustom] = useState({ label: '', lat: '', lng: '' })
  const [perm, setPerm] = useState(permission())
  const now = useNow(1000)
  const loc = resolveLocation(prefs, sessionLoc)
  usePrayerAlerts(prefs, loc)
  const times = dayTimes(loc, now, prefs)
  const { current, next, ms } = currentNext(loc, now, prefs)
  const h = toHijri(todayISO())

  const useMyLocation = async () => {
    setLocErr('')
    const p = await getPosition({ timeout: 8000 })
    if (p.fallback) { setLocErr(p.reason || 'تعذّر تحديد الموقع'); return }
    setSessionLoc({ lat: p.lat, lng: p.lng, label: 'موقعك الحالي (هذه الجلسة فقط)' })
  }
  const saveGps = () => {
    if (!sessionLoc) return
    patch({ source: 'gps', gps: { lat: sessionLoc.lat, lng: sessionLoc.lng } })
    setSessionLoc(null)
  }
  const saveCustom = () => {
    const lat = parseFloat(custom.lat), lng = parseFloat(custom.lng)
    if (!validCoords(lat, lng)) { setLocErr('إحداثيات غير صالحة: خط العرض بين -90 و90 والطول بين -180 و180'); return }
    setLocErr(''); setSessionLoc(null)
    patch({ source: 'custom', custom: { label: custom.label.trim() || 'إحداثيات يدوية', lat, lng } })
  }
  const toggleNotify = async (v) => {
    if (v && permission() !== 'granted') setPerm(await askPermission())
    patch({ notify: { ...prefs.notify, enabled: v } })
  }

  return (
    <Page title="مواقيتي" subtitle="مواقيت الصلاة والقبلة والتقويم الهجري — محسوبة على جهازك" icon={MoonStar} accent={ACCENT}>
      <Siblings ids={['sakina', 'adhkar']} />
      <div className="space-y-3 pb-6">
        <Card className="p-4 text-white" style={{ background: `linear-gradient(135deg, ${ACCENT}, #164e63)` }}>
          <p className="text-sm text-white/80">{fmtHijri(now)} · {fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <div className="flex items-end justify-between mt-2">
            <div>
              <p className="text-sm text-white/80">الصلاة القادمة: <b className="text-white">{next.label}</b> {fmtTime(next.time)}</p>
              <p className="text-4xl font-extrabold tabular-nums" dir="ltr" data-testid="prayer-countdown">{fmtHMS(ms)}</p>
              <p className="text-xs text-white/75 mt-1" data-testid="prayer-current">الحالية: {current.label} ({fmtTime(current.time)}) · <MapPin size={11} className="inline" /> {loc.label}</p>
            </div>
            <MoonStar size={44} className="text-white/40" />
          </div>
        </Card>

        <Card className="p-2" data-testid="prayer-times">
          {times.map((t) => (
            <div key={t.id} data-testid={`time-${t.id}`}
              className={cx('flex items-center justify-between rounded-xl px-3 py-2.5',
                t.id === next.id ? 'text-white font-extrabold' : t.id === current.id ? 'bg-cyan-50 font-bold' : '')}
              style={t.id === next.id ? { background: ACCENT } : undefined}>
              <span className="flex items-center gap-1.5">
                {t.id === 'sunrise' && <Sunrise size={16} className="opacity-60" />}{t.label}
                {t.id === next.id && <span className="text-[11px] bg-white/25 rounded-full px-2 py-0.5">القادمة</span>}
                {t.id === current.id && t.id !== next.id && <span className="text-[11px] bg-cyan-100 text-cyan-800 rounded-full px-2 py-0.5">الحالية</span>}
                {prefs.adjustments[t.id] !== 0 && <span className="text-[11px] opacity-70">({prefs.adjustments[t.id] > 0 ? '+' : ''}{prefs.adjustments[t.id]} د)</span>}
              </span>
              <span className="tabular-nums" dir="ltr">{fmtTime(t.time)}</span>
            </div>
          ))}
        </Card>

        <Card className="p-4 space-y-3">
          <h2 className="font-extrabold">المكان وطريقة الحساب</h2>
          <Field label="المدينة (تُزامَن مع مدينة «سكينة»)">
            <Select value={prefs.cityId} data-testid="city-select"
              onChange={(e) => { setSessionLoc(null); patch({ cityId: e.target.value, source: 'city' }) }}>
              {CITIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={useMyLocation} data-testid="use-location"><LocateFixed size={16} />استخدم موقعي</Button>
            {sessionLoc && <Button variant="outline" onClick={saveGps} data-testid="save-location">احفظ موقعي على هذا الجهاز</Button>}
            {(prefs.source !== 'city' || sessionLoc) && (
              <Button variant="ghost" onClick={() => { setSessionLoc(null); patch({ source: 'city', gps: null }) }}>ارجع للمدينة</Button>
            )}
          </div>
          <p className="text-[11px] text-ink/50">لا نطلب موقعك إلا بضغطة «استخدم موقعي»، ولا يُحفظ إلا إن ضغطت «احفظ موقعي» — وكل الحساب على جهازك دون إرسال إحداثيات لأي خادم.</p>
          {locErr && <p className="text-xs text-red-700" data-testid="loc-error">{locErr}</p>}
          <div className="grid grid-cols-3 gap-2">
            <Field label="اسم مكان يدوي"><Input value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} placeholder="بيتي" /></Field>
            <Field label="خط العرض"><Input inputMode="decimal" dir="ltr" value={custom.lat} onChange={(e) => setCustom({ ...custom, lat: e.target.value })} placeholder="24.7136" data-testid="custom-lat" /></Field>
            <Field label="خط الطول"><Input inputMode="decimal" dir="ltr" value={custom.lng} onChange={(e) => setCustom({ ...custom, lng: e.target.value })} placeholder="46.6753" data-testid="custom-lng" /></Field>
          </div>
          <Button variant="soft" size="sm" onClick={saveCustom} data-testid="save-custom">استخدم هذه الإحداثيات واحفظها محليًا</Button>
          <div className="grid grid-cols-2 gap-2">
            <Field label="طريقة الحساب">
              <Select value={prefs.method} data-testid="method-select" onChange={(e) => patch({ method: e.target.value })}>
                {METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </Select>
            </Field>
            <Field label="العصر (المذهب)">
              <Select value={prefs.madhab} data-testid="madhab-select" onChange={(e) => patch({ madhab: e.target.value })}>
                {MADHABS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </Select>
            </Field>
          </div>
          <div>
            <p className="text-sm font-bold mb-1">تعديل دقائق لكل وقت (±60)</p>
            <div className="grid grid-cols-3 gap-2">
              {PRAYERS.map((p) => (
                <Field key={p.id} label={p.label}>
                  <Input type="number" min="-60" max="60" dir="ltr" data-testid={`adj-${p.id}`}
                    value={prefs.adjustments[p.id]}
                    onChange={(e) => patch({ adjustments: { ...prefs.adjustments, [p.id]: clampAdjust(e.target.value) } })} />
                </Field>
              ))}
            </div>
          </div>
        </Card>

        <QiblaCard loc={loc} />
        <HijriCalendar />

        <Card className="p-4 space-y-2">
          <h2 className="font-extrabold flex items-center gap-1.5"><BellRing size={18} style={{ color: ACCENT }} />تنبيه الأذان</h2>
          <Checkbox checked={prefs.notify.enabled} onChange={toggleNotify} label="فعّل التنبيه بإشعار المتصفح" />
          {prefs.notify.enabled && (
            <div className="flex flex-wrap items-center gap-3">
              <Field label="قبل الأذان (دقائق، 0 = لا)">
                <Input type="number" min="0" max="60" dir="ltr" className="w-24" data-testid="notify-before"
                  value={prefs.notify.before}
                  onChange={(e) => patch({ notify: { ...prefs.notify, before: Math.max(0, Math.min(60, Math.round(Number(e.target.value) || 0))) } })} />
              </Field>
              <Checkbox checked={prefs.notify.at} onChange={(v) => patch({ notify: { ...prefs.notify, at: v } })} label="وعند الأذان" />
            </div>
          )}
          <p className="text-[11px] text-ink/50">
            صراحةً: التنبيه يعمل فقط والتطبيق مفتوح (لا يوجد خادم إشعارات)، فيصلك وأنت في «مواقيتي» أو الرئيسية.
            {!canNotify() ? ' متصفحك لا يدعم الإشعارات.' : perm === 'denied' ? ' الإشعارات محظورة من إعدادات المتصفح لهذا الموقع.' : ''}
          </p>
          <p className="text-[11px] text-ink/50">اليوم {h.d} {HIJRI_MONTHS[h.m - 1]} {h.y} هـ · المواقيت محسوبة محليًا بمكتبة adhan (نفس حساب «سكينة») وتعمل دون اتصال بعد أول تحميل.</p>
        </Card>
      </div>
    </Page>
  )
}

export function PrayerWidget() {
  const [prefs] = usePrefs()
  const nav = useNavigate()
  const now = useNow(1000)
  const loc = resolveLocation(prefs)
  usePrayerAlerts(prefs, loc)
  const { next, ms } = currentNext(loc, now, prefs)
  return (
    <button type="button" className="w-full text-start" onClick={() => nav('/prayer')} data-testid="prayer-widget">
      <Card className="p-3">
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <MoonStar size={18} style={{ color: ACCENT }} />مواقيتي
          <span className="text-xs text-ink/50 font-bold">{loc.label}</span>
        </p>
        <p className="text-sm">{next.label} {fmtTime(next.time)} · بعد <b className="tabular-nums" dir="ltr">{fmtHMS(ms)}</b></p>
      </Card>
    </button>
  )
}
