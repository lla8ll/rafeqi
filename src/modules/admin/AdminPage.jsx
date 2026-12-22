import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, Users, Database, HardDrive, Megaphone, RefreshCw, Ban, Trash2, Crown } from 'lucide-react'
import { Page, Card, Button, Field, Textarea, Toast, cx } from '../../components/ui.jsx'
import { useAuth } from '../../core/auth.jsx'
import { supabase } from '../../core/supabase.js'

const fmtBytes = (n) => {
  const v = Number(n || 0)
  if (v < 1024) return `${v} B`
  if (v < 1024 ** 2) return `${(v / 1024).toFixed(1)} KB`
  if (v < 1024 ** 3) return `${(v / 1024 ** 2).toFixed(1)} MB`
  return `${(v / 1024 ** 3).toFixed(2)} GB`
}
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('ar-SA-u-ca-gregory', { year: 'numeric', month: 'short', day: 'numeric' }) : '—')

export default function AdminPage() {
  const { user, ready, cloudEnabled } = useAuth()
  const [state, setState] = useState('loading') // loading | denied | ok
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [audit, setAudit] = useState([])
  const [announcement, setAnnouncement] = useState('')
  const [annActive, setAnnActive] = useState(false)
  const [toast, setToast] = useState('')
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    if (!cloudEnabled || !user) { setState('denied'); return }
    const { data: isAdmin, error } = await supabase.rpc('is_admin')
    if (error || !isAdmin) { setState('denied'); return }
    const [s, u, a, ann] = await Promise.all([
      supabase.rpc('admin_stats'),
      supabase.rpc('admin_list_users'),
      supabase.rpc('admin_audit_list'),
      supabase.from('app_settings').select('value').eq('key', 'announcement').maybeSingle(),
    ])
    if (s.error || u.error) setToast(`تعذّر تحميل بعض بيانات اللوحة: ${(s.error || u.error).message}`)
    setStats(s.data || null)
    setUsers(u.data || [])
    setAudit(a.data || [])
    setAnnouncement(ann.data?.value?.text || '')
    setAnnActive(Boolean(ann.data?.value?.active))
    setState('ok')
  }, [cloudEnabled, user])

  useEffect(() => { if (ready) load() }, [ready, load])

  const act = async (id, fn, okMsg) => {
    setBusyId(id)
    try {
      const { error } = await fn()
      if (error) throw error
      setToast(okMsg)
      await load()
    } catch (e) { setToast(`تعذّر التنفيذ: ${e.message || e}`) } finally { setBusyId('') }
  }

  if (state === 'loading') return <Page title="لوحة الإدارة" back="/" icon={ShieldCheck}><p className="py-10 text-center text-ink/50"><RefreshCw className="inline animate-spin" size={18} /> جارٍ التحقق…</p></Page>
  if (state === 'denied') return (
    <Page title="لوحة الإدارة" back="/" icon={ShieldCheck}>
      <Card className="p-5 text-center">
        <ShieldCheck size={36} className="mx-auto text-maroon-700" />
        <p className="font-extrabold mt-2">هذه الصفحة للأدمن فقط</p>
        <p className="text-sm text-ink/60 mt-1">{user ? 'حسابك الحالي لا يملك صلاحية الإدارة.' : 'سجّل دخولك بحساب الأدمن أولًا.'}</p>
      </Card>
    </Page>
  )

  const statCards = [
    { icon: Users, label: 'المستخدمون', value: stats?.users ?? '—', sub: `+${stats?.new_users_7d ?? 0} آخر ٧ أيام` },
    { icon: Crown, label: 'الأدمن', value: stats?.admins ?? '—', sub: 'حساب بصلاحية إدارة' },
    { icon: Database, label: 'السجلات', value: stats?.records ?? '—', sub: 'صفوف مزامنة (بلا محتوى)' },
    { icon: HardDrive, label: 'التخزين', value: fmtBytes(stats?.storage_bytes), sub: `${stats?.files ?? 0} ملف` },
  ]

  return (
    <Page title="لوحة الإدارة" subtitle="حسابات وإحصاءات وإعلان — دون رؤية بيانات المستخدمين" back="/" icon={ShieldCheck}>
      <div className="grid grid-cols-2 gap-2 mb-4">
        {statCards.map((c) => (
          <Card key={c.label} className="p-3">
            <c.icon size={18} className="text-maroon-700" />
            <p className="text-xl font-extrabold mt-1">{c.value}</p>
            <p className="text-xs font-bold">{c.label}</p>
            <p className="text-[11px] text-ink/50">{c.sub}</p>
          </Card>
        ))}
      </div>

      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><Megaphone size={18} />إعلان عام</h2>
      <Card className="p-4 mb-4">
        <Field label="نص الإعلان (يظهر أعلى التطبيق لكل المستخدمين)">
          <Textarea value={announcement} onChange={(e) => setAnnouncement(e.target.value)} placeholder="مثال: صيانة مجدولة مساء الجمعة" maxLength={280} />
        </Field>
        <div className="flex gap-2">
          <Button className="flex-1" disabled={busyId === 'ann'}
            onClick={() => act('ann', () => supabase.from('app_settings').upsert({ key: 'announcement', value: { text: announcement.trim(), active: true }, updated_at: new Date().toISOString() }), 'نُشر الإعلان ✓')}>
            نشر الإعلان
          </Button>
          <Button variant="outline" className="flex-1" disabled={busyId === 'ann' || !annActive}
            onClick={() => act('ann', () => supabase.from('app_settings').upsert({ key: 'announcement', value: { text: announcement.trim(), active: false }, updated_at: new Date().toISOString() }), 'أُوقف الإعلان')}>
            إيقاف
          </Button>
        </div>
        <p className="text-[11px] text-ink/50 mt-2">{annActive ? 'الإعلان منشور حاليًا.' : 'لا إعلان منشور حاليًا.'} يستطيع كل مستخدم إغلاقه على جهازه.</p>
      </Card>

      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><Users size={18} />المستخدمون ({users.length})</h2>
      <Card className="divide-y divide-sand-100 mb-4">
        {users.map((u) => {
          const self = u.id === user.id
          return (
            <div key={u.id} className="p-3">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-extrabold text-sm" dir="ltr">{u.email}</p>
                {u.is_admin && <span className="text-[11px] font-bold rounded-full bg-maroon-50 text-maroon-700 px-2 py-0.5">أدمن</span>}
                {u.banned && <span className="text-[11px] font-bold rounded-full bg-red-50 text-red-700 px-2 py-0.5">معطّل</span>}
                {self && <span className="text-[11px] text-ink/45">أنت</span>}
              </div>
              <p className="text-xs text-ink/55 mt-0.5">
                {u.display_name || '—'} · سجّل {fmtDate(u.created_at)} · آخر دخول {fmtDate(u.last_sign_in_at)} · {u.records_count} سجل · {fmtBytes(u.storage_bytes)}
              </p>
              {!self && (
                <div className="flex gap-1.5 mt-2 flex-wrap">
                  <button type="button" disabled={busyId === u.id}
                    onClick={() => act(u.id, () => supabase.rpc('admin_set_banned', { target: u.id, banned: !u.banned }), u.banned ? 'فُعّل الحساب ✓' : 'عُطّل الحساب')}
                    className="inline-flex items-center gap-1 text-xs font-bold rounded-full border border-sand-200 bg-white px-2.5 py-1.5">
                    <Ban size={13} />{u.banned ? 'تفعيل' : 'تعطيل'}
                  </button>
                  <button type="button" disabled={busyId === u.id}
                    onClick={() => act(u.id, () => supabase.rpc('admin_set_admin', { target: u.id, make_admin: !u.is_admin }), u.is_admin ? 'سُحبت صلاحية الأدمن' : 'مُنحت صلاحية الأدمن ✓')}
                    className="inline-flex items-center gap-1 text-xs font-bold rounded-full border border-sand-200 bg-white px-2.5 py-1.5">
                    <Crown size={13} />{u.is_admin ? 'سحب الأدمن' : 'منح الأدمن'}
                  </button>
                  <button type="button" disabled={busyId === u.id}
                    onClick={() => { if (window.confirm(`حذف حساب ${u.email} نهائيًا مع كل بياناته وملفاته؟`)) act(u.id, () => supabase.rpc('admin_delete_user', { target: u.id }), 'حُذف الحساب نهائيًا') }}
                    className={cx('inline-flex items-center gap-1 text-xs font-bold rounded-full border border-red-100 bg-red-50 text-red-700 px-2.5 py-1.5')}>
                    <Trash2 size={13} />حذف نهائي
                  </button>
                </div>
              )}
            </div>
          )
        })}
        {!users.length && <p className="p-4 text-sm text-ink/55">لا مستخدمين بعد.</p>}
      </Card>

      <h2 className="font-extrabold mb-2">سجل إجراءات الإدارة</h2>
      <Card className="p-4 mb-4 text-sm space-y-1.5">
        {audit.length ? audit.map((a, i) => (
          <p key={i} className="text-ink/70"><b>{a.action}</b>{a.detail ? ` — ${a.detail}` : ''} <span className="text-ink/45 text-xs">· {fmtDate(a.created_at)}</span></p>
        )) : <p className="text-ink/55">لا إجراءات مسجلة بعد.</p>}
      </Card>
      <p className="text-[11px] text-ink/50">صلاحياتك تدير الحسابات والإحصاءات والإعلان فقط؛ محتوى بيانات المستخدمين غير متاح من هذه اللوحة ولا من دوالها الخادمية.</p>
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}
