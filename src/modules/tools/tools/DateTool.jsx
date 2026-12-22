import { useMemo, useState } from 'react'
import { ChevronRight, ChevronLeft, Copy } from 'lucide-react'
import { Button, Field, Input, Select, cx } from '../../../components/ui.jsx'
import { todayISO, fmtDate } from '../../../core/format.js'
import {
  gregorianToHijri, hijriToGregorian, hijriMonthDays, shiftHijriMonth, HIJRI_MONTHS,
} from '../logic.js'
import { LocalNote, ErrorBox, ToolCard, copyText } from './shared.jsx'

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

export default function DateTool({ notify }) {
  const today = todayISO()
  const [iso, setIso] = useState(today) // التاريخ الميلادي المختار (مصدر الحقيقة)
  const todayHijri = useMemo(() => gregorianToHijri(today), [today])
  const [view, setView] = useState(() => ({ y: todayHijri.y, m: todayHijri.m })) // شهر التقويم المعروض
  const [error, setError] = useState('')

  const hijri = gregorianToHijri(iso)
  const days = useMemo(() => hijriMonthDays(view.y, view.m), [view])

  const pickGregorian = (value) => {
    setError('')
    if (!value) return
    const h = gregorianToHijri(value)
    if (!h) { setError('تاريخ ميلادي غير صالح'); return }
    setIso(value)
    setView({ y: h.y, m: h.m })
  }

  const pickHijri = (patch) => {
    if (!hijri) return
    const next = { y: hijri.y, m: hijri.m, d: hijri.d, ...patch }
    const res = hijriToGregorian(next.y, next.m, next.d)
    if (res.error) { setError(res.error); return }
    setError(res.clamped ? `هذا الشهر ${res.hijri.d} يومًا فقط — عُرض آخر يوم فيه` : '')
    setIso(res.iso)
    setView({ y: res.hijri.y, m: res.hijri.m })
  }

  const copyBoth = async () => {
    if (!hijri) return
    const text = `${fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} — الموافق ${hijri.label}`
    notify(await copyText(text) ? 'نُسخ التاريخان' : 'تعذّر النسخ — انسخه يدويًا')
  }

  return (
    <div>
      <LocalNote>التحويل بتقويم أم القرى ويتم على جهازك — لا يُحفظ أي تاريخ تختاره.</LocalNote>
      <ErrorBox message={error} />
      <ToolCard>
        <div className="text-center py-1">
          <p className="text-xl font-extrabold text-maroon-700">{hijri?.label}</p>
          <p className="text-sm text-ink/70 mt-0.5">
            {fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
          <div className="flex justify-center gap-2 mt-3">
            <Button size="sm" variant="soft" onClick={() => pickGregorian(today)}>اليوم</Button>
            <Button size="sm" variant="ghost" onClick={copyBoth}><Copy size={15} />نسخ التاريخين</Button>
          </div>
        </div>
      </ToolCard>

      <ToolCard>
        <Field label="من ميلادي">
          <Input type="date" aria-label="التاريخ الميلادي" value={iso}
            onChange={(e) => pickGregorian(e.target.value)} />
        </Field>
        <p className="text-sm font-bold mb-1 text-ink/80">من هجري</p>
        <div className="grid grid-cols-3 gap-2">
          <Field label="اليوم">
            <Select aria-label="اليوم الهجري" value={hijri?.d ?? 1}
              onChange={(e) => pickHijri({ d: Number(e.target.value) })}>
              {Array.from({ length: 30 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
            </Select>
          </Field>
          <Field label="الشهر">
            <Select aria-label="الشهر الهجري" value={hijri?.m ?? 1}
              onChange={(e) => pickHijri({ m: Number(e.target.value) })}>
              {HIJRI_MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
            </Select>
          </Field>
          <Field label="السنة">
            <Input type="number" inputMode="numeric" min="1" max="2000" aria-label="السنة الهجرية"
              value={hijri?.y ?? ''} key={hijri?.y}
              onBlur={(e) => pickHijri({ y: Number(e.target.value) })}
              onKeyDown={(e) => { if (e.key === 'Enter') pickHijri({ y: Number(e.target.value) }) }} />
          </Field>
        </div>
      </ToolCard>

      <ToolCard>
        <div className="flex items-center justify-between mb-2">
          {/* في RTL: السابق يمينًا والتالي يسارًا */}
          <button type="button" aria-label="الشهر الهجري السابق"
            className="grid place-items-center size-9 rounded-full hover:bg-sand-200"
            onClick={() => setView((v) => shiftHijriMonth(v.y, v.m, -1))}><ChevronRight size={20} /></button>
          <p className="font-extrabold">{HIJRI_MONTHS[view.m - 1]} {view.y} هـ</p>
          <button type="button" aria-label="الشهر الهجري التالي"
            className="grid place-items-center size-9 rounded-full hover:bg-sand-200"
            onClick={() => setView((v) => shiftHijriMonth(v.y, v.m, 1))}><ChevronLeft size={20} /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={`تقويم ${HIJRI_MONTHS[view.m - 1]} ${view.y} هجري`}>
          {WEEKDAYS.map((d) => (
            <span key={d} className="text-[11px] font-bold text-ink/50 py-1">{d.slice(0, 3) === 'الأ' ? d : d.slice(0, 4)}</span>
          ))}
          {days.length > 0 && Array.from({ length: days[0].weekday }, (_, i) => <span key={`pad-${i}`} />)}
          {days.map((d) => {
            const isToday = d.iso === today
            const isSelected = d.iso === iso
            return (
              <button key={d.iso} type="button" onClick={() => pickGregorian(d.iso)}
                aria-label={`${d.hijriDay} ${HIJRI_MONTHS[view.m - 1]} ${view.y} هجري، الموافق ${d.iso}`}
                aria-pressed={isSelected}
                className={cx(
                  'rounded-xl py-1.5 leading-tight transition active:scale-95',
                  isSelected ? 'bg-maroon-700 text-white' : isToday ? 'bg-ember-100 text-ember-600' : 'hover:bg-sand-100',
                )}>
                <span className="block font-extrabold">{d.hijriDay}</span>
                <span className={cx('block text-[10px]', isSelected ? 'text-white/80' : 'text-ink/45')}>
                  {d.gregDay}/{d.gregMonth}
                </span>
              </button>
            )
          })}
        </div>
        <p className="text-xs text-ink/50 mt-2 text-center">الرقم الكبير هجري، والصغير تحته ميلادي (يوم/شهر). اضغط أي يوم لتحويله.</p>
      </ToolCard>
    </div>
  )
}
