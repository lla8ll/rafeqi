import { useEffect, useState } from 'react'
import { CloudUpload, Cloud, RefreshCw } from 'lucide-react'
import { Sheet, Button, Checkbox } from './ui.jsx'
import { useAuth } from '../core/auth.jsx'
import { supabase } from '../core/supabase.js'
import { startFirstSync } from '../core/sync.js'
import { hasDemoData } from '../core/modules.js'
import { allAppKeys } from '../core/storage.js'

/** يظهر مرة وحدة لكل مستخدم على كل جهاز: ارفع بياناتي المحلية أو استخدم بيانات الحساب */
export default function FirstSyncSheet() {
  const { user, pendingFirstSync, firstSyncDone, signOut } = useAuth()
  const [remoteCount, setRemoteCount] = useState(null)
  const [dropDemo, setDropDemo] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const demo = hasDemoData()
  const localCount = allAppKeys().filter((k) => !k.startsWith('rafeqi:core:')).length

  useEffect(() => {
    if (!pendingFirstSync || !user) return
    supabase.from('records').select('id', { count: 'exact', head: true }).then(({ count, error }) => setRemoteCount(error ? 0 : count || 0))
  }, [pendingFirstSync, user])

  if (!pendingFirstSync || !user) return null
  const go = async (mode) => {
    setBusy(true); setErr('')
    try { await startFirstSync(user, mode, { dropDemo }); firstSyncDone() } catch (e) { setErr(e?.message || 'تعذّرت المزامنة') } finally { setBusy(false) }
  }
  const hasRemote = remoteCount > 0
  return (
    <Sheet open title="أهلًا بك في حسابك 👋" onClose={() => signOut({ keep: true })}>
      {remoteCount == null ? <p className="py-6 text-center text-ink/50"><RefreshCw className="inline animate-spin" size={18} /> نتحقق من حسابك…</p> : (
        <div className="pb-2">
          <p className="text-sm text-ink/70 mb-4">
            {hasRemote ? 'لقينا بيانات محفوظة في حسابك. وش تبي نسوي بالبيانات اللي على هذا الجهاز؟' : localCount ? 'عندك بيانات على هذا الجهاز. تبي نرفعها لحسابك عشان تلقاها في أي جهاز؟' : 'حسابك جاهز، وبنبدأ المزامنة.'}
          </p>
          {demo && (
            <label className="flex items-center gap-2 mb-3 text-sm">
              <Checkbox checked={dropDemo} onChange={setDropDemo} label="بدون البيانات التجريبية" />
              <span>لا ترفع البيانات التجريبية</span>
            </label>
          )}
          {err && <p role="alert" className="rounded-xl px-3 py-2 text-sm font-bold mb-3 bg-red-50 text-red-700">{err}</p>}
          <div className="space-y-2">
            <Button className="w-full" disabled={busy} onClick={() => go('upload')}>
              {busy ? <RefreshCw size={17} className="animate-spin" /> : <CloudUpload size={17} />}{hasRemote ? 'ادمج بيانات الجهاز مع حسابي' : 'ارفع بياناتي لحسابي'}
            </Button>
            <Button variant="outline" className="w-full" disabled={busy} onClick={() => go('cloud')}>
              <Cloud size={17} />{hasRemote ? 'استخدم بيانات حسابي فقط' : 'ابدأ بحساب فاضي'}
            </Button>
          </div>
          <p className="text-xs text-ink/50 mt-3">نسخة الجهاز الحالية تنحفظ، وترجع لك إذا سجّلت خروج واخترت مسح بيانات الحساب.</p>
        </div>
      )}
    </Sheet>
  )
}
