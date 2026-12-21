import { useRef, useState } from 'react'
import { ShieldCheck, Download, Upload, Eye, EyeOff, Lock, TriangleAlert } from 'lucide-react'
import { Button, Sheet, Field, Input, Checkbox, cx } from '../../components/ui.jsx'
import { exportBackup, importBackup } from '../../core/storage.js'
import { BackupError, MIN_PASSWORD_LENGTH, BACKUP_EXT, LEGACY_BACKUP_EXT, backupFileName, encryptBackup, decryptBackup, readBackupHeader } from '../../core/backup.js'
import { formatCount } from '../../core/plural.js'

const APP_VERSION = typeof __APP_VERSION__ === 'undefined' ? null : __APP_VERSION__

const errText = (e) => (e instanceof BackupError ? e.message : `تعذّرت العملية: ${e?.message || 'خطأ غير متوقع'}`)
const fmtWhen = (iso) => {
  const d = iso ? new Date(iso) : null
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString('ar-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'غير معروف'
}

function PasswordInput({ value, onChange, placeholder, autoComplete, show, onToggle, ...p }) {
  return (
    <div className="relative">
      <Input type={show ? 'text' : 'password'} dir="auto" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} spellCheck={false} autoCapitalize="off" autoCorrect="off" className="pe-11" {...p} />
      <button type="button" aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} onClick={onToggle} className="absolute inset-y-0 end-0 w-11 grid place-items-center text-ink/50">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}

function ErrorLine({ text }) {
  return text ? <p role="alert" className="text-sm font-bold text-red-700 bg-red-50 border border-red-100 rounded-xl px-3 py-2 mt-3">{text}</p> : null
}

/** بطاقة «النسخ الاحتياطي المشفّر»: تصدير واستعادة ملف .rafeqi محميّ بكلمة مرور (وتُقبل ملفات .yawmi القديمة) */
export default function EncryptedBackup({ onToast }) {
  const fileRef = useRef()
  // ---- تصدير ----
  const [expOpen, setExpOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  // ---- استعادة ----
  const [imp, setImp] = useState(null) // { bytes, name, head }
  const [ipw, setIpw] = useState('')
  const [dec, setDec] = useState(null) // { payload, summary }
  const [mode, setMode] = useState('merge')
  const [ack, setAck] = useState(false)

  const closeExport = () => { if (busy) return; setExpOpen(false); setPw(''); setPw2(''); setErr(''); setShow(false) }
  const resetImport = () => { setImp(null); setIpw(''); setDec(null); setMode('merge'); setAck(false); setErr(''); setShow(false) }
  const closeImport = () => { if (!busy) resetImport() }

  const pwProblem = !pw ? 'password-required' : pw.length < MIN_PASSWORD_LENGTH ? 'short' : pw !== pw2 ? 'mismatch' : null

  const doExport = async () => {
    if (pwProblem === 'short') return setErr(`كلمة المرور قصيرة؛ الحد الأدنى ${MIN_PASSWORD_LENGTH} أحرف.`)
    if (pwProblem === 'mismatch') return setErr('كلمتا المرور غير متطابقتين.')
    if (pwProblem) return setErr('يرجى إدخال كلمة المرور.')
    setBusy(true); setErr('')
    try {
      const bytes = await encryptBackup(await exportBackup(), pw, { appVersion: APP_VERSION })
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
      const a = document.createElement('a'); a.href = url; a.download = backupFileName(); a.click()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      setBusy(false); setExpOpen(false); setPw(''); setPw2(''); setShow(false)
      try { localStorage.setItem('rafeqi:core:lastBackupAt', JSON.stringify(Date.now())) } catch { /* ignore */ }
      onToast('تم تنزيل النسخة الاحتياطية المشفّرة ✓ — احتفظ بكلمة المرور؛ لا يمكن استرجاعها')
    } catch (e) { setErr(errText(e)); setBusy(false) }
  }

  const pick = async (file) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const head = readBackupHeader(bytes)
      setImp({ bytes, name: file.name, head }); setIpw(''); setDec(null); setErr(''); setMode('merge'); setAck(false)
    } catch (e) { onToast(errText(e)) }
  }

  const unlock = async () => {
    if (!ipw) return setErr('يرجى إدخال كلمة المرور.')
    setBusy(true); setErr('')
    try { setDec(await decryptBackup(imp.bytes, ipw)) } catch (e) { setErr(errText(e)) }
    setBusy(false)
  }

  const restore = async () => {
    setBusy(true); setErr('')
    try {
      await importBackup(dec.payload, { mode })
      setBusy(false); resetImport()
      onToast(mode === 'replace' ? 'تمت استعادة النسخة واستبدال البيانات ✓' : 'تمت استعادة النسخة ودمجها مع بياناتك ✓')
    } catch (e) { setErr(errText(e)); setBusy(false) }
  }

  return (
    <div className="rounded-2xl border border-maroon-100 bg-maroon-50/50 p-3 space-y-2">
      <p className="font-extrabold flex items-center gap-1.5 text-sm"><ShieldCheck size={18} className="text-maroon-700 shrink-0" />نسخة احتياطية مشفّرة بكلمة مرور</p>
      <p className="text-xs text-ink/60 leading-relaxed">تُشفَّر بياناتك وصورك وتسجيلاتك على جهازك قبل التنزيل (AES-256 مع PBKDF2)، ولا تُرسل إلى أي جهة. إن نسيت كلمة المرور فلا يمكن استرجاع النسخة.</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="soft" className="px-2 text-sm whitespace-nowrap" aria-label="تصدير مشفّر" onClick={() => setExpOpen(true)}><Download size={17} />تصدير</Button>
        <Button variant="soft" className="px-2 text-sm whitespace-nowrap" aria-label="استعادة مشفّرة" onClick={() => fileRef.current?.click()}><Upload size={17} />استعادة</Button>
      </div>
      <input ref={fileRef} type="file" accept={`${BACKUP_EXT},${LEGACY_BACKUP_EXT},application/octet-stream`} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = '' }} />

      <Sheet open={expOpen} onClose={closeExport} title="تصدير نسخة مشفّرة"
        footer={<Button className="w-full" disabled={busy || !pw || !pw2} onClick={doExport}><Lock size={17} />{busy ? 'جارٍ التشفير…' : 'تشفير وتنزيل'}</Button>}>
        <div className="space-y-3 pt-1">
          <Field label="كلمة المرور" hint={`${MIN_PASSWORD_LENGTH} أحرف على الأقل — يُفضّل جملة طويلة يسهل عليك تذكّرها`}>
            <PasswordInput value={pw} onChange={(v) => { setPw(v); setErr('') }} autoComplete="new-password" show={show} onToggle={() => setShow(!show)} />
          </Field>
          <Field label="تأكيد كلمة المرور">
            <PasswordInput value={pw2} onChange={(v) => { setPw2(v); setErr('') }} autoComplete="new-password" show={show} onToggle={() => setShow(!show)} />
          </Field>
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 flex gap-1.5"><TriangleAlert size={15} className="shrink-0 mt-0.5" />لا يحتفظ «رفيقي» بكلمة المرور ولا يستطيع استرجاعها. احفظها في مكان آمن؛ فبدونها تتعذّر استعادة النسخة.</p>
        </div>
        <ErrorLine text={err} />
      </Sheet>

      <Sheet open={!!imp} onClose={closeImport} title={dec ? 'تأكيد الاستعادة' : 'استعادة نسخة مشفّرة'}
        footer={dec
          ? <Button className="w-full" variant={mode === 'replace' ? 'danger' : 'primary'} disabled={busy || (mode === 'replace' && !ack)} onClick={restore}>{busy ? 'جارٍ الاستعادة…' : mode === 'replace' ? 'استبدال بياناتي بالنسخة' : 'دمج النسخة مع بياناتي'}</Button>
          : <Button className="w-full" disabled={busy || !ipw} onClick={unlock}><Lock size={17} />{busy ? 'جارٍ فكّ التشفير…' : 'فكّ التشفير ومعاينة النسخة'}</Button>}>
        {imp && (
          <div className="space-y-3 pt-1 text-sm">
            <div className="rounded-xl bg-white border border-sand-200 p-3 space-y-1">
              <p className="font-bold truncate" dir="ltr">{imp.name}</p>
              <p className="text-xs text-ink/60">تاريخ النسخة: <b>{fmtWhen(imp.head.createdAt)}</b>{imp.head.appVersion ? <> · إصدار التطبيق: <bdi dir="ltr">v{imp.head.appVersion}</bdi></> : null}</p>
              {imp.head.meta && <p className="text-xs text-ink/60">المحتوى: {formatCount(imp.head.meta.keys, 'record')}{imp.head.meta.files ? ` و${formatCount(imp.head.meta.files, 'file')} (صور/تسجيلات)` : ''}</p>}
            </div>
            {!dec ? (
              <Field label="كلمة مرور النسخة">
                <PasswordInput value={ipw} onChange={(v) => { setIpw(v); setErr('') }} autoComplete="off" show={show} onToggle={() => setShow(!show)} onKeyDown={(e) => { if (e.key === 'Enter' && ipw && !busy) unlock() }} />
              </Field>
            ) : (
              <>
                <p className="text-emerald-700 font-bold">✓ تم فكّ التشفير والتحقق من النسخة: {formatCount(dec.summary.keys, 'record')}{dec.summary.files ? ` و${formatCount(dec.summary.files, 'file')}` : ''}.</p>
                <p className="font-bold">كيف تريد الاستعادة؟</p>
                {[['merge', 'دمج مع بياناتي الحالية', 'تبقى بياناتك الحالية، وتُضاف عناصر النسخة (عند تطابق العنصر تُعتمد نسخة الملف).'], ['replace', 'استبدال كامل', 'تُحذف بيانات هذا الجهاز الحالية وتُستبدل بمحتوى النسخة كما هو.']].map(([id, t, d]) => (
                  <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => { setMode(id); setAck(false) }}
                    className={cx('w-full text-start rounded-xl border p-3', mode === id ? (id === 'replace' ? 'border-red-300 bg-red-50' : 'border-maroon-300 bg-maroon-50') : 'border-sand-200 bg-white')}>
                    <p className="font-extrabold">{t}</p><p className="text-xs text-ink/60 mt-0.5">{d}</p>
                  </button>
                ))}
                {mode === 'replace' && <div className="flex items-start gap-2.5"><Checkbox checked={ack} onChange={setAck} label="تأكيد الاستبدال" /><span className="text-sm font-bold text-red-700 leading-snug" onClick={() => setAck(!ack)}>أفهم أن بياناتي الحالية على هذا الجهاز ستُحذف نهائيًا</span></div>}
              </>
            )}
            <ErrorLine text={err} />
          </div>
        )}
      </Sheet>
    </div>
  )
}
