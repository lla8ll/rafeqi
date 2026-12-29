import { CloudControls } from './Cloud.jsx'
import { useEffect, useState } from 'react'
import { useAuth } from '../../core/auth.jsx'
import { useStore } from '../../core/storage.js'
import { useEnabledModules } from '../../core/modules.js'
import { commitSource, mergeNotes, revise, decode, ledger, notebook, readSource } from './records.js'
import { MAX_BACKUP_BYTES } from './backup.mjs'

export default function Combined({ notes = false, expanded = false }) {
  const { user, ready } = useAuth()
  const [open, setOpen] = useState(expanded)
  const kind = notes ? 'notes' : 'salary'
  const account = kind + ':' + (user?.id || 'guest')
  return <details open={open} onToggle={e => setOpen(e.currentTarget.open)} className="rounded-2xl border border-sand-200 p-3 mb-3">
    <summary className="font-bold cursor-pointer">{notes ? 'دفتر موحّد مع Notes' : 'السجل المالي مع Salary'}</summary>
    {ready && open && user && <CloudControls key={account} kind={kind} owner={user.id} Records={Records} />}
    {ready && open && !user && <a className="block underline py-2" href="/account">دخول رفيقي لتفعيل المزامنة</a>}
    {ready && open && (user ? <details><summary>ملفات محلية منفصلة عن المزامنة</summary><Panel key={account} account={account} kind={kind} /></details> : <Panel key={account} account={account} kind={kind} />)}
  </details>
}

function Panel({ account, kind }) {
  const [saved, setSaved] = useState(null)
  const [preview, setPreview] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const isNotes = kind === 'notes'
  const title = isNotes ? 'Notes' : 'Salary'
  useEffect(() => {
    let alive = true
    readSource(account).then(x => { if (alive) setSaved(x) }).catch(() => setMessage('التخزين المحلي غير متاح'))
    return () => { alive = false }
  }, [account])
  async function choose(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true); setPreview(null); setMessage('')
    try {
      if (file.size > MAX_BACKUP_BYTES) throw Error()
      const raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      const parsed = decode(kind, raw)
      if (saved.revisions[saved.active]?.raw === raw) setMessage('هذه النسخة معروضة بالفعل')
      else setPreview({ raw, count: isNotes ? parsed.length : parsed.debts.length + parsed.expenses.length + parsed.commitments.length })
    } catch { setMessage('اختر ملف تصدير صالحًا للتطبيق، حتى 8 ميغابايت. لم تتغير البيانات.') }
    finally { setBusy(false) }
  }
  async function combineNotes() {
    try {
      const merged = mergeNotes(revision.raw, preview.raw)
      await save(preview.raw, merged)
    } catch { setMessage('تعذّر جمع النسختين. لم تُحذف أي ملاحظة.') }
  }
  async function save(change, merged) {
    setBusy(true)
    try {
      setSaved(await commitSource(account, saved.serial, change, merged))
      setPreview(null); setMessage(change === -1 ? 'فُصلت النسخ المحلية' : 'حُفظت النسخة على الجهاز')
    } catch { setMessage('تعذّر تأكيد الحفظ. افحص المساحة وأعد فتح السجل للتحقق من أحدث نسخة.') }
    finally { setBusy(false) }
  }
  const revision = saved?.revisions[saved.active]
  return <div className="mt-3 space-y-3 text-sm">
    <p>صدّر ملف JSON من <a href={'https://' + kind + '.3bot.dev/'} target="_blank" rel="noopener noreferrer" className="underline">{title} ↗</a> ثم اختره هنا. السجل يجمع بيانات رفيقي الحالية وآخر نسخة تختارها. التعديل ينشئ نسخة محلية جديدة ولا يغيّر التطبيق الأصلي. أعد الاستيراد عند التحديث.</p>
    <p>تبقى النسخ المستوردة في هذا المتصفح حتى بعد تسجيل الخروج، ضمن سجل كل حساب، خارج النسخ الاحتياطي والمزامنة السحابية. احتفظ بملفاتك الأصلية. {isNotes ? 'تُجمع النصوص المتطابقة في العرض فقط وتُستبعد المحذوفات.' : 'الرصيد يخص Salary وحده لتجنب تكرار العمليات أو جمع العملات المختلفة.'}</p>
    <input type="file" className="block w-full" accept=".json,application/json" aria-label={'استيراد ' + title} disabled={!saved || busy} onChange={choose} />
    {preview && <div className="p-3 rounded-xl bg-sand-100">
      <p>ملف {title} · {preview.count} {isNotes ? 'ملاحظة نشطة' : 'سجلًا مع إعدادات الراتب'}. سيبقى الأصل والإصدارات السابقة متاحة.</p>
      <button type="button" className="font-bold underline p-2" disabled={busy} onClick={() => save(preview.raw)}>{revision ? 'عرض الملف كنسخة مستقلة' : 'دمج على الجهاز'}</button>
      {revision && isNotes && <button type="button" className="underline p-2" disabled={busy} onClick={combineNotes}>جمع الدفترين والاحتفاظ بالأحدث لكل معرّف</button>}
      <button type="button" disabled={busy} onClick={() => setPreview(null)}>إلغاء</button>
    </div>}
    <p role="status">{message}</p>
    {revision && <div>
      <button type="button" className="font-bold underline p-2" onClick={() => {
        const a = document.createElement('a')
        a.download = title + '-local.json'
        a.href = URL.createObjectURL(new Blob([revision.raw], { type: 'application/json' }))
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      }}>تصدير نسخة {title}</button>
      <label>النسخة المعروضة
        <select className="w-full p-2 bg-sand-100 rounded-xl" value={saved.active} disabled={busy} onChange={e => save(Number(e.target.value))}>
          {saved.revisions.map((r,i) => <option key={i} value={i}>{i + 1} · {new Date(r.at).toLocaleString('ar-SA')}</option>)}
        </select>
      </label>
      <button type="button" disabled={busy} className="underline py-2" onClick={() => {
        if (window.confirm('إزالة كل النسخ المستوردة لهذا التطبيق من هذا السجل فقط؟ لن تتغير بيانات التطبيق الأصلي.')) save(-1)
      }}>إزالة النسخ المستوردة من هذا الجهاز</button>
    </div>}
    <Records key={saved?.serial} busy={busy} edit={(...args) => save(revise(revision.raw, ...args))} notes={isNotes} imported={revision ? decode(kind, revision.raw) : null} />
  </div>
}

function Records({ notes, imported, edit, busy }) {
  const [term, setTerm] = useState('')
  const [limit, setLimit] = useState(30)
  const enabled = useEnabledModules().map(m => m.id)
  const [local] = useStore('agenda','notes',[])
  const [transactions] = useStore('finance','transactions',[])
  const [settings] = useStore('finance','settings',{})
  const [debts] = useStore('debts','items',[])
  const [payments] = useStore('debts','payments',[])
  const rows = notes ? notebook(local, imported || []) : ledger({
    transactions: enabled.includes('finance') ? transactions : [],
    debts: enabled.includes('debts') ? debts : [], payments, currency: settings?.currency || 'SAR',
  }, imported)
  const result = rows.filter(r => [r.text,...r.sources].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
  return <>
    <input className="w-full p-3 rounded-xl border border-sand-200" type="search" placeholder="بحث في السجل الموحّد" aria-label="بحث في السجل الموحّد" value={term} onChange={e => { setTerm(e.target.value); setLimit(30) }} />
    <p>{result.length} نتيجة</p>
    {result.slice(0,limit).map((r,i) => <div key={r.ids?.length ? JSON.stringify(r.ids) : i} className="border-t border-sand-200 py-2">
      <b>{r.sources.join(' · ')}</b><p className="whitespace-pre-wrap break-words" dir="auto">{r.text}</p>
      {r.payment && <button type="button" disabled={busy} className="underline py-2" onClick={() => edit(...r.payment)}>
        {r.payment[2] ? 'إلغاء علامة الدفع' : 'تعليم كمدفوع'}
      </button>}
      {r.ids?.map((id, index) => <details key={id}>
        <summary className="cursor-pointer py-2 underline">تعديل ملاحظة Notes {r.ids.length > 1 ? index + 1 : ''}</summary>
        <form onSubmit={e => {
          e.preventDefault()
          const value = e.currentTarget.elements.content.value
          if (value.trim() && value !== r.text) edit('notes', id, value)
        }}>
          <textarea className="w-full border rounded-xl p-2" rows={5} name="content" aria-label="نص الملاحظة" defaultValue={r.text} required />
          <button type="submit" className="p-2 font-bold" disabled={busy}>حفظ نسخة جديدة</button>
        </form>
      </details>)}
    </div>)}
    {limit < result.length && <button type="button" onClick={() => setLimit(n => n+30)}>عرض المزيد</button>}
  </>
}
