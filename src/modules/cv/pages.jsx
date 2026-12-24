import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { FileUser, Rocket, Target, Briefcase, Eye, Printer, Plus, Pencil, Languages, ChevronLeft, Check, Sparkles, KeyRound } from 'lucide-react'
import { Page, Card, Button, IconButton, Empty, Sheet, Field, Input, Textarea, Select, Chip, DeleteButton, DemoBadge, Toast, Checkbox, cx } from '../../components/ui.jsx'
import { useNewParam } from '../../core/hooks.js'
import { uid } from '../../core/storage.js'
import { fmtShortDate, todayISO } from '../../core/format.js'
import { useCv, useApplications, STATUSES, t, progress, bl, emptyCv } from './store.js'
import { analyze, tailor } from './match.js'
import { aiEnabled, rewriteAbout } from './ai.js'
import CvDocument from './CvDocument.jsx'

function LangSwitch({ lang, setLang }) {
  return (
    <div className="flex gap-1 p-1 bg-sand-100 rounded-xl">
      {[['ar', 'العربية'], ['en', 'English']].map(([k, v]) => (
        <button key={k} onClick={() => setLang(k)} className={cx('px-3 h-8 rounded-lg text-sm font-bold', lang === k ? 'bg-white text-maroon-700 shadow-sm' : 'text-ink/60')}>{v}</button>
      ))}
    </div>
  )
}

/** حقل ثنائي اللغة: يحرر اللغة الحالية فقط */
function BiInput({ value, onChange, lang, area, ...p }) {
  const v = value || bl()
  const C = area ? Textarea : Input
  return <C dir={lang === 'ar' ? 'rtl' : 'ltr'} value={v[lang] || ''} onChange={(e) => onChange({ ...v, [lang]: e.target.value })} {...p} />
}

export function CvHub() {
  const [cv] = useCv()
  const apps = useApplications()
  const nav = useNavigate()
  const pct = progress(cv)
  const active = apps.items.filter((a) => !['rejected', 'offer'].includes(a.status)).length
  return (
    <Page title="سيرتي" subtitle="سيرة ذاتية احترافية بلغتين" icon={FileUser} accent="#2563eb" back="/">
      <Card className="p-4 mb-3 bg-gradient-to-l from-ink to-maroon-900 text-white border-0">
        <div className="flex items-center gap-4">
          <div className="relative size-16 shrink-0">
            <svg viewBox="0 0 36 36" className="size-16 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgb(255 255 255 / .15)" strokeWidth="4" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="#fb9435" strokeWidth="4" strokeDasharray={`${pct * 0.974} 100`} strokeLinecap="round" /></svg>
            <span className="absolute inset-0 grid place-items-center font-extrabold">{pct}%</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs opacity-75">فرصتك القادمة تبدأ هنا</p>
            <p className="font-extrabold text-lg truncate">أهلًا {t(cv.name, 'ar') || 'بك'} <DemoBadge show={cv.demo} /></p>
            <p className="text-xs opacity-75">{pct < 100 ? 'كمّل ملفك لترفع فرصك' : 'ملفك مكتمل ✓'}</p>
          </div>
        </div>
      </Card>
      <button className="w-full text-start mb-3" onClick={() => nav('/cv/wizard')}>
        <Card className="p-4 flex items-center gap-3 bg-gradient-to-l from-blue-600 to-indigo-600 text-white border-0">
          <span className="grid place-items-center size-11 rounded-xl bg-white/15"><Rocket size={22} /></span>
          <div className="flex-1"><p className="font-extrabold">ابدأ سيرتك في ٥ دقائق</p><p className="text-xs opacity-85">أسئلة بسيطة خطوة بخطوة — بالعربي والإنجليزي</p></div>
          <ChevronLeft size={20} />
        </Card>
      </button>
      <div className="grid grid-cols-3 gap-3">
        {[
          { to: '/cv/preview', icon: Eye, label: 'عرض و PDF', c: '#7a1f2b' },
          { to: '/cv/tailor', icon: Target, label: 'مفصّلة لوظيفة', c: '#f2711c' },
          { to: '/cv/applications', icon: Briefcase, label: `التقديمات (${active})`, c: '#0f766e' },
        ].map((x) => (
          <Link key={x.to} to={x.to}><Card className="p-3 flex flex-col items-center gap-2 text-center h-full active:scale-95 transition">
            <span className="grid place-items-center size-11 rounded-xl text-white" style={{ background: x.c }}><x.icon size={21} /></span>
            <span className="text-xs font-extrabold">{x.label}</span>
          </Card></Link>
        ))}
      </div>
      <div className="mt-4"><CvDocument cv={cv} lang="ar" /></div>
    </Page>
  )
}

const STEPS = ['الأساسيات', 'نبذة', 'الخبرات', 'التعليم', 'الشهادات والمهارات']

function ItemsEditor({ items, onChange, lang, fields, addLabel, blank }) {
  const [open, setOpen] = useState(null)
  return (
    <div className="space-y-2">
      {items.map((it) => (
        <Card key={it.id} className="p-3">
          {open === it.id ? (
            <div>
              {fields.map((f) => (
                <Field key={f.k} label={f.label}>
                  {f.bi ? <BiInput lang={lang} area={f.area} rows={4} value={it[f.k]} onChange={(v) => onChange(items.map((x) => (x.id === it.id ? { ...x, [f.k]: v } : x)))} placeholder={f.ph?.[lang]} />
                    : f.check ? <label className="flex items-center gap-2 text-sm"><Checkbox checked={!!it[f.k]} onChange={(v) => onChange(items.map((x) => (x.id === it.id ? { ...x, [f.k]: v } : x)))} label={f.label} />{f.label}</label>
                    : <Input type={f.type || 'text'} dir="ltr" value={it[f.k] || ''} onChange={(e) => onChange(items.map((x) => (x.id === it.id ? { ...x, [f.k]: e.target.value } : x)))} placeholder={f.ph} />}
                </Field>
              ))}
              <div className="flex justify-between"><Button size="sm" onClick={() => setOpen(null)}><Check size={15} />تم</Button><DeleteButton onConfirm={() => onChange(items.filter((x) => x.id !== it.id))} /></div>
            </div>
          ) : (
            <button className="w-full flex items-center gap-2 text-start" onClick={() => setOpen(it.id)}>
              <span className="flex-1 font-bold truncate">{t(it[fields[0].k], lang) || '(بدون عنوان)'} <span className="text-ink/50 font-normal">{t(it[fields[1].k], lang)}</span></span>
              <Pencil size={15} className="text-ink/40" />
            </button>
          )}
        </Card>
      ))}
      <Button variant="soft" className="w-full" onClick={() => { const n = { id: uid(), ...blank() }; onChange([...items, n]); setOpen(n.id) }}><Plus size={17} />{addLabel}</Button>
    </div>
  )
}

export function CvWizard() {
  const [cv, setCv] = useCv()
  const [params, setParams] = useSearchParams()
  const step = Math.min(Math.max(+(params.get('step') || 1), 1), 5)
  const [lang, setLang] = useState('ar')
  const nav = useNavigate()
  const set = (patch) => setCv((c) => ({ ...emptyCv(), ...c, ...patch, demo: false }))
  const go = (s) => setParams({ step: String(s) }, { replace: true })
  return (
    <Page title="بناء السيرة" subtitle={`الخطوة ${step} من ٥ · ${STEPS[step - 1]}`} back="/cv" actions={<LangSwitch lang={lang} setLang={setLang} />}>
      <div className="flex gap-1 mb-4">{STEPS.map((s, i) => <button key={s} aria-label={s} onClick={() => go(i + 1)} className={cx('h-1.5 flex-1 rounded-full', i < step ? 'bg-maroon-700' : 'bg-sand-200')} />)}</div>
      <p className="text-xs text-ink/55 mb-3 flex items-center gap-1"><Languages size={14} />تكتب الآن بـ{lang === 'ar' ? 'العربية' : 'الإنجليزية'} — بدّل اللغة من الأعلى لتعبئة النسخة الثانية.</p>
      {step === 1 && (<>
        <Field label={lang === 'ar' ? 'اسمك الكامل' : 'Full name'}><BiInput lang={lang} value={cv.name} onChange={(name) => set({ name })} /></Field>
        <Field label={lang === 'ar' ? 'المسمى الوظيفي' : 'Job title'}><BiInput lang={lang} value={cv.title} onChange={(title) => set({ title })} placeholder={lang === 'ar' ? 'مثال: محاسب' : 'e.g. Accountant'} /></Field>
        <Field label={lang === 'ar' ? 'المدينة' : 'City'}><BiInput lang={lang} value={cv.city} onChange={(city) => set({ city })} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="البريد / Email"><Input type="email" dir="ltr" value={cv.email} onChange={(e) => set({ email: e.target.value })} /></Field>
          <Field label="الجوال / Phone"><Input type="tel" dir="ltr" value={cv.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        </div>
        <Field label="LinkedIn"><Input dir="ltr" value={cv.linkedin} onChange={(e) => set({ linkedin: e.target.value })} /></Field>
      </>)}
      {step === 2 && <Field label={lang === 'ar' ? 'نبذة عنك (٣–٤ أسطر)' : 'Summary (3–4 lines)'} hint="من أنت؟ كم سنة خبرة؟ وش أبرز إنجاز؟"><BiInput lang={lang} area rows={7} value={cv.about} onChange={(about) => set({ about })} /></Field>}
      {step === 3 && <ItemsEditor lang={lang} items={cv.experience} onChange={(experience) => set({ experience })} addLabel="أضف خبرة"
        blank={() => ({ role: bl(), company: bl(), start: '', end: '', current: false, details: bl() })}
        fields={[{ k: 'role', label: 'المسمى', bi: true }, { k: 'company', label: 'الجهة', bi: true }, { k: 'start', label: 'من', type: 'month' }, { k: 'end', label: 'إلى', type: 'month' }, { k: 'current', label: 'أعمل هنا حاليًا', check: true }, { k: 'details', label: 'المهام والإنجازات (كل إنجاز في سطر)', bi: true, area: true }]} />}
      {step === 4 && <ItemsEditor lang={lang} items={cv.education} onChange={(education) => set({ education })} addLabel="أضف مؤهلًا"
        blank={() => ({ degree: bl(), school: bl(), year: '' })}
        fields={[{ k: 'degree', label: 'المؤهل', bi: true }, { k: 'school', label: 'الجامعة / المعهد', bi: true }, { k: 'year', label: 'سنة التخرج', ph: '2020' }]} />}
      {step === 5 && (<>
        <ItemsEditor lang={lang} items={cv.certificates} onChange={(certificates) => set({ certificates })} addLabel="أضف شهادة أو دورة"
          blank={() => ({ name: bl(), issuer: bl(), year: '' })}
          fields={[{ k: 'name', label: 'الشهادة', bi: true }, { k: 'issuer', label: 'الجهة المانحة', bi: true }, { k: 'year', label: 'السنة', ph: '2023' }]} />
        <div className="mt-4"><Field label={lang === 'ar' ? 'المهارات (افصل بفاصلة)' : 'Skills (comma separated)'}><BiInput lang={lang} area rows={3} value={cv.skills} onChange={(skills) => set({ skills })} /></Field></div>
      </>)}
      <div className="flex gap-2 mt-6">
        {step > 1 && <Button variant="outline" className="flex-1" onClick={() => go(step - 1)}>السابق</Button>}
        {step < 5 ? <Button className="flex-1" onClick={() => go(step + 1)}>التالي</Button> : <Button variant="ember" className="flex-1" onClick={() => nav('/cv/preview')}><Eye size={17} />عرض السيرة</Button>}
      </div>
    </Page>
  )
}

export function CvPreview() {
  const [cv] = useCv()
  const apps = useApplications()
  const [params] = useSearchParams()
  const [lang, setLang] = useState(params.get('lang') || 'ar')
  const appId = params.get('app')
  const ad = appId ? apps.items.find((a) => a.id === appId)?.jobAd : params.get('tailor') ? sessionStorage.getItem('rafeqi:cv:ad') : ''
  const result = useMemo(() => (ad ? analyze(cv, ad) : null), [cv, ad])
  const shown = result ? tailor(cv, result.matchedSet) : cv
  const [marks, setMarks] = useState(true)
  const nav = useNavigate()
  return (
    <Page title="سيرتي" subtitle={result ? `مفصّلة للوظيفة · تطابق ${result.score}%` : 'عرض وتصدير PDF'} back="/cv"
      actions={<IconButton label="تعديل" onClick={() => nav('/cv/wizard')}><Pencil size={19} /></IconButton>}>
      <div className="print:hidden flex items-center gap-2 mb-3 flex-wrap">
        <LangSwitch lang={lang} setLang={setLang} />
        {result && <Chip active={marks} onClick={() => setMarks(!marks)}>إبراز الكلمات</Chip>}
        <Button className="ms-auto" onClick={() => window.print()}><Printer size={17} />حفظ PDF</Button>
      </div>
      <p className="print:hidden text-[11px] text-ink/50 mb-3">في الآيفون: «حفظ PDF» ← شارك ← «حفظ في الملفات». في الكمبيوتر اختر «حفظ كـ PDF».</p>
      <CvDocument cv={shown} lang={lang} highlight={result && marks ? result.matchedSet : null} />
    </Page>
  )
}

export function CvTailor() {
  const [cv, setCv] = useCv()
  const apps = useApplications()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const app = apps.items.find((a) => a.id === params.get('app'))
  const [ad, setAd] = useState(app?.jobAd || sessionStorage.getItem('rafeqi:cv:ad') || '')
  const [company, setCompany] = useState(app?.company || '')
  const [role, setRole] = useState(app?.role || '')
  const [toast, setToast] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const result = useMemo(() => (ad.trim().length > 20 ? analyze(cv, ad) : null), [cv, ad])
  useEffect(() => { sessionStorage.setItem('rafeqi:cv:ad', ad) }, [ad])
  const addSkill = (k) => setCv((c) => ({ ...c, skills: { ...c.skills, ar: [c.skills?.ar, k].filter(Boolean).join('، '), en: [c.skills?.en, k].filter(Boolean).join(', ') } }))
  const save = () => {
    if (app) { apps.update(app.id, { jobAd: ad, company, role }); nav(`/cv/preview?app=${app.id}`); return }
    const n = apps.add({ company: company || 'شركة', role: role || t(cv.title, 'ar'), status: 'saved', date: todayISO(), link: '', notes: '', jobAd: ad })
    nav(`/cv/preview?app=${n.id}`)
  }
  return (
    <Page title="سيرة مفصّلة لكل وظيفة" subtitle="الصق الإعلان فقط" icon={Target} accent="#f2711c" back="/cv">
      <Field label="نص إعلان الوظيفة"><Textarea rows={7} value={ad} onChange={(e) => setAd(e.target.value)} placeholder="الصق هنا وصف الوظيفة والمتطلبات…" /></Field>
      {result && (<>
        <Card className="p-4 mb-3">
          <div className="flex items-center justify-between mb-2"><p className="font-extrabold">نسبة التطابق</p><p className={cx('text-2xl font-extrabold', result.score >= 60 ? 'text-emerald-600' : result.score >= 35 ? 'text-ember-600' : 'text-red-600')}>{result.score}%</p></div>
          <div className="h-2 rounded-full bg-sand-100 overflow-hidden mb-3"><div className="h-full bg-gradient-to-l from-ember-400 to-maroon-600" style={{ width: `${result.score}%` }} /></div>
          <p className="text-xs font-bold text-ink/60 mb-1">كلمات موجودة في سيرتك ✓</p>
          <div className="flex flex-wrap gap-1.5 mb-3">{result.matched.map((k) => <span key={k} className="text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5">{result.show(k)}</span>)}{!result.matched.length && <span className="text-xs text-ink/50">لا يوجد</span>}</div>
          <p className="text-xs font-bold text-ink/60 mb-1">ناقصة — اضغط لإضافتها لمهاراتك (فقط إن كانت صحيحة عنك)</p>
          <div className="flex flex-wrap gap-1.5">{result.missing.slice(0, 18).map((k) => <button key={k} onClick={() => { addSkill(result.show(k)); setToast(`أُضيفت «${result.show(k)}» للمهارات`) }} className="text-xs font-bold rounded-full bg-sand-100 text-ink/70 px-2 py-0.5 border border-dashed border-sand-200">+ {result.show(k)}</button>)}</div>
        </Card>
        <p className="text-xs text-ink/55 mb-3">نرتّب خبراتك ومهاراتك بحيث يظهر الأنسب للإعلان أولًا، ونبرز الكلمات المطابقة في المعاينة (لا تظهر الإبرازات في PDF).</p>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="الشركة" aria-label="الشركة" />
          <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="الوظيفة" aria-label="الوظيفة" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={save}><Briefcase size={17} />{app ? 'حفظ وعرض' : 'احفظ كتقديم'}</Button>
          <Button variant="soft" onClick={() => nav('/cv/preview?tailor=1')}><Eye size={17} />معاينة فقط</Button>
        </div>
        <Card className="p-3 mt-4 text-xs text-ink/60 flex gap-2">
          {aiEnabled() ? (
            <Button size="sm" variant="ember" disabled={aiBusy} onClick={async () => { setAiBusy(true); try { const ar = await rewriteAbout(t(cv.about, 'ar'), ad, 'ar'); setCv((c) => ({ ...c, about: { ...c.about, ar } })); setToast('أُعيدت صياغة النبذة ✓') } catch (e) { setToast(e.message) } setAiBusy(false) }}><Sparkles size={15} />أعد صياغة النبذة بالذكاء الاصطناعي</Button>
          ) : (<><KeyRound size={16} className="shrink-0" /><span>إعادة صياغة النبذة بالذكاء الاصطناعي تحتاج مفتاح API (ضعه في <span dir="ltr">src/modules/cv/ai.js</span> مكان YOUR_API_KEY_HERE). المطابقة الحالية تعمل محليًا بدون مفتاح.</span></>)}
        </Card>
      </>)}
      {!result && <Empty icon={Target} title="الصق إعلان الوظيفة" text="نقارن كلماته بسيرتك ونرتّبها لتناسب الوظيفة." />}
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

function AppSheet({ open, onClose, initial, onSave }) {
  const blank = { company: '', role: '', status: 'applied', date: todayISO(), link: '', notes: '', jobAd: '' }
  const [f, setF] = useState(blank)
  useEffect(() => { if (open) setF(initial ? { ...blank, ...initial } : blank) }, [open, initial]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل التقديم' : 'تقديم جديد'} footer={<Button className="w-full" disabled={!f.company.trim()} onClick={() => { onSave({ ...f, demo: false }); onClose() }}>حفظ</Button>}>
      <Field label="الشركة"><Input value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></Field>
      <Field label="الوظيفة"><Input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
      <Field label="الحالة"><div className="flex flex-wrap gap-2">{STATUSES.map((s) => <Chip key={s.id} type="button" active={f.status === s.id} onClick={() => setF({ ...f, status: s.id })}>{s.label}</Chip>)}</div></Field>
      <Field label="تاريخ التقديم"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      <Field label="رابط الإعلان"><Input dir="ltr" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://" /></Field>
      <Field label="نص الإعلان (للسيرة المفصّلة)"><Textarea rows={4} value={f.jobAd} onChange={(e) => setF({ ...f, jobAd: e.target.value })} /></Field>
      <Field label="ملاحظات"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
    </Sheet>
  )
}

export function CvApplications() {
  const apps = useApplications()
  const [newOpen, setNewOpen] = useNewParam()
  const [edit, setEdit] = useState(null)
  const [filter, setFilter] = useState('all')
  const nav = useNavigate()
  const list = apps.items.filter((a) => filter === 'all' || a.status === filter)
  return (
    <Page title="التقديمات" subtitle="تابع كل وظيفة قدّمت عليها" icon={Briefcase} accent="#0f766e" back="/cv"
      actions={<IconButton label="تقديم جديد" onClick={() => setNewOpen(true)}><Plus size={22} /></IconButton>}>
      <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>الكل · {apps.items.length}</Chip>
        {STATUSES.map((s) => <Chip key={s.id} active={filter === s.id} onClick={() => setFilter(s.id)}>{s.label} · {apps.items.filter((a) => a.status === s.id).length}</Chip>)}
      </div>
      <div className="space-y-2">
        {list.map((a) => {
          const s = STATUSES.find((x) => x.id === a.status)
          return (
            <Card key={a.id} className="p-3">
              <button className="w-full text-start" onClick={() => setEdit(a)}>
                <div className="flex items-center gap-2"><p className="flex-1 font-extrabold truncate">{a.role || 'وظيفة'} · {a.company} <DemoBadge show={a.demo} /></p><span className={cx('text-[11px] font-bold rounded-full px-2 py-0.5', s?.cls)}>{s?.label}</span></div>
                <p className="text-[11px] text-ink/50">{fmtShortDate(a.date)}{a.notes && ` · ${a.notes}`}</p>
              </button>
              <div className="flex gap-1 mt-2 justify-end">
                <Select aria-label="تغيير الحالة" value={a.status} onChange={(e) => apps.update(a.id, { status: e.target.value })} className="!h-8 !w-auto text-sm me-auto">{STATUSES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</Select>
                <Button size="sm" variant="ghost" onClick={() => nav(`/cv/tailor?app=${a.id}`)}><Target size={14} />سيرة مفصّلة</Button>
                <DeleteButton label="" onConfirm={() => apps.remove(a.id)} />
              </div>
            </Card>
          )
        })}
      </div>
      {list.length === 0 && <Empty icon={Briefcase} title="لا توجد تقديمات" action={<Button onClick={() => setNewOpen(true)}><Plus size={18} />تقديم جديد</Button>} />}
      <AppSheet open={newOpen || !!edit} initial={edit} onClose={() => { setNewOpen(false); setEdit(null) }} onSave={(v) => (edit ? apps.update(edit.id, v) : apps.add(v))} />
    </Page>
  )
}

export function CvWidget() {
  const [cv] = useCv()
  const apps = useApplications()
  const nav = useNavigate()
  return (
    <button className="text-start w-full" onClick={() => nav('/cv')}>
      <Card className="p-3 h-full">
        <p className="font-extrabold flex items-center gap-1.5 mb-1"><FileUser size={18} className="text-blue-600" />سيرتي</p>
        <p className="text-2xl font-extrabold text-maroon-700">{progress(cv)}%</p>
        <p className="text-[11px] text-ink/70">{apps.items.filter((a) => a.status === 'interview').length} مقابلات · {apps.items.length} تقديمات</p>
      </Card>
    </button>
  )
}
