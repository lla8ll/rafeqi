import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Scale, Plus, ArrowDownLeft, ArrowUpRight, Search, CalendarPlus, Share2, Mic, Gift, BookUser, LayoutDashboard, ScrollText, Check, Package, Wallet, BellRing } from 'lucide-react'
import { Page, Card, Button, Tabs, Chip, Sheet, Field, Input, Textarea, Select, Empty, DeleteButton, DemoBadge, Toast, PhotoPicker, BlobImage, cx } from '../../components/ui.jsx'
import { useNewParam } from '../../core/hooks.js'
import { fmtDate, fmtMoney, todayISO, addDaysISO } from '../../core/format.js'
import { downloadIcs } from '../../core/ics.js'
import { saveBlob, compressImage, uid } from '../../core/storage.js'
import { permission, askPermission, notifyOnce, canNotify } from '../../core/notify.js'
import { speechToTextSupported } from '../agenda/recorder.js'
import { ACCENT, NS, KINDS, kindOf, CUR_LABEL, usePeople, useEntries, useOccasions, useRates, paidOf, remainingOf, schedule, nextDue, isOverdue, isOpen, netByCurrency, toSAR, monthBudget, FILTERS, dueLabel } from './store.js'
import WillTab from './WillTab.jsx'
import RatesPanel, { useAutoRates } from './RatesPanel.jsx'

const money = (v, c = 'SAR') => fmtMoney(Math.abs(v), c)
const netLine = (by) => Object.entries(by).filter(([, v]) => Math.abs(v) > 0.001).map(([c, v]) => `${v >= 0 ? '+' : '−'}${money(v, c)}`).join(' · ') || '٠'

function useReminders(entries, people) {
  useEffect(() => {
    if (permission() !== 'granted') return
    for (const e of entries) {
      const n = nextDue(e)
      if (n && n.due <= todayISO()) notifyOnce(NS, e.id, `${e.dir === 'lend' ? 'لك عند' : 'عليك لـ'} ${people.find((p) => p.id === e.personId)?.name || ''}`, `${n.label}${n.amount ? ` · ${money(n.amount, e.currency)}` : ''} — ${dueLabel(n.due)}`)
    }
  }, [entries, people])
}

function EntrySheet({ open, onClose, people, onSave, onAddPerson, initial }) {
  const blank = { dir: 'lend', kind: 'loan', personId: people[0]?.id || '', newPerson: '', amount: '', currency: 'SAR', date: todayISO(), due: '', note: '', photoId: null, planOn: false, planCount: 3, planStart: addDaysISO(30) }
  const [f, setF] = useState(blank)
  const [listening, setListening] = useState(false)
  useEffect(() => { if (open) setF(initial ? { ...blank, ...initial } : blank) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const voice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const r = new SR(); r.lang = 'ar-SA'; r.interimResults = false
    r.onresult = (ev) => { const t = ev.results[0][0].transcript; const num = t.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/\d+(\.\d+)?/); set({ note: t, ...(num ? { amount: num[0] } : {}) }) }
    r.onend = () => setListening(false); setListening(true); r.start()
  }
  const item = f.kind === 'item'
  const valid = (f.personId || f.newPerson.trim()) && (item ? f.note.trim() : +f.amount > 0)
  const save = () => {
    let personId = f.personId
    if (f.newPerson.trim()) personId = onAddPerson(f.newPerson.trim()).id
    const { newPerson, planOn, planCount, planStart, ...rest } = f // eslint-disable-line no-unused-vars
    onSave({ ...rest, personId, amount: item ? 0 : +f.amount, plan: planOn && !item ? { count: Math.max(2, +planCount || 2), start: planStart } : null, payments: f.payments || [], demo: false })
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل' : 'تسجيل جديد'} footer={<Button className="w-full" style={{ background: ACCENT }} disabled={!valid} onClick={save}>حفظ</Button>}>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <Button type="button" variant={f.dir === 'lend' ? 'primary' : 'outline'} style={f.dir === 'lend' ? { background: '#047857' } : undefined} onClick={() => set({ dir: 'lend' })}><ArrowDownLeft size={17} />لي عند أحد</Button>
        <Button type="button" variant={f.dir === 'borrow' ? 'primary' : 'outline'} style={f.dir === 'borrow' ? { background: '#b91c1c' } : undefined} onClick={() => set({ dir: 'borrow' })}><ArrowUpRight size={17} />عليّ لأحد</Button>
      </div>
      <Field label="النوع"><div className="flex gap-1.5 flex-wrap">{KINDS.map((k) => <Chip key={k.id} type="button" active={f.kind === k.id} onClick={() => set({ kind: k.id })}>{k.emoji} {k.label}</Chip>)}</div></Field>
      <Field label="الشخص">
        <div className="flex gap-2">
          <Select value={f.personId} onChange={(e) => set({ personId: e.target.value, newPerson: '' })}><option value="">— شخص جديد —</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
          {!f.personId && <Input placeholder="الاسم" value={f.newPerson} onChange={(e) => set({ newPerson: e.target.value })} />}
        </div>
      </Field>
      {!item && (
        <div className="grid grid-cols-[1fr_130px] gap-2">
          <Field label="المبلغ"><Input type="number" inputMode="decimal" value={f.amount} onChange={(e) => set({ amount: e.target.value })} /></Field>
          <Field label="العملة"><Select value={f.currency} onChange={(e) => set({ currency: e.target.value })}>{Object.entries(CUR_LABEL).map(([c, l]) => <option key={c} value={c}>{l}</option>)}</Select></Field>
        </div>
      )}
      <Field label={item ? 'وصف الغرض' : 'ملاحظة'}>
        <div className="flex gap-2"><Textarea rows={2} value={f.note} onChange={(e) => set({ note: e.target.value })} />
          {speechToTextSupported() && <Button type="button" variant={listening ? 'ember' : 'soft'} aria-label="تسجيل بالصوت" onClick={voice}><Mic size={17} /></Button>}</div>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="التاريخ"><Input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} /></Field>
        <Field label={item ? 'موعد الإرجاع' : 'موعد السداد'}><Input type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} /></Field>
      </div>
      {!item && (
        <Field label="خطة أقساط شهرية">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.planOn} onChange={(e) => set({ planOn: e.target.checked })} className="size-5 accent-violet-700" />تقسيط</label>
          {f.planOn && <div className="grid grid-cols-2 gap-2 mt-2"><Input type="number" min="2" value={f.planCount} onChange={(e) => set({ planCount: e.target.value })} aria-label="عدد الأقساط" /><Input type="date" value={f.planStart} onChange={(e) => set({ planStart: e.target.value })} aria-label="أول قسط" /></div>}
          {f.planOn && +f.amount > 0 && <p className="text-xs text-ink/55 mt-1">{f.planCount} أقساط × {money(+f.amount / (+f.planCount || 1), f.currency)}</p>}
        </Field>
      )}
      <Field label={item ? 'صورة الغرض عند الإعارة' : 'صورة الإيصال (اختياري)'}>
        <PhotoPicker photoId={f.photoId} onPick={async (file) => { const id = `huqooq-${uid()}`; await saveBlob(id, await compressImage(file)); set({ photoId: id }) }} onClear={() => set({ photoId: null })} />
      </Field>
    </Sheet>
  )
}

function EntryDetail({ e, person, onClose, entries }) {
  const [amt, setAmt] = useState('')
  if (!e) return null
  const sch = schedule(e)
  const rem = remainingOf(e)
  const ics = () => {
    const ev = (sch.length ? sch.filter((s) => !s.paid).map((s) => ({ uid: `hq-${e.id}-${s.n}`, start: s.due, label: `القسط ${s.n}`, amount: s.amount })) : e.due ? [{ uid: `hq-${e.id}`, start: e.due, label: 'موعد السداد', amount: rem }] : [])
      .map((x) => ({ uid: x.uid, allDay: true, start: x.start, title: `${e.dir === 'lend' ? 'لك عند' : 'عليك لـ'} ${person?.name || ''}: ${x.label}`, description: x.amount ? money(x.amount, e.currency) : e.note, alarmsMinutes: [1440 - 540, -540] }))
    if (ev.length) downloadIcs(`rafeqi-dues-${e.id.slice(0, 6)}`, ev)
  }
  return (
    <Sheet open onClose={onClose} title={`${kindOf(e.kind).emoji} ${kindOf(e.kind).label} — ${person?.name || ''}`}>
      <p className={cx('text-2xl font-extrabold', e.dir === 'lend' ? 'text-emerald-700' : 'text-red-700')}>{e.kind === 'item' ? e.note : `${e.dir === 'lend' ? 'لي' : 'عليّ'} ${money(rem, e.currency)}`}</p>
      {e.kind !== 'item' && <p className="text-sm text-ink/60">من أصل {money(e.amount, e.currency)} · مدفوع {money(paidOf(e), e.currency)}</p>}
      {e.note && e.kind !== 'item' && <p className="text-sm mt-1">{e.note}</p>}
      <p className="text-xs text-ink/50 mt-1">سُجّل {fmtDate(e.date, { day: 'numeric', month: 'long', year: 'numeric' })}{e.due ? ` · الموعد ${fmtDate(e.due, { day: 'numeric', month: 'long' })}` : ''}</p>
      <div className="flex gap-3 mt-3">
        {e.photoId && <div><p className="text-xs text-ink/50 mb-1">{e.kind === 'item' ? 'عند الإعارة' : 'الإيصال'}</p><BlobImage id={e.photoId} className="size-24 rounded-xl object-cover" /></div>}
        {e.returnPhotoId && <div><p className="text-xs text-ink/50 mb-1">عند الإرجاع</p><BlobImage id={e.returnPhotoId} className="size-24 rounded-xl object-cover" /></div>}
      </div>
      {sch.length > 0 && (
        <Card className="p-3 mt-3"><p className="font-bold mb-1">الأقساط</p>
          {sch.map((s) => <div key={s.n} className="flex justify-between text-sm py-1 border-t border-sand-100"><span>{s.paid ? '✅' : s.due < todayISO() ? '🔴' : '⚪'} القسط {s.n} · {fmtDate(s.due, { day: 'numeric', month: 'short' })}</span><b>{money(s.amount, e.currency)}</b></div>)}
        </Card>
      )}
      {isOpen(e) && e.kind !== 'item' && (
        <div className="flex gap-2 mt-3">
          <Input type="number" inputMode="decimal" placeholder={`دفعة (${CUR_LABEL[e.currency]})`} value={amt} onChange={(ev) => setAmt(ev.target.value)} />
          <Button className="h-11" style={{ background: ACCENT }} disabled={!(+amt > 0)} onClick={() => { entries.update(e.id, { payments: [...(e.payments || []), { id: uid(), date: todayISO(), amount: +amt }] }); setAmt('') }}>سجّل دفعة</Button>
        </div>
      )}
      {(e.payments || []).length > 0 && <div className="mt-2">{e.payments.map((p) => <p key={p.id} className="text-xs text-ink/60">• {fmtDate(p.date, { day: 'numeric', month: 'short' })}: {money(p.amount, e.currency)}</p>)}</div>}
      {e.kind === 'item' && !e.returnedAt && (
        <div className="mt-3"><p className="text-sm font-bold mb-1">رجع الغرض؟ صوّره عند الإرجاع:</p>
          <PhotoPicker photoId={null} onPick={async (file) => { const id = `huqooq-${uid()}`; await saveBlob(id, await compressImage(file)); entries.update(e.id, { returnPhotoId: id, returnedAt: todayISO() }) }} onClear={() => {}} />
          <Button size="sm" variant="soft" className="mt-2" onClick={() => entries.update(e.id, { returnedAt: todayISO() })}><Check size={15} />رجع بدون صورة</Button>
        </div>
      )}
      <div className="flex gap-2 mt-4 flex-wrap">
        <Button size="sm" variant="soft" onClick={ics}><CalendarPlus size={15} />تذكير بالتقويم</Button>
        <Button size="sm" variant="outline" onClick={() => entries.update(e.id, { closed: !e.closed })}>{e.closed ? 'إعادة فتح' : 'إغلاق (تمت التسوية)'}</Button>
        <DeleteButton onConfirm={() => { entries.remove(e.id); onClose() }} />
      </div>
    </Sheet>
  )
}

function statementText(person, list) {
  const lines = [`كشف حساب — ${person.name}`, `بتاريخ ${fmtDate(todayISO(), { day: 'numeric', month: 'long', year: 'numeric' })}`, '']
  for (const e of list) lines.push(`• ${fmtDate(e.date, { day: 'numeric', month: 'short' })} ${kindOf(e.kind).label}: ${e.kind === 'item' ? e.note + (e.returnedAt ? ' (أُرجع)' : ' (لم يُرجع)') : `${e.dir === 'lend' ? 'لي' : 'عليّ'} ${money(e.amount, e.currency)} · مدفوع ${money(paidOf(e), e.currency)} · باقي ${money(remainingOf(e), e.currency)}`}`)
  lines.push('', `الصافي: ${netLine(netByCurrency(list))} (+ لي، − عليّ)`, '— من تطبيق «رفيقي»')
  return lines.join('\n')
}

function PersonSheet({ person, entries, onClose, onOpen }) {
  if (!person) return null
  const list = entries.filter((e) => e.personId === person.id)
  const text = statementText(person, list)
  const share = async () => { if (navigator.share) { try { await navigator.share({ title: 'كشف حساب', text }) } catch { /* cancelled */ } } else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank') }
  return (
    <Sheet open onClose={onClose} title={person.name}>
      <p className="text-sm text-ink/60">الصافي</p>
      <p className="text-xl font-extrabold" data-testid="person-net">{netLine(netByCurrency(list))}</p>
      <div className="mt-3 space-y-2">{list.map((e) => <EntryRow key={e.id} e={e} person={person} onClick={() => onOpen(e)} />)}</div>
      <pre className="mt-3 text-xs whitespace-pre-wrap bg-sand-100 rounded-xl p-3 font-sans">{text}</pre>
      <div className="flex gap-2 mt-2">
        <Button style={{ background: '#16a34a' }} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')}><Share2 size={16} />واتساب</Button>
        <Button variant="soft" onClick={share}>مشاركة</Button>
      </div>
    </Sheet>
  )
}

function EntryRow({ e, person, onClick }) {
  const n = nextDue(e)
  return (
    <button onClick={onClick} className="w-full text-start">
      <Card className="p-3 flex items-center gap-3">
        <span className={cx('grid place-items-center size-10 rounded-xl text-lg', e.dir === 'lend' ? 'bg-emerald-50' : 'bg-red-50')}>{kindOf(e.kind).emoji}</span>
        <div className="flex-1 min-w-0">
          <p className="font-extrabold truncate">{person?.name || '—'} <DemoBadge show={e.demo} /></p>
          <p className="text-xs text-ink/55 truncate">{e.note || kindOf(e.kind).label}{n ? ` · ${n.label} ${dueLabel(n.due)}` : ''}</p>
        </div>
        <div className="text-end">
          {e.kind === 'item' ? <p className="text-sm font-bold">{e.returnedAt ? 'أُرجع' : (e.dir === 'lend' ? 'عنده' : 'عندي')}</p>
            : <p className={cx('font-extrabold', e.dir === 'lend' ? 'text-emerald-700' : 'text-red-700')}>{money(remainingOf(e), e.currency)}</p>}
          {isOverdue(e) && <span className="text-[10px] font-bold rounded-full bg-red-100 text-red-700 px-1.5">متأخر</span>}
          {!isOpen(e) && <span className="text-[10px] font-bold rounded-full bg-sand-200 px-1.5">مغلق</span>}
        </div>
      </Card>
    </button>
  )
}

function Summary({ entries, people, rates, openEntry, onNew }) {
  const open = entries.filter(isOpen)
  const lend = netByCurrency(open.filter((e) => e.dir === 'lend'))
  const borrow = netByCurrency(open.filter((e) => e.dir === 'borrow'))
  const totalSAR = toSAR(netByCurrency(open), rates)
  const b = monthBudget(entries)
  const upcoming = open.map((e) => ({ e, n: nextDue(e) })).filter((x) => x.n).sort((a, z) => a.n.due.localeCompare(z.n.due)).slice(0, 5)
  const [rOpen, setROpen] = useState(false)
  return (
    <div className="space-y-3">
      <Card className="p-4 text-white" style={{ background: 'linear-gradient(135deg,#4c1d95,#7c3aed)' }}>
        <p className="text-sm text-white/75">الإجمالي (تقريبي بالريال)</p>
        <p className="text-3xl font-extrabold" data-testid="dues-total">{totalSAR >= 0 ? '+' : '−'}{money(totalSAR)}</p>
        <div className="grid grid-cols-2 gap-2 mt-3 text-sm">
          <div className="rounded-xl bg-white/10 p-2"><p className="text-white/70 text-xs">لي</p><p className="font-bold">{netLine(lend)}</p></div>
          <div className="rounded-xl bg-white/10 p-2"><p className="text-white/70 text-xs">عليّ</p><p className="font-bold">{netLine(borrow)}</p></div>
        </div>
        <button className="text-[11px] text-white/70 underline mt-2" onClick={() => setROpen(true)}>أسعار الصرف (حدّثها أو عدّلها)</button>
      </Card>
      <div className="grid grid-cols-2 gap-2">
        <Button style={{ background: '#047857' }} onClick={() => onNew('lend')}><ArrowDownLeft size={17} />لي عند أحد</Button>
        <Button style={{ background: '#b91c1c' }} onClick={() => onNew('borrow')}><ArrowUpRight size={17} />عليّ لأحد</Button>
      </div>
      <Card className="p-3"><p className="font-extrabold flex items-center gap-1.5"><Wallet size={17} />ميزانية السداد لهذا الشهر</p><p className="text-sm mt-1">عليّ أسدّد: <b className="text-red-700">{money(b.mine)}</b> · يُفترض يوصلني: <b className="text-emerald-700">{money(b.owed)}</b></p><p className="text-[11px] text-ink/50">بعملة كل دين (الأرقام بالريال إذا كانت كلها ريال).</p></Card>
      <h3 className="font-extrabold">المواعيد القريبة</h3>
      {!upcoming.length && <p className="text-sm text-ink/55">لا مواعيد.</p>}
      {upcoming.map(({ e }) => <EntryRow key={e.id} e={e} person={people.find((p) => p.id === e.personId)} onClick={() => openEntry(e)} />)}
      <Sheet open={rOpen} onClose={() => setROpen(false)} title="أسعار الصرف مقابل الريال">
        <RatesPanel />
      </Sheet>
    </div>
  )
}

function Ledger({ entries, people, rates, openEntry, openPerson }) {
  const [flt, setFlt] = useState('open')
  const [q, setQ] = useState('')
  const f = FILTERS.find((x) => x.id === flt)
  const list = entries.filter(f.test).filter((e) => !q || `${people.find((p) => p.id === e.personId)?.name} ${e.note}`.includes(q))
  return (
    <div>
      <div className="relative mb-2"><Search size={17} className="absolute top-3 start-3 text-ink/40" /><Input className="ps-9" placeholder="ابحث بالاسم أو الغرض أو الملاحظة" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3">{FILTERS.map((x) => <Chip key={x.id} active={flt === x.id} onClick={() => setFlt(x.id)}>{x.label} <span className="opacity-60">{entries.filter(x.test).length}</span></Chip>)}</div>
      <h3 className="font-extrabold mb-2 flex items-center gap-1.5"><BookUser size={17} />الأشخاص</h3>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 mb-2">
        {people.map((p) => { const by = netByCurrency(entries.filter((e) => e.personId === p.id)); const s = toSAR(by, rates); return (
          <button key={p.id} onClick={() => openPerson(p)} className="shrink-0 w-20 text-center">
            <span className={cx('mx-auto grid place-items-center size-12 rounded-full text-lg font-extrabold', s > 0 ? 'bg-emerald-100 text-emerald-800' : s < 0 ? 'bg-red-100 text-red-800' : 'bg-sand-100')}>{p.name.charAt(0)}</span>
            <p className="text-xs font-bold truncate mt-1">{p.name.replace(' (تجريبي)', '')}</p>
            <p className={cx('text-[10px]', s > 0 ? 'text-emerald-700' : s < 0 ? 'text-red-700' : 'text-ink/40')}>{Math.abs(s) > 0.001 ? `${s > 0 ? '+' : '−'}${Math.round(Math.abs(s))}` : '✓'}</p>
          </button>) })}
      </div>
      <div className="space-y-2">{list.map((e) => <EntryRow key={e.id} e={e} person={people.find((p) => p.id === e.personId)} onClick={() => openEntry(e)} />)}</div>
      {!list.length && <Empty icon={Package} title="لا شيء هنا" />}
    </div>
  )
}

function Occasions() {
  const occ = useOccasions()
  const [f, setF] = useState({ dir: 'given', person: '', occasion: 'زواج', what: '', amount: '', date: todayISO() })
  const OCC = ['زواج', 'مولود', 'تخرّج', 'منزل جديد', 'عيد', 'نجاح', 'أخرى']
  return (
    <div>
      <Card className="p-3 mb-3">
        <div className="grid grid-cols-2 gap-2 mb-2"><Chip active={f.dir === 'given'} onClick={() => setF({ ...f, dir: 'given' })}>🎁 قدّمت</Chip><Chip active={f.dir === 'received'} onClick={() => setF({ ...f, dir: 'received' })}>💝 وصلني</Chip></div>
        <div className="flex gap-1.5 flex-wrap mb-2">{OCC.map((o) => <Chip key={o} active={f.occasion === o} onClick={() => setF({ ...f, occasion: o })}>{o}</Chip>)}</div>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="لمن / من مين" value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })} />
          <Input placeholder="الهدية (مبلغ، ذهب، …)" value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} />
          <Input type="number" placeholder="القيمة (ر.س)" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </div>
        <Button className="w-full mt-2" style={{ background: ACCENT }} disabled={!f.person.trim()} onClick={() => { occ.add({ ...f, amount: +f.amount || 0 }); setF({ ...f, person: '', what: '', amount: '' }) }}>سجّل</Button>
      </Card>
      {occ.items.map((o) => (
        <Card key={o.id} className="p-3 mb-2 flex items-center gap-2">
          <span className="text-xl">{o.dir === 'given' ? '🎁' : '💝'}</span>
          <div className="flex-1"><p className="font-bold">{o.person} <DemoBadge show={o.demo} /></p><p className="text-xs text-ink/55">{o.occasion} · {o.what || '—'}{o.amount ? ` · ${money(o.amount)}` : ''} · {fmtDate(o.date, { day: 'numeric', month: 'short', year: 'numeric' })}</p></div>
          <DeleteButton label="" onConfirm={() => occ.remove(o.id)} />
        </Card>
      ))}
      <p className="text-[11px] text-ink/50">سجّل ما قدّمته وما وصلك حتى تردّ الجميل في وقته.</p>
    </div>
  )
}

export default function HuqooqPage({ module }) {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'summary'
  const entries = useEntries()
  const people = usePeople()
  const [rates] = useRates()
  useAutoRates()
  const [newOpen, setNewOpen] = useNewParam()
  const [preset, setPreset] = useState(null)
  const [detail, setDetail] = useState(null)
  const [person, setPerson] = useState(null)
  const [toast, setToast] = useState('')
  useReminders(entries.items, people.items)
  const live = detail && entries.items.find((e) => e.id === detail.id)
  const onNew = (dir) => { setPreset({ dir }); setNewOpen(true) }
  return (
    <Page title={module.title} subtitle="ما لك وما عليك · الأمانات · الوصية" icon={Scale} accent={ACCENT}
      actions={<>
        {canNotify() && permission() !== 'granted' && <Button size="sm" variant="soft" onClick={askPermission} aria-label="تفعيل التنبيهات"><BellRing size={15} /></Button>}
        <Button size="sm" style={{ background: ACCENT }} onClick={() => onNew('lend')}><Plus size={16} />تسجيل</Button>
      </>}>
      <Tabs value={tab} onChange={(t) => setParams({ tab: t })} tabs={[
        { id: 'summary', label: 'الملخص', icon: LayoutDashboard }, { id: 'ledger', label: 'الدفتر', icon: BookUser, count: entries.items.filter(isOpen).length },
        { id: 'occasions', label: 'المناسبات', icon: Gift }, { id: 'will', label: 'الوصية', icon: ScrollText },
      ]} />
      {tab === 'summary' && <Summary entries={entries.items} people={people.items} rates={rates} openEntry={setDetail} onNew={onNew} />}
      {tab === 'ledger' && <Ledger entries={entries.items} people={people.items} rates={rates} openEntry={setDetail} openPerson={setPerson} />}
      {tab === 'occasions' && <Occasions />}
      {tab === 'will' && <WillTab entries={entries.items} rates={rates} />}
      <EntrySheet open={newOpen} onClose={() => { setNewOpen(false); setPreset(null) }} people={people.items} initial={preset} onAddPerson={(name) => people.add({ name })} onSave={(v) => { entries.add(v); setToast('تم الحفظ ✓') }} />
      {live && <EntryDetail e={live} person={people.items.find((p) => p.id === live.personId)} entries={entries} onClose={() => setDetail(null)} />}
      {person && !live && <PersonSheet person={person} entries={entries.items} onClose={() => setPerson(null)} onOpen={setDetail} />}
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function HuqooqWidget() {
  const entries = useEntries()
  const people = usePeople()
  const [rates] = useRates()
  const nav = useNavigate()
  const open = entries.items.filter(isOpen)
  const total = useMemo(() => toSAR(netByCurrency(open), rates), [open, rates])
  const late = open.filter(isOverdue)
  if (!open.length) return null
  return (
    <button className="w-full text-start" onClick={() => nav('/dues')}>
      <Card className="p-3 border-violet-100 bg-gradient-to-l from-violet-50 to-white">
        <p className="font-extrabold flex items-center gap-1.5"><Scale size={18} style={{ color: ACCENT }} />حقوقي: {total >= 0 ? 'لك' : 'عليك'} {money(total)} تقريبًا</p>
        <p className="text-xs text-ink/60 mt-0.5">{open.length} مفتوح{late.length ? ` · ${late.length} متأخر (${people.items.find((p) => p.id === late[0].personId)?.name || ''})` : ''}</p>
      </Card>
    </button>
  )
}
