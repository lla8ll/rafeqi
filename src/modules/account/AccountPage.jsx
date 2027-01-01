import { CloudControls } from '../unified/Cloud.jsx'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserRound, Mail, KeyRound, LogIn, UserPlus, Wand2, LogOut, RefreshCw, Cloud, CloudOff, ShieldCheck, Check, AlertTriangle, Trash2 } from 'lucide-react'
import { Page, Card, Button, Field, Input, Tabs, Toast, Sheet, cx } from '../../components/ui.jsx'
import { useAuth } from '../../core/auth.jsx'
import { supabase } from '../../core/supabase.js'
import { syncNow, useSyncStatus, startAutoSync, stopAutoSync, syncOwner } from '../../core/sync.js'
import { duringRestore } from '../../core/restoreGate.js'
import { useStore } from '../../core/storage.js'
import { arError } from './authErrors.js'
import { assertNewPasswordAllowed } from './passwordScreening.js'
import { saveProfileName } from './profileName.js'
import { AccountDeletionError, deleteOwnCloudAccount } from './deleteOwnAccount.js'

const redirect = (path = '/account') => `${window.location.origin}${path}`

function Msg({ kind = 'info', children }) {
  if (!children) return null
  const c = { info: 'bg-sand-100 text-ink/80', ok: 'bg-emerald-50 text-emerald-800', err: 'bg-red-50 text-red-700' }[kind]
  return <p role={kind === 'err' ? 'alert' : 'status'} className={cx('rounded-xl px-3 py-2 text-sm font-bold mb-3', c)}>{children}</p>
}

function Brand() {
  return (
    <div className="text-center pt-2 pb-5">
      <img src="/icons/icon-96.png" alt="" className="mx-auto size-16 rounded-2xl shadow-md shadow-maroon-900/10" />
      <p className="mt-3 text-xl font-extrabold">حسابك في رفيقي</p>
      <p className="text-sm text-ink/60 mt-1">سجّل دخولك عشان تتزامن بياناتك بين جوالك وأجهزتك الثانية.</p>
    </div>
  )
}

function AuthForms() {
  const [tab, setTab] = useState('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const nav = useNavigate()

  const run = async (fn) => {
    setBusy(true); setMsg(null)
    try { await fn() } catch (e) { setMsg({ kind: 'err', text: arError(e) }) } finally { setBusy(false) }
  }
  const submit = (e) => {
    e.preventDefault()
    if (tab === 'in') run(async () => {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw error
      nav('/', { replace: true })
    })
    else if (tab === 'up') run(async () => {
      await assertNewPasswordAllowed(password)
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirect('/account'), data: { display_name: name.trim() || undefined } } })
      if (error) throw error
      if (data.session) nav('/', { replace: true })
      else setMsg({ kind: 'ok', text: 'تم إنشاء حسابك ✓ أرسلنا لك رابط تأكيد على الإيميل — افتحه وبعدها سجّل دخولك.' })
    })
    else if (tab === 'magic') run(async () => {
      const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirect('/'), shouldCreateUser: true } })
      if (error) throw error
      setMsg({ kind: 'ok', text: 'أرسلنا رابط الدخول على إيميلك ✓ افتحه من نفس الجهاز.' })
    })
    else if (tab === 'reset') run(async () => {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect('/account/reset') })
      if (error) throw error
      setMsg({ kind: 'ok', text: 'إذا الإيميل مسجّل عندنا بيوصلك رابط لتغيير كلمة المرور ✓' })
    })
  }

  const tabs = [
    { id: 'in', label: 'دخول', icon: LogIn },
    { id: 'up', label: 'حساب جديد', icon: UserPlus },
    { id: 'magic', label: 'رابط سحري', icon: Wand2 },
  ]
  const cta = { in: 'تسجيل الدخول', up: 'إنشاء الحساب', magic: 'أرسل رابط الدخول', reset: 'أرسل رابط الاستعادة' }[tab]
  return (
    <>
      <Brand />
      {tab !== 'reset' && <Tabs tabs={tabs} value={tab} onChange={(t) => { setTab(t); setMsg(null) }} />}
      {tab === 'reset' && <h2 className="font-extrabold mb-3 flex items-center gap-1.5"><KeyRound size={18} />استعادة كلمة المرور</h2>}
      <Card className="p-4">
        <form onSubmit={submit} noValidate>
          {msg && <Msg kind={msg.kind}>{msg.text}</Msg>}
          {tab === 'up' && <Field label="اسمك"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: هيل" autoComplete="name" /></Field>}
          <Field label="الإيميل"><Input type="email" dir="ltr" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="text-left" /></Field>
          {(tab === 'in' || tab === 'up') && (
            <Field label="كلمة المرور" hint={tab === 'up' ? '٨ أحرف أو أكثر' : undefined}>
              <Input type="password" dir="ltr" required minLength={tab === 'up' ? 8 : undefined} autoComplete={tab === 'up' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} className="text-left" />
            </Field>
          )}
          {tab === 'up' && <p className="text-xs text-ink/70 mb-3">عند إنشاء الحساب نتحقق من تسرب كلمة المرور عبر خدمة Have I Been Pwned بإرسال أول خمسة رموز فقط من بصمتها، وليس الكلمة أو البصمة الكاملة. إذا تعذر الفحص جرّب لاحقًا أو استخدم الرابط السحري.</p>}
          {tab === 'magic' && <p className="text-xs text-ink/55 mb-3">بنرسل لك رابط تدخل فيه بدون كلمة مرور. لو ما عندك حساب بننشئ لك واحد.</p>}
          <Button type="submit" className="w-full" disabled={busy || !email.trim() || ((tab === 'in' || tab === 'up') && !password)}>
            {busy ? <RefreshCw size={17} className="animate-spin" /> : tab === 'magic' || tab === 'reset' ? <Mail size={17} /> : <LogIn size={17} />}{cta}
          </Button>
          {tab === 'in' && <button type="button" onClick={() => { setTab('reset'); setMsg(null) }} className="block mx-auto mt-3 text-sm font-bold text-maroon-700">نسيت كلمة المرور؟</button>}
          {tab === 'reset' && <button type="button" onClick={() => { setTab('in'); setMsg(null) }} className="block mx-auto mt-3 text-sm font-bold text-maroon-700">رجوع لتسجيل الدخول</button>}
        </form>
      </Card>
      <Card className="p-4 mt-4 flex items-start gap-3 bg-sand-100/60">
        <CloudOff size={20} className="text-ink/50 shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-extrabold">تبي تكمل بدون حساب؟</p>
          <p className="text-ink/60 mt-0.5">عادي — التطبيق يشتغل كامل كضيف، وبياناتك تبقى على هذا الجهاز فقط.</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => nav('/')}>متابعة كضيف</Button>
        </div>
      </Card>
    </>
  )
}

function UpdatePassword({ onDone }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try {
      await assertNewPasswordAllowed(pw)
      const { error } = await supabase.auth.updateUser({ password: pw })
      if (error) throw error
      setMsg({ kind: 'ok', text: 'تم تغيير كلمة المرور ✓' }); setPw(''); onDone?.()
    } catch (e2) { setMsg({ kind: 'err', text: arError(e2) }) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={save}>
      {msg && <Msg kind={msg.kind}>{msg.text}</Msg>}
      <Field label="كلمة المرور الجديدة" hint="٨ أحرف أو أكثر"><Input type="password" dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="text-left" /></Field>
      <p className="text-xs text-ink/70 mb-3">نتحقق من التسرب عند الحفظ بإرسال أول خمسة رموز من البصمة فقط إلى Have I Been Pwned. إذا تعذر الفحص لا نحفظ كلمة المرور الجديدة.</p>
      <Button type="submit" variant="soft" className="w-full" disabled={busy || !pw}><KeyRound size={17} />حفظ كلمة المرور</Button>
    </form>
  )
}

const fmtTime = (t) => (t ? new Intl.DateTimeFormat('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }).format(t) : '—')

export function SyncBadge({ className }) {
  const s = useSyncStatus()
  const map = {
    idle: { t: s.lastSyncedAt ? `متزامن · ${fmtTime(s.lastSyncedAt)}` : 'جاهز للمزامنة', i: Check, c: 'text-emerald-700 bg-emerald-50' },
    syncing: { t: 'جاري المزامنة…', i: RefreshCw, c: 'text-maroon-700 bg-maroon-50', spin: true },
    offline: { t: 'بدون إنترنت — بنزامن لما يرجع', i: CloudOff, c: 'text-ink/70 bg-sand-100' },
    error: { t: 'تعذّرت المزامنة', i: AlertTriangle, c: 'text-red-700 bg-red-50' },
  }[s.phase] || {}
  const I = map.i || Cloud
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 h-7 text-xs font-bold', map.c, className)}><I size={14} className={map.spin ? 'animate-spin' : ''} />{map.t}</span>
}

function AccountArea() {
  const { user, signOut } = useAuth()
  const [name, setName] = useState('')
  const [savedName, setSavedName] = useState('')
  const [toast, setToast] = useState('')
  const [outOpen, setOutOpen] = useState(false)
  const [outBusy, setOutBusy] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [delConfirm, setDelConfirm] = useState('')
  const [delPassword, setDelPassword] = useState('')
  const [delBusy, setDelBusy] = useState(false)
  const deletionRunning = useRef(false)
  const status = useSyncStatus()
  const nav = useNavigate()
  const [localProfile, setLocalProfile] = useStore('core', 'profile', { name: '' })

  useEffect(() => {
    let alive = true
    supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (alive && data) {
        setName(data.display_name || ''); setSavedName(data.display_name || '')
        if (data.display_name && !localProfile.name) setLocalProfile({ ...localProfile, name: data.display_name }) // اسم الترحيب
      }
    })
    return () => { alive = false }
  }, [user.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveName = async () => {
    const next = name.trim()
    try {
      const { error } = await saveProfileName(supabase, user.id, next)
      if (error) throw error
      setSavedName(next)
      setLocalProfile(profile => ({ ...profile, name: next }))
      setToast('تم حفظ الاسم ✓')
    } catch (error) { setToast(arError(error)) }
  }

  const deleteAccount = async () => {
    if (deletionRunning.current || delConfirm.trim() !== 'حذف' || !delPassword) return
    deletionRunning.current = true
    setDelBusy(true)
    let paused = false, accountDeleted = false
    try {
      // تأكيد الهوية بكلمة المرور قبل أي حذف، والتحقق من بقاء الحساب نفسه.
      const { data, error: authErr } = await supabase.auth.signInWithPassword({ email: user.email, password: delPassword })
      if (authErr || data?.user?.id !== user.id) { setToast('تعذّر تأكيد هوية الحساب'); return }
      // نفس قفل الاستعادة يمنع المزامنة أثناء تنظيف الملفات. لا نمسّ بيانات الجهاز
      // إلا بعد تأكيد نجاح حذف Auth. onSignedOut ينتظر انتهاء القفل، لذا يُستدعى بعده.
      await duringRestore(async () => {
        stopAutoSync()
        paused = true
        await deleteOwnCloudAccount(supabase, user.id)
        accountDeleted = true
      })
      await signOut({ keep: false })
      nav('/', { replace: true })
    } catch (error) {
      const deletionError = error instanceof AccountDeletionError
      if (accountDeleted) {
        setToast('تم حذف الحساب، وتعذّر إنهاء الجلسة على هذا الجهاز. أعد فتح التطبيق.')
      } else if (deletionError && error.rpcAttempted) {
        setToast('تعذّر تأكيد حذف الحساب. لم نحذف السجلات مباشرة، وقد تكون بعض الملفات حُذفت. المزامنة متوقفة؛ تحقّق من الحساب قبل إعادة المحاولة.')
      } else {
        setToast(deletionError && error.filesMayBeDeleted
          ? 'تعذّر إكمال تنظيف الملفات وقد تكون بعض الملفات حُذفت. لم نطلب حذف الحساب أو سجلاته. احتفظ بنسخة جهازك.'
          : 'لم نطلب حذف الحساب أو سجلاته. تحقّق من الاتصال وانتظر انتهاء المزامنة أو الاستعادة ثم أعد المحاولة.')
        if (paused && syncOwner() === user.id) {
          // إذا لم نرسل RPC، يمكن استئناف المزامنة للحساب نفسه بعد تنظيف جزئي فاشل.
          try {
            const { data, error: sessionError } = await supabase.auth.getSession()
            if (!sessionError && data?.session?.user?.id === user.id) startAutoSync(user)
          } catch { /* إعادة فتح التطبيق تستعيد المزامنة عند توفر الحساب */ }
        }
      }
    } finally {
      deletionRunning.current = false
      setDelPassword('')
      setDelBusy(false)
    }
  }

  const finishSignOut = async (keep) => {
    if (outBusy) return
    setOutBusy(true)
    try { await signOut({ keep }); setOutOpen(false); nav('/', { replace: true }) }
    catch { setToast('تعذّر إنهاء تسجيل الخروج. لم تُطلب إزالة بيانات الجهاز قبل نجاح إنهاء الجلسة. أعد المحاولة.') }
    finally { setOutBusy(false) }
  }

  const initial = (savedName || user.email || '?').trim().charAt(0).toUpperCase()

  return (
    <>
      <Card className="p-4 mb-4">
        <div className="flex items-center gap-3">
          <span className="grid place-items-center size-14 rounded-2xl bg-maroon-700 text-white text-2xl font-extrabold shadow-sm">{initial}</span>
          <div className="flex-1 min-w-0">
            <p className="font-extrabold text-lg truncate">{savedName || 'حسابي'}</p>
            <p className="text-sm text-ink/60 truncate" dir="ltr">{user.email}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <SyncBadge />
          <Button size="sm" variant="ghost" onClick={() => syncNow()} disabled={delBusy || status.phase === 'syncing'}><RefreshCw size={15} />زامن الحين</Button>
        </div>
        {status.phase === 'error' && status.error && <p className="text-xs text-red-700 mt-2" dir="auto">{status.error}</p>}
      </Card>

      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><UserRound size={18} />الملف الشخصي</h2>
      <Card className="p-4 mb-4">
        <Field label="الاسم الظاهر"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسمك" /></Field>
        <Button variant="soft" className="w-full" onClick={saveName} disabled={name.trim() === savedName}>حفظ الاسم</Button>
      </Card>

      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><ShieldCheck size={18} />الأمان</h2>
      <Card className="p-4 mb-4">
        <UpdatePassword />
      </Card>

      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><Cloud size={18} />المزامنة</h2>
      <Card className="p-4 mb-4 text-sm text-ink/70 leading-relaxed space-y-1.5">
        <p>بياناتك محفوظة على جهازك أولًا وتشتغل بدون إنترنت، وتنرفع لحسابك تلقائيًا لما يكون فيه اتصال.</p>
        <p>لو عدّلت من جهازين تُدمج التعديلات عنصرًا بعنصر، وعلى العنصر نفسه يُعتمد <b>الأحدث</b>.</p>
        <p>الصور والتسجيلات الصوتية تنرفع لمساحة خاصة فيك ما يشوفها غيرك.</p>
      </Card>


      {['notes','salary'].map(kind=><CloudControls key={user.id+kind} owner={user.id} kind={kind}/>)}
      <h2 className="font-extrabold mb-2 flex items-center gap-1.5 text-red-700"><Trash2 size={18} />حذف الحساب</h2>
      <Card className="p-4 mb-4 border-red-100">
        <p className="text-sm text-ink/70 mb-3">يحذف حسابك وكل بياناتك وملفاتك من السحابة نهائيًا. صدّر نسخة احتياطية من الإعدادات أولًا إن أردت الاحتفاظ بها.</p>
        <Button variant="danger" className="w-full" onClick={() => setDelOpen(true)}><Trash2 size={17} />حذف حسابي نهائيًا</Button>
      </Card>

      <Sheet open={delOpen} onClose={() => { if (!delBusy) setDelOpen(false) }} title="تأكيد حذف الحساب">
        <p className="text-sm text-ink/70 mb-4">هذا الإجراء لا يمكن التراجع عنه. اكتب <b>حذف</b> وأدخل كلمة مرورك للتأكيد.</p>
        <Field label="اكتب: حذف"><Input disabled={delBusy} value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} /></Field>
        <Field label="كلمة المرور"><Input disabled={delBusy} type="password" dir="ltr" value={delPassword} onChange={(e) => setDelPassword(e.target.value)} /></Field>
        <Button variant="danger" className="w-full" disabled={delBusy || delConfirm.trim() !== 'حذف' || !delPassword} onClick={deleteAccount}>
          {delBusy ? 'جارٍ الحذف…' : 'حذف الحساب وكل البيانات'}
        </Button>
      </Sheet>
      <Button variant="danger" className="w-full mb-6" disabled={delBusy} onClick={() => setOutOpen(true)}><LogOut size={17} />تسجيل الخروج</Button>

      <Sheet open={outOpen} onClose={() => { if (!outBusy) setOutOpen(false) }} title="تسجيل الخروج">
        <p className="text-sm text-ink/70 mb-4">بياناتك محفوظة في حسابك. وش تبي نسوي بالنسخة اللي على هذا الجهاز؟</p>
        <div className="space-y-2">
          <Button className="w-full" disabled={outBusy} onClick={() => finishSignOut(false)}><LogOut size={17} />خروج وامسح بيانات الحساب من الجهاز</Button>
          <Button variant="outline" className="w-full" disabled={outBusy} onClick={() => finishSignOut(true)}>خروج وأبقِ نسخة على الجهاز (كضيف)</Button>
        </div>
      </Sheet>
      <Toast message={toast} onDone={() => setToast('')} />
    </>
  )
}

export default function AccountPage() {
  const { cloudEnabled, ready, user, recovery, setRecovery } = useAuth()
  const isReset = window.location.pathname.startsWith('/account/reset')
  return (
    <Page title="حسابي" subtitle={user ? 'الحساب والمزامنة' : 'تسجيل الدخول اختياري'} back="/" icon={UserRound}>
      {!cloudEnabled ? (
        <Card className="p-4 text-sm leading-relaxed">
          <p className="font-extrabold mb-1 flex items-center gap-1.5"><CloudOff size={18} />الحسابات غير مفعّلة في هذي النسخة</p>
          <p className="text-ink/65">التطبيق شغّال كضيف وبياناتك على هذا الجهاز فقط. لتفعيل الحسابات أضف <span dir="ltr">VITE_SUPABASE_URL</span> و <span dir="ltr">VITE_SUPABASE_ANON_KEY</span>.</p>
        </Card>
      ) : !ready ? (
        <p className="text-center text-ink/50 py-10">جاري التحميل…</p>
      ) : (recovery || isReset) && user ? (
        <>
          <Brand />
          <Card className="p-4"><h2 className="font-extrabold mb-3 flex items-center gap-1.5"><KeyRound size={18} />اختر كلمة مرور جديدة</h2><UpdatePassword onDone={() => setRecovery(false)} /></Card>
        </>
      ) : user ? <AccountArea /> : <AuthForms />}
    </Page>
  )
}
