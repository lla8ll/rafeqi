import { useEffect, useState } from 'react'
import { HeartHandshake, HandCoins, Coins, Compass, EyeOff, BarChart3, Settings2, Phone, MessageCircle, Check, Plus, CalendarPlus, Navigation } from 'lucide-react'
import { Card, Button, Chip, Sheet, Field, Input, Select, Empty, DeleteButton, Checkbox, Toast, cx } from '../../components/ui.jsx'
import { Contact, Activity, MoonStar as MoonSoon } from 'lucide-react'
import DualDateInput from '../../components/DualDateInput.jsx'
import { fmtDate, fmtMoney, todayISO, daysBetween } from '../../core/format.js'
import { formatHijri } from '../../core/hijri.js'
import { downloadIcs } from '../../core/ics.js'
import { useStore } from '../../core/storage.js'
import { permission, askPermission, canNotify } from '../../core/notify.js'
import { CITIES, qibla } from './prayer.js'
import { addDays } from './fasting.js'
import { ACCENT, NS, useSettings, useLocation, useRelatives, useSadaqat, useZakat, useIbadat, useGoals, useDayLog, RELATIONS, SADAQA_TYPES, ideaOfDay } from './store.js'
import { formatCount } from '../../core/plural.js'
import ContactsImport from './ContactsImport.jsx'
import QiyamSection from './QiyamSection.jsx'
import HealthSection from './HealthSection.jsx'

const SECTIONS = [
  { id: 'rahim', label: 'صلة الرحم', icon: HeartHandshake },
  { id: 'sadaqa', label: 'الصدقة', icon: HandCoins },
  { id: 'zakat', label: 'الزكاة', icon: Coins },
  { id: 'qibla', label: 'اتجاه القبلة', icon: Compass },
  { id: 'qiyam', label: 'قيام الليل', icon: MoonSoon },
  { id: 'health', label: 'صحتي', icon: Activity },
  { id: 'ibadat', label: 'عباداتي الخاصة', icon: EyeOff },
  { id: 'harvest', label: 'حصاد الأسبوع', icon: BarChart3 },
  { id: 'settings', label: 'إعدادات القسم', icon: Settings2 },
]

function Rahim() {
  const rel = useRelatives()
  const [open, setOpen] = useState(false)
  const [imp, setImp] = useState(false)
  const [toast, setToast] = useState('')
  const [f, setF] = useState({ name: '', relation: RELATIONS[0], phone: '', everyDays: 7 })
  const sorted = [...rel.items].map((r) => ({ ...r, since: r.last ? daysBetween(r.last, todayISO()) : null })).sort((a, b) => ((b.since ?? 999) - b.everyDays) - ((a.since ?? 999) - a.everyDays))
  const wa = (p) => `https://wa.me/${(p || '').replace(/\D/g, '').replace(/^0/, '966')}`
  return (
    <div>
      {!rel.items.length && <Empty icon={HeartHandshake} title="أضف قرابتك" text="حدّد كل كم يوم تتواصل، ونذكّرك بالأقدم." />}
      {sorted.map((r) => {
        const late = r.since == null || r.since >= r.everyDays
        return (
          <Card key={r.id} className={cx('p-3 mb-2', late && 'border-ember-200')}>
            <div className="flex items-center gap-2">
              <div className="flex-1"><p className="font-extrabold">{r.name} <span className="text-xs text-ink/50">· {r.relation}</span></p>
                <p className={cx('text-xs', late ? 'text-ember-600 font-bold' : 'text-ink/55')}>{r.since == null ? 'لم تسجّل تواصلًا بعد' : `آخر تواصل منذ ${formatCount(r.since, 'day', { oblique: true })}`} · كل {formatCount(r.everyDays, 'day', { oblique: true })}</p></div>
              {r.phone && <a href={`tel:${r.phone}`} aria-label="اتصال" className="grid place-items-center size-9 rounded-full bg-sand-100"><Phone size={16} /></a>}
              {r.phone && <a href={wa(r.phone)} target="_blank" rel="noreferrer" aria-label="واتساب" className="grid place-items-center size-9 rounded-full bg-emerald-50 text-emerald-700"><MessageCircle size={16} /></a>}
              <Button size="sm" style={{ background: ACCENT }} onClick={() => rel.update(r.id, { last: todayISO() })}>تواصلت</Button>
            </div>
            <div className="flex justify-end mt-1"><DeleteButton label="" onConfirm={() => rel.remove(r.id)} /></div>
          </Card>
        )
      })}
      <Button variant="soft" className="w-full" onClick={() => setOpen(true)}><Plus size={16} />قريب</Button>
      <Button variant="ghost" className="w-full mt-1" onClick={() => setImp(true)} data-testid="contacts-import-open"><Contact size={16} />استيراد من جهات الاتصال</Button>
      <ContactsImport open={imp} onClose={() => setImp(false)} existing={rel.items} onImport={(list) => { list.forEach((c) => rel.add(c)); setToast(`أُضيف ${formatCount(list.length, 'contact')} إلى صلة الرحم`) }} />
      <Toast message={toast} onDone={() => setToast('')} />
      <Sheet open={open} onClose={() => setOpen(false)} title="إضافة قريب" footer={<Button className="w-full" disabled={!f.name.trim()} onClick={() => { rel.add({ ...f, name: f.name.trim(), everyDays: +f.everyDays || 7, last: null }); setOpen(false); setF({ ...f, name: '', phone: '' }) }}>حفظ</Button>}>
        <Field label="القرابة"><div className="flex gap-1.5 flex-wrap">{RELATIONS.map((r) => <Chip key={r} active={f.relation === r} onClick={() => setF({ ...f, relation: r })}>{r}</Chip>)}</div></Field>
        <Field label="الاسم"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="الجوال (اختياري)"><Input inputMode="tel" dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="تواصل كل (يوم)"><Input type="number" value={f.everyDays} onChange={(e) => setF({ ...f, everyDays: e.target.value })} /></Field>
      </Sheet>
    </div>
  )
}

function Sadaqa() {
  const s = useSadaqat()
  const [f, setF] = useState({ type: 'money', note: '', amount: '' })
  const month = todayISO().slice(0, 7)
  const thisMonth = s.items.filter((x) => x.date?.startsWith(month))
  return (
    <div>
      <Card className="p-3 mb-3 bg-ember-50/60 border-ember-100"><p className="text-sm"><b>فكرة اليوم:</b> {ideaOfDay()}</p></Card>
      <div className="flex gap-1.5 flex-wrap mb-2">{SADAQA_TYPES.map((t) => <Chip key={t.id} active={f.type === t.id} onClick={() => setF({ ...f, type: t.id })}>{t.emoji} {t.label}</Chip>)}</div>
      <div className="flex gap-2">
        <Input placeholder="ملاحظة (اختياري)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        {f.type === 'money' && <Input className="w-28" type="number" placeholder="المبلغ" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />}
        <Button className="h-11" style={{ background: ACCENT }} onClick={() => { s.add({ ...f, amount: +f.amount || 0, date: todayISO() }); setF({ ...f, note: '', amount: '' }) }}>سجّل</Button>
      </div>
      <p className="text-sm font-bold mt-4 mb-1">هذا الشهر: {thisMonth.length} صدقة{thisMonth.some((x) => x.amount) ? ` · ${fmtMoney(thisMonth.reduce((a, x) => a + (x.amount || 0), 0))}` : ''}</p>
      {s.items.slice(0, 15).map((x) => { const t = SADAQA_TYPES.find((y) => y.id === x.type); return <div key={x.id} className="flex items-center gap-2 text-sm py-1.5 border-b border-sand-100"><span>{t?.emoji}</span><span className="flex-1">{t?.label}{x.note ? ` — ${x.note}` : ''}{x.amount ? ` · ${fmtMoney(x.amount)}` : ''}</span><span className="text-xs text-ink/50">{fmtDate(x.date, { day: 'numeric', month: 'short' })}</span><DeleteButton label="" onConfirm={() => s.remove(x.id)} /></div> })}
      <p className="text-[11px] text-ink/50 mt-2">«سرّية»: كل هذا على جهازك (وحسابك إن سجّلت دخولك) فقط.</p>
    </div>
  )
}

function Zakat() {
  const [z, setZ] = useZakat()
  const [cal, setCal] = useState('hijri')
  const n = (k) => +z[k] || 0
  const total = n('cash') + n('gold') + n('silver') + n('trade') + n('receivables') - n('debts')
  const nisab = n('goldPrice') * 85
  const due = nisab > 0 && total >= nisab ? total * 0.025 : 0
  const left = z.hawlDate ? daysBetween(todayISO(), z.hawlDate) : null
  const f2 = (k, label) => <Field key={k} label={label}><Input type="number" inputMode="decimal" value={z[k]} onChange={(e) => setZ({ ...z, [k]: e.target.value })} /></Field>
  return (
    <div>
      <Card className="p-3 mb-3">
        <p className="font-extrabold mb-2">موعد الحول</p>
        <DualDateInput value={z.hawlDate || todayISO()} onChange={(v) => setZ({ ...z, hawlDate: v })} calendar={cal} onCalendarChange={setCal} />
        {left != null && <p className="text-sm mt-2">{left >= 0 ? `باقي ${formatCount(left, 'day')} على الحول (${formatHijri(z.hawlDate)})` : `مضى الحول منذ ${formatCount(-left, 'day', { oblique: true })}`}</p>}
        {z.hawlDate && <Button size="sm" variant="soft" className="mt-2" onClick={() => downloadIcs('rafeqi-zakat', [{ uid: `zakat-${z.hawlDate}`, allDay: true, start: z.hawlDate, title: 'موعد حول الزكاة', description: formatHijri(z.hawlDate), alarmsMinutes: [7 * 1440 - 540, 1440 - 540] }])}><CalendarPlus size={15} />أضف تذكيرًا للتقويم</Button>}
      </Card>
      <div className="grid grid-cols-2 gap-x-2">
        {f2('cash', 'النقد والأرصدة')}{f2('gold', 'قيمة الذهب (للادخار)')}{f2('silver', 'قيمة الفضة')}{f2('trade', 'عروض التجارة')}
        {f2('receivables', 'ديون مرجوّة لك')}{f2('debts', 'ديون حالّة عليك')}
      </div>
      {f2('goldPrice', 'سعر غرام الذهب عيار ٢٤ اليوم (ر.س) — لحساب النصاب (٨٥ غرامًا)')}
      <Card className="p-3 bg-emerald-50 border-emerald-100" data-testid="zakat-result">
        <p className="text-sm">الوعاء: <b>{fmtMoney(total)}</b> · النصاب: <b>{nisab ? fmtMoney(nisab) : 'أدخل سعر الذهب'}</b></p>
        <p className="text-lg font-extrabold text-emerald-800 mt-1">{nisab ? (due ? `الزكاة الواجبة: ${fmtMoney(due)} (٢٫٥٪)` : 'لم يبلغ النصاب') : '—'}</p>
      </Card>
      <p className="text-[11px] text-ink/50 mt-2">حاسبة تقريبية مبسّطة على قول الجمهور (ربع العشر إذا بلغ النصاب وحال الحول). سعر الذهب لا يُجلب تلقائيًا. للحالات الخاصة (الأسهم، العقار، الذهب الملبوس) اسأل أهل العلم.</p>
    </div>
  )
}

function Qibla() {
  const loc = useLocation()
  const deg = qibla(loc)
  const [heading, setHeading] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => () => window.removeEventListener('deviceorientation', window.__rafeqiOri || (() => {})), [])
  const start = async () => {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { setErr('لم يُسمح بالبوصلة'); return } }
      const h = (e) => { const v = e.webkitCompassHeading ?? (e.alpha != null ? 360 - e.alpha : null); if (v != null) setHeading(v) }
      window.__rafeqiOri = h
      window.addEventListener('deviceorientation', h)
    } catch { setErr('البوصلة غير مدعومة في هذا الجهاز') }
  }
  const rot = heading == null ? deg : deg - heading
  return (
    <div className="text-center">
      <div className="mx-auto relative size-56 rounded-full border-4 border-sand-200 bg-white grid place-items-center">
        {['ش', 'ق', 'ج', 'غ'].map((l, i) => <span key={l} className="absolute text-xs font-bold text-ink/40" style={{ transform: `rotate(${i * 90 - (heading || 0)}deg) translateY(-96px)` }}>{l}</span>)}
        <Navigation size={70} style={{ color: ACCENT, transform: `rotate(${rot}deg)` }} className="transition-transform" />
      </div>
      <p className="mt-3 font-extrabold text-lg" data-testid="qibla-deg">القبلة {Math.round(deg)}° من الشمال</p>
      <p className="text-xs text-ink/55">{loc.label}</p>
      <Button variant="soft" className="mt-3" onClick={start}><Compass size={16} />تفعيل البوصلة</Button>
      {err && <p className="text-xs text-red-700 mt-1">{err}</p>}
      <p className="text-[11px] text-ink/50 mt-2">بدون بوصلة: السهم يشير للزاوية بالنسبة للشمال الحقيقي. ابعد الجوال عن المعادن للدقة.</p>
    </div>
  )
}

function Ibadat() {
  const ib = useIbadat()
  const [day, patch] = useDayLog()
  const [f, setF] = useState({ title: '', time: '', secret: false })
  return (
    <div>
      <p className="text-sm text-ink/60 mb-2">أضف ما لا يذكره القسم (قيام، دعاء معيّن، وِرد خاص…). «سرّية» تُخفي الاسم في التنبيه.</p>
      {ib.items.map((x) => (
        <Card key={x.id} className="p-3 mb-2 flex items-center gap-2">
          <Checkbox checked={!!day[`ib_${x.id}`]} onChange={(v) => patch({ [`ib_${x.id}`]: v })} label={x.title} />
          <p className="flex-1 font-bold">{x.title}{x.secret && <span className="text-xs text-ink/50"> · سرّية</span>}</p>
          {x.time && <span className="text-xs text-ink/50" dir="ltr">{x.time}</span>}
          <DeleteButton label="" onConfirm={() => ib.remove(x.id)} />
        </Card>
      ))}
      <div className="flex gap-2 items-center">
        <Input placeholder="اسم العبادة" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <Input type="time" className="w-28" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} aria-label="وقت التذكير" />
      </div>
      <div className="flex items-center justify-between mt-2">
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={f.secret} onChange={(v) => setF({ ...f, secret: v })} label="سرّية" />سرّية</label>
        <Button style={{ background: ACCENT }} disabled={!f.title.trim()} onClick={() => { ib.add({ ...f, title: f.title.trim() }); setF({ title: '', time: '', secret: false }) }}>إضافة</Button>
      </div>
    </div>
  )
}

const GOALS = ['صيام الاثنين والخميس', 'الورد كل يوم ولو صفحة', 'أذكار الصباح والمساء كل يوم', 'أصل ثلاثة من أهلي', 'صدقة كل يوم']
function Harvest() {
  const [log] = useStore(NS, 'log', {})
  const sad = useSadaqat()
  const rel = useRelatives()
  const [goals, setGoals] = useGoals()
  const days = Array.from({ length: 7 }, (_, i) => addDays(todayISO(), -6 + i))
  const L = days.map((d) => log[d] || {})
  const fasted = L.filter((x) => x.fasted).length
  const pages = L.reduce((a, x) => a + (x.wird || 0), 0)
  const adhkar = L.reduce((a, x) => a + (x.sabah ? 1 : 0) + (x.masa ? 1 : 0), 0)
  const sadaqat = sad.items.filter((x) => x.date >= days[0]).length
  const contacted = rel.items.filter((x) => x.last && x.last >= days[0]).length
  const score = Math.round(((L.filter((x) => x.sabah || x.masa || x.wird || x.fasted).length) / 7) * 100)
  const WD = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']
  return (
    <div>
      <Card className="p-4 text-center">
        <p className="text-sm text-ink/55">أسبوعك</p><p className="text-4xl font-extrabold" style={{ color: ACCENT }} data-testid="harvest-score">{score}٪</p>
        <div className="flex justify-center gap-1.5 mt-2">{days.map((d, i) => <span key={d} className={cx('size-7 rounded-full grid place-items-center text-[11px] font-bold', (L[i].sabah || L[i].masa || L[i].wird || L[i].fasted) ? 'text-white' : 'bg-sand-100 text-ink/40')} style={(L[i].sabah || L[i].masa || L[i].wird || L[i].fasted) ? { background: ACCENT } : undefined}>{WD[new Date(`${d}T12:00`).getDay()]}</span>)}</div>
      </Card>
      {[['صمت', formatCount(fasted, 'day')], ['قرأت', formatCount(pages, 'page')], ['أذكار الصباح والمساء', formatCount(adhkar, 'time')], ['صدقات', `${sadaqat}`], ['تواصلت مع', `${contacted} من قرابتك`]].map(([a, b]) => <div key={a} className="flex justify-between py-2 border-b border-sand-100 text-sm"><span>{a}</span><b>{b}</b></div>)}
      <p className="font-extrabold mt-4 mb-2">هدف الأسبوع القادم</p>
      {GOALS.map((g) => <label key={g} className="flex items-center gap-2 py-1.5 text-sm"><Checkbox checked={goals.includes(g)} onChange={(v) => setGoals(v ? [...goals, g] : goals.filter((x) => x !== g))} label={g} />{g}</label>)}
    </div>
  )
}

function SettingsSec() {
  const [s, set] = useSettings()
  const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
  return (
    <div>
      <Field label="الموقع لحساب المواقيت">
        <label className="flex items-center gap-2 text-sm mb-2"><Checkbox checked={s.useGps} onChange={(v) => set({ useGps: v })} label="استخدم موقعي" />استخدم موقعي (GPS) إن سمحت</label>
        <Select value={s.cityId} onChange={(e) => set({ cityId: e.target.value })}>{CITIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
      </Field>
      <Field label="التنبيهات" hint="تعمل والتطبيق مفتوح فقط (لا يوجد خادم إشعارات). في آيفون: iOS 16.4+ ومن الشاشة الرئيسية.">
        <div className="flex items-center gap-2">
          <Checkbox checked={s.notify} onChange={(v) => set({ notify: v })} label="تفعيل" /><span className="text-sm">تفعيل · أقصى عدد يوميًا</span>
          <Input type="number" min="0" max="12" className="w-20" value={s.maxNotif} onChange={(e) => set({ maxNotif: +e.target.value })} />
          {canNotify() && permission() !== 'granted' && <Button size="sm" variant="soft" onClick={askPermission}>اسمح</Button>}
        </div>
      </Field>
      <Field label="نومي (لا تنبيه وأنا نائم — حتى لو بعد الفجر)">
        <div className="flex gap-2 items-center text-sm">من <Input type="time" value={s.sleepFrom} onChange={(e) => set({ sleepFrom: e.target.value })} /> إلى <Input type="time" value={s.sleepTo} onChange={(e) => set({ sleepTo: e.target.value })} /></div>
      </Field>
      <Field label="دوامي">
        <label className="flex items-center gap-2 text-sm mb-2"><Checkbox checked={s.work} onChange={(v) => set({ work: v })} label="عندي دوام" />عندي دوام <Checkbox checked={s.flexible} onChange={(v) => set({ flexible: v })} label="دوام حر" />دوام حرّ (بدون إيقاف)</label>
        {s.work && <>
          <div className="flex gap-1 flex-wrap mb-2">{WD.map((d, i) => <Chip key={d} active={s.workDays.includes(i)} onClick={() => set({ workDays: s.workDays.includes(i) ? s.workDays.filter((x) => x !== i) : [...s.workDays, i] })}>{d}</Chip>)}</div>
          <div className="flex gap-2 items-center text-sm">من <Input type="time" value={s.workFrom} onChange={(e) => set({ workFrom: e.target.value })} /> إلى <Input type="time" value={s.workTo} onChange={(e) => set({ workTo: e.target.value })} /></div>
        </>}
      </Field>
    </div>
  )
}

const COMPS = { rahim: Rahim, sadaqa: Sadaqa, zakat: Zakat, qibla: Qibla, qiyam: QiyamSection, health: HealthSection, ibadat: Ibadat, harvest: Harvest, settings: SettingsSec }
export default function MoreTab() {
  const [open, setOpen] = useState(null)
  const sec = SECTIONS.find((x) => x.id === open)
  const C = open && COMPS[open]
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {SECTIONS.map((x) => (
          <button key={x.id} onClick={() => setOpen(x.id)} className="text-start"><Card className="p-3 flex items-center gap-2 active:scale-[.98] transition"><span className="grid place-items-center size-9 rounded-xl text-white" style={{ background: ACCENT }}><x.icon size={18} /></span><span className="font-extrabold text-sm">{x.label}</span></Card></button>
        ))}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={sec?.label}>{C && <C />}</Sheet>
    </div>
  )
}
