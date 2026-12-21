import { useState } from 'react'
import { Lock, LockOpen, ScrollText, Users, Landmark, HandHeart, ListOrdered, Printer, ShieldAlert, Plus, KeyRound } from 'lucide-react'
import { Card, Button, Field, Input, Textarea, Select, Chip, DeleteButton, cx } from '../../components/ui.jsx'
import { fmtMoney, fmtDate } from '../../core/format.js'
import { uid } from '../../core/storage.js'
import { ACCENT, useWill, useLock, hashPin, verifyPin, isOpen, remainingOf, toSAR } from './store.js'
import { HEIR_TYPES, computeInheritance, estatePlan } from './faraid.js'

const UNLOCK_KEY = 'rafeqi:huqooq:unlocked' // sessionStorage — ينتهي بإغلاق التبويب
const money = (v) => fmtMoney(v)
const DECL = 'أُقرّ وأنا بكامل قواي العقلية بأن ما سجّلته في هذا الدفتر من حقوق لي وعليّ صحيح، وأن هذه وصيتي، وأوصي أهلي بتقوى الله وأداء ما عليّ من حقوق قبل قسمة التركة.'

function LockGate({ lock, setLock, children }) {
  const [unlocked, setUnlocked] = useState(() => sessionStorage.getItem(UNLOCK_KEY) === '1')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [err, setErr] = useState('')
  if (!lock) {
    return (
      <>
        <Card className="p-4 mb-3 border-violet-100 bg-violet-50/60">
          <p className="font-extrabold flex items-center gap-1.5"><KeyRound size={17} />اقفل الوصية برمز (اختياري)</p>
          <p className="text-xs text-ink/60 mt-1">قفل محلي يمنع الفتح العابر من جهازك فقط — ليس تشفيرًا ولا حماية قانونية، والبيانات تُزامن مع حسابك إن سجّلت دخولك.</p>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Input type="password" inputMode="numeric" placeholder="رمز ٤–٨ أرقام" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} aria-label="الرمز" />
            <Input type="password" inputMode="numeric" placeholder="أعد الرمز" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 8))} aria-label="تأكيد الرمز" />
          </div>
          <Button className="mt-2" style={{ background: ACCENT }} disabled={pin.length < 4 || pin !== pin2} onClick={async () => { setLock(await hashPin(pin)); sessionStorage.setItem(UNLOCK_KEY, '1'); setUnlocked(true); setPin(''); setPin2('') }}><Lock size={15} />فعّل القفل</Button>
        </Card>
        {children(null)}
      </>
    )
  }
  if (!unlocked) {
    return (
      <Card className="p-6 text-center" data-testid="will-locked">
        <div className="mx-auto grid place-items-center size-14 rounded-2xl text-white mb-3" style={{ background: ACCENT }}><Lock size={26} /></div>
        <p className="font-extrabold text-lg">الوصية مقفلة</p>
        <p className="text-sm text-ink/60 mb-3">أدخل الرمز لفتحها</p>
        <form onSubmit={async (e) => { e.preventDefault(); if (await verifyPin(pin, lock)) { sessionStorage.setItem(UNLOCK_KEY, '1'); setUnlocked(true); setErr('') } else setErr('الرمز غير صحيح'); setPin('') }}>
          <Input type="password" inputMode="numeric" className="text-center tracking-[.5em] max-w-48 mx-auto" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} aria-label="رمز الوصية" autoFocus />
          {err && <p className="text-sm text-red-700 mt-2">{err}</p>}
          <Button type="submit" className="mt-3" style={{ background: ACCENT }} disabled={pin.length < 4}><LockOpen size={16} />افتح</Button>
        </form>
        <p className="text-[11px] text-ink/45 mt-4">نسيت الرمز؟ احذف القفل من «الإعدادات ← مسح البيانات» أو استعد نسخة احتياطية — لا يمكن استرجاعه.</p>
      </Card>
    )
  }
  return children(() => { sessionStorage.removeItem(UNLOCK_KEY); setUnlocked(false) })
}

function Section({ icon: Icon, title, children, hint }) {
  return (
    <Card className="p-4 mb-3 print:shadow-none print:border-0 print:break-inside-avoid">
      <p className="font-extrabold flex items-center gap-1.5 mb-1"><Icon size={18} style={{ color: ACCENT }} />{title}</p>
      {hint && <p className="text-xs text-ink/55 mb-2">{hint}</p>}
      {children}
    </Card>
  )
}

function Heirs({ will, setWill }) {
  const types = HEIR_TYPES.filter((t) => !t.sex || t.sex === will.sex)
  const h = will.heirs || {}
  const res = computeInheritance(h)
  const setH = (id, v) => setWill({ heirs: { ...h, [id]: Math.max(0, Math.min(HEIR_TYPES.find((t) => t.id === id).max, v)) } })
  return (
    <div>
      <div className="flex gap-2 mb-2"><Chip active={will.sex === 'm'} onClick={() => setWill({ sex: 'm', heirs: { ...h, husband: 0 } })}>أنا ذكر</Chip><Chip active={will.sex === 'f'} onClick={() => setWill({ sex: 'f', heirs: { ...h, wife: 0 } })}>أنا أنثى</Chip></div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {types.map((t) => (
          <div key={t.id} className="flex items-center gap-1 py-1">
            <span className="flex-1 text-sm">{t.label}</span>
            <button className="size-7 rounded-lg bg-sand-100 font-bold print:hidden" onClick={() => setH(t.id, (h[t.id] || 0) - 1)} aria-label={`إنقاص ${t.label}`}>−</button>
            <span className="w-6 text-center font-extrabold" data-testid={`heir-${t.id}`}>{h[t.id] || 0}</span>
            <button className="size-7 rounded-lg bg-sand-100 font-bold print:hidden" onClick={() => setH(t.id, (h[t.id] || 0) + 1)} aria-label={`زيادة ${t.label}`}>+</button>
          </div>
        ))}
      </div>
      <div className="mt-3" data-testid="faraid-result">
        {!res.ok ? <p className={cx('text-sm', res.contested ? 'text-ember-600 font-bold' : 'text-ink/55')}>{res.error}</p> : (
          <>
            <table className="w-full text-sm"><thead><tr className="text-ink/50 text-xs"><th className="text-start">الوارث</th><th>النصيب</th><th>للفرد</th><th className="text-start">السبب</th></tr></thead>
              <tbody>{res.shares.map((s) => <tr key={s.id} className="border-t border-sand-100"><td className="py-1 font-bold">{HEIR_TYPES.find((t) => t.id === s.id).label}{s.count > 1 ? ` (${s.count})` : ''}</td><td className="text-center" dir="ltr">{s.share.toString()}</td><td className="text-center" dir="ltr">{s.each.toString()}</td><td className="text-xs text-ink/60">{s.basis}</td></tr>)}</tbody></table>
            {res.blocked.length > 0 && <p className="text-xs text-ink/55 mt-2">محجوب: {res.blocked.map((b) => `${HEIR_TYPES.find((t) => t.id === b.id).label} (بـ${b.blockedBy})`).join('، ')}</p>}
            {res.notes.map((n) => <p key={n} className="text-xs text-ember-600 mt-1">• {n}</p>)}
            {!res.unresolved.isZero() && <p className="text-xs text-ember-600 mt-1">باقٍ غير موزَّع: {res.unresolved.toString()}</p>}
          </>
        )}
      </div>
    </div>
  )
}

export default function WillTab({ entries, rates }) {
  const [will, setWill] = useWill()
  const [lock, setLock] = useLock()
  const [asset, setAsset] = useState({ name: '', value: '', where: '' })
  const [beq, setBeq] = useState({ to: '', what: '', amount: '', kind: 'charity' })
  return (
    <LockGate lock={lock} setLock={setLock}>
      {(relock) => {
        const assetsTotal = will.assets.reduce((a, x) => a + (+x.value || 0), 0)
        const byCur = {}
        for (const e of entries) if (isOpen(e) && e.dir === 'borrow' && e.kind !== 'item') byCur[e.currency || 'SAR'] = (byCur[e.currency || 'SAR'] || 0) + remainingOf(e)
        const debts = toSAR(byCur, rates)
        const bequests = will.bequests.reduce((a, x) => a + (+x.amount || 0), 0)
        const plan = estatePlan({ assets: assetsTotal, funeral: +will.funeral || 0, debts, bequests })
        const res = computeInheritance(will.heirs || {})
        return (
          <div>
            <Card className="p-3 mb-3 bg-amber-50 border-amber-200 text-sm flex gap-2"><ShieldAlert size={18} className="text-amber-700 shrink-0 mt-0.5" /><p>هذا سجل يساعد أهلك وورثتك، وحساب المواريث <b>إرشادي للحالات الشائعة وليس فتوى ولا حكمًا قضائيًا</b>. وثّق وصيتك رسميًا لدى الجهة المختصة (المحكمة أو كاتب العدل) وراجع مختصًا في الفرائض.</p></Card>
            <div className="flex gap-2 mb-3 print:hidden">
              <Button variant="soft" size="sm" onClick={() => window.print()}><Printer size={15} />طباعة / PDF</Button>
              {relock && <Button variant="outline" size="sm" onClick={relock}><Lock size={15} />اقفل الآن</Button>}
              {lock && <Button variant="ghost" size="sm" onClick={() => { setLock(null) }}>إزالة القفل</Button>}
            </div>
            <Section icon={ScrollText} title="إقراري" hint="يُحفظ بالتاريخ والساعة.">
              <Textarea rows={4} value={will.declaration} placeholder={DECL} onChange={(e) => setWill({ declaration: e.target.value })} />
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <Button size="sm" style={{ background: ACCENT }} onClick={() => setWill({ declaration: will.declaration || DECL, declaredAt: new Date().toISOString() })}>أُقرّ بهذا</Button>
                {will.declaredAt && <p className="text-xs text-emerald-700 font-bold">✓ أقررت {fmtDate(will.declaredAt, { day: 'numeric', month: 'long', year: 'numeric' })} الساعة {new Date(will.declaredAt).toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' })}</p>}
              </div>
              <Field label="الشاهد على الإقرار (اختياري)"><Input value={will.witness} onChange={(e) => setWill({ witness: e.target.value })} /></Field>
            </Section>
            <Section icon={Users} title="الوصيّ" hint="من يتولى تنفيذ وصيتك، وواحد احتياطي.">
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="اسم الوصي" value={will.executor.name} onChange={(e) => setWill({ executor: { ...will.executor, name: e.target.value } })} />
                <Input placeholder="جواله" dir="ltr" value={will.executor.phone} onChange={(e) => setWill({ executor: { ...will.executor, phone: e.target.value } })} />
                <Input placeholder="الوصي الاحتياطي" value={will.backup.name} onChange={(e) => setWill({ backup: { ...will.backup, name: e.target.value } })} />
                <Input placeholder="جواله" dir="ltr" value={will.backup.phone} onChange={(e) => setWill({ backup: { ...will.backup, phone: e.target.value } })} />
              </div>
              <Field label="وصايا ونصائح للوصي"><Textarea value={will.advice} onChange={(e) => setWill({ advice: e.target.value })} /></Field>
              <p className="text-[11px] text-ink/50 mt-1">حاليًا: اطبع نسخة وسلّمها للوصي.</p>
            </Section>
            <Section icon={Landmark} title="أملاكي" hint="ما تملكه وأين أوراقه.">
              {will.assets.map((a) => <div key={a.id} className="flex items-center gap-2 py-1 border-b border-sand-100 text-sm"><span className="flex-1"><b>{a.name}</b>{a.where ? ` · ${a.where}` : ''}</span><b>{money(+a.value || 0)}</b><DeleteButton label="" className="print:hidden" onConfirm={() => setWill((w) => ({ assets: w.assets.filter((x) => x.id !== a.id) }))} /></div>)}
              <div className="grid grid-cols-[1fr_100px] gap-2 mt-2 print:hidden">
                <Input placeholder="أرض، سيارة، حساب بنكي…" value={asset.name} onChange={(e) => setAsset({ ...asset, name: e.target.value })} />
                <Input type="number" placeholder="القيمة" value={asset.value} onChange={(e) => setAsset({ ...asset, value: e.target.value })} />
                <Input placeholder="مكان الأوراق (اختياري)" value={asset.where} onChange={(e) => setAsset({ ...asset, where: e.target.value })} />
                <Button className="h-11" variant="soft" disabled={!asset.name.trim()} onClick={() => { setWill((w) => ({ assets: [...w.assets, { id: uid(), ...asset }] })); setAsset({ name: '', value: '', where: '' }) }}><Plus size={15} />أضف</Button>
              </div>
              <p className="text-sm mt-2">الإجمالي التقديري: <b>{money(assetsTotal)}</b></p>
            </Section>
            <Section icon={HandHeart} title="الوصايا والصدقات" hint="الوصية لغير الوارث في حدود الثلث، ولا وصية لوارث إلا إذا أجازها الورثة.">
              {will.bequests.map((b) => <div key={b.id} className="flex items-center gap-2 py-1 border-b border-sand-100 text-sm"><span className="flex-1"><b>{b.to}</b> · {b.what}</span>{+b.amount > 0 && <b>{money(+b.amount)}</b>}<DeleteButton label="" className="print:hidden" onConfirm={() => setWill((w) => ({ bequests: w.bequests.filter((x) => x.id !== b.id) }))} /></div>)}
              <div className="grid grid-cols-2 gap-2 mt-2 print:hidden">
                <Select value={beq.kind} onChange={(e) => setBeq({ ...beq, kind: e.target.value })}><option value="charity">صدقة / وقف</option><option value="person">لشخص (غير وارث)</option></Select>
                <Input placeholder="لمن / الجهة" value={beq.to} onChange={(e) => setBeq({ ...beq, to: e.target.value })} />
                <Input placeholder="الوصية (مثل: بئر ماء)" value={beq.what} onChange={(e) => setBeq({ ...beq, what: e.target.value })} />
                <Input type="number" placeholder="المبلغ (ر.س)" value={beq.amount} onChange={(e) => setBeq({ ...beq, amount: e.target.value })} />
              </div>
              <Button className="mt-2 print:hidden" variant="soft" size="sm" disabled={!beq.to.trim()} onClick={() => { setWill((w) => ({ bequests: [...w.bequests, { id: uid(), ...beq }] })); setBeq({ to: '', what: '', amount: '', kind: 'charity' }) }}><Plus size={15} />أضف وصية</Button>
            </Section>
            <Section icon={Users} title="الورثة والميراث" hint="عدّد ورثتك الأحياء ليظهر التوزيع الإرشادي (أصحاب الفروض، العصبة، الحجب، العول والرد). المسائل الخلافية لا تُحسب.">
              <Heirs will={will} setWill={setWill} />
            </Section>
            <Section icon={ListOrdered} title="ترتيب التنفيذ" hint="الترتيب المتفق عليه: تجهيز الميت ← الديون ← الوصية (بحد الثلث) ← قسمة الميراث.">
              <Field label="تقدير تكاليف التجهيز والدفن (ر.س)"><Input type="number" value={will.funeral} onChange={(e) => setWill({ funeral: e.target.value })} /></Field>
              <div className="text-sm space-y-1" data-testid="estate-plan">
                <p>١. الأملاك: <b>{money(plan.assets)}</b> − التجهيز <b>{money(plan.funeral)}</b></p>
                <p>٢. الديون التي عليك من الدفتر (تقريبًا بالريال): <b className="text-red-700">{money(plan.debts)}</b> ← الباقي <b>{money(plan.afterDebts)}</b></p>
                <p>٣. الوصايا: <b>{money(plan.bequests)}</b>{plan.bequestExceeds ? <span className="text-ember-600 font-bold"> — تتجاوز الثلث ({money(plan.third)})، يُنفّذ الثلث فقط إلا بإجازة الورثة</span> : ''}</p>
                <p>٤. للورثة: <b className="text-emerald-700">{money(plan.net)}</b></p>
                {res.ok && plan.net > 0 && <div className="mt-2">{res.shares.map((s) => <p key={s.id} className="text-xs">• {HEIR_TYPES.find((t) => t.id === s.id).label}{s.count > 1 ? ` (لكل واحد ${money(plan.net * s.each.value())})` : ''}: <b>{money(plan.net * s.share.value())}</b></p>)}</div>}
              </div>
            </Section>
          </div>
        )
      }}
    </LockGate>
  )
}
