import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Star, X, Camera, Trash2, ImageOff } from 'lucide-react'
import { useBlobUrl } from '../core/storage.js'

export function cx(...a) { return a.filter(Boolean).join(' ') }

// Only remap the old common module accent; preserve section-specific and user colors.
export function brandAccent(color) { return color === '#7a1f2b' ? '#30318c' : color }

/** إطار الصفحة: رأس ثابت + محتوى */
export function Page({ title, subtitle, back, actions, children, icon: Icon, accent = '#30318c', flush }) {
  const nav = useNavigate()
  return (
    <div className="min-h-full pb-nav">
      <header className="print:hidden sticky top-0 z-30 bg-sand-50/90 backdrop-blur-md pt-safe border-b border-sand-200/70">
        <div className="flex items-center gap-3 px-4 h-14">
          {back && (
            <button aria-label="رجوع" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} className="-ms-1 grid place-items-center size-9 rounded-full hover:bg-sand-200 active:scale-95">
              {/* في RTL سهم الرجوع يشير لليمين */}
              <ArrowRight size={22} />
            </button>
          )}
          {Icon && !back && (
            <span className="grid place-items-center size-9 rounded-xl text-white shadow-sm" style={{ background: brandAccent(accent) }}><Icon size={19} /></span>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-extrabold leading-tight truncate">{title}</h1>
            {subtitle && <p className="text-xs text-ink/60 truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-1">{actions}</div>
        </div>
      </header>
      <main className={cx(!flush && "px-4 pt-4 print:p-0", "max-w-2xl mx-auto print:max-w-none")}>{children}</main>
    </div>
  )
}

export function Card({ className, children, ...p }) {
  return <div className={cx('rounded-2xl bg-white brand-card border border-sand-200/70', className)} {...p}>{children}</div>
}

export function Button({ variant = 'primary', size = 'md', className, children, ...p }) {
  const v = {
    primary: 'brand-primary bg-maroon-700 text-white',
    ember: 'bg-ember-700 text-white hover:bg-ember-800',
    soft: 'bg-maroon-50 text-maroon-700 hover:bg-maroon-100',
    ghost: 'bg-transparent text-ink/80 hover:bg-sand-200',
    outline: 'border border-sand-200 bg-white text-ink hover:bg-sand-100',
    danger: 'bg-red-50 text-red-700 hover:bg-red-100',
  }[variant]
  const s = { sm: 'h-8 px-3 text-sm', md: 'h-11 px-4', lg: 'h-12 px-5 text-lg' }[size]
  return <button className={cx('inline-flex items-center justify-center gap-2 rounded-xl font-bold transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none', v, s, className)} {...p}>{children}</button>
}

export function IconButton({ label, className, children, ...p }) {
  return <button aria-label={label} title={label} className={cx('grid place-items-center size-9 rounded-full hover:bg-sand-200 active:scale-95 text-ink/80', className)} {...p}>{children}</button>
}

const sheetStack = [] // Esc يغلق النافذة العليا فقط حين تتداخل النوافذ
export function Sheet({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return
    const id = {}
    sheetStack.push(id)
    const onKey = (e) => e.key === 'Escape' && sheetStack[sheetStack.length - 1] === id && onClose?.()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); sheetStack.splice(sheetStack.indexOf(id), 1); document.body.style.overflow = sheetStack.length ? 'hidden' : '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-ink/40 fade-in" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-sand-50 rounded-t-3xl sm:rounded-3xl shadow-2xl sheet-up">
        <div className="flex items-center gap-2 px-5 pt-4 pb-2">
          <div className="absolute top-2 inset-x-0 mx-auto w-10 h-1 rounded-full bg-sand-200 sm:hidden" />
          <h2 className="flex-1 text-lg font-extrabold">{title}</h2>
          <IconButton label="إغلاق" onClick={onClose}><X size={20} /></IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-4 flex-1">{children}</div>
        {footer && <div className="px-5 pt-2 pb-[calc(16px+var(--safe-bottom))] border-t border-sand-200 bg-sand-50 rounded-b-3xl">{footer}</div>}
        {!footer && <div className="pb-[var(--safe-bottom)]" />}
      </div>
    </div>
  )
}

export function Field({ label, hint, children }) {
  return (
    <label className="block mb-3">
      <span className="block text-sm font-bold mb-1 text-ink/80">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink/50 mt-1">{hint}</span>}
    </label>
  )
}

const inputCls = 'brand-field w-full rounded-xl border bg-white px-3 h-11 outline-none focus:border-maroon-300 focus:ring-2 focus:ring-maroon-100'
export const Input = (p) => <input {...p} className={cx(inputCls, p.className)} />
export const Textarea = (p) => <textarea rows={3} {...p} className={cx(inputCls, 'h-auto py-2 leading-relaxed', p.className)} />
export const Select = ({ children, ...p }) => <select {...p} className={cx(inputCls, p.className)}>{children}</select>

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 p-1 bg-sand-100 rounded-2xl mb-4 overflow-x-auto no-scrollbar" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cx('flex-1 whitespace-nowrap h-9 px-3 rounded-xl text-sm font-bold transition flex items-center justify-center gap-1.5', value === t.id ? 'bg-white text-maroon-700 shadow-sm' : 'text-ink/60')}>
          {t.icon && <t.icon size={15} />}{t.label}
          {t.count != null && <span className={cx('text-[11px] rounded-full px-1.5', value === t.id ? 'bg-maroon-50' : 'bg-sand-200')}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, children, className, ...p }) {
  return <button className={cx('h-8 px-3 rounded-full text-sm font-bold border transition whitespace-nowrap', active ? 'bg-maroon-700 text-white border-maroon-700' : 'bg-white border-sand-200 text-ink/70', className)} {...p}>{children}</button>
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="text-center py-10 px-6">
      {Icon && <div className="mx-auto mb-3 grid place-items-center size-14 rounded-2xl bg-maroon-50 text-maroon-600"><Icon size={26} /></div>}
      <p className="font-extrabold">{title}</p>
      {text && <p className="text-sm text-ink/60 mt-1">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Stars({ value = 0, onChange, size = 20 }) {
  return (
    <div className="flex gap-0.5" dir="ltr" role={onChange ? 'radiogroup' : undefined} aria-label={`التقييم ${value} من 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n === value ? 0 : n)} aria-label={`${n} نجوم`} className={cx(!onChange && 'cursor-default')}>
          <Star size={size} className={n <= value ? 'fill-ember-400 text-ember-400' : 'text-sand-200 fill-sand-200'} />
        </button>
      ))}
    </div>
  )
}

export function DemoBadge({ show }) {
  if (!show) return null
  return <span className="inline-block text-[10px] font-bold rounded-full bg-ember-100 text-ember-600 px-1.5 py-0.5 align-middle">تجريبي</span>
}

export function BlobImage({ id, className, alt = '', fallback }) {
  const url = useBlobUrl(id)
  if (!url) return fallback ?? null
  return <img src={url} alt={alt} className={className} />
}

/** اختيار صورة من الكاميرا/المعرض */
export function PhotoPicker({ photoId, onPick, onClear }) {
  const ref = useRef()
  return (
    <div className="flex items-center gap-3">
      <div className="size-20 rounded-xl overflow-hidden bg-sand-100 grid place-items-center border border-sand-200">
        <BlobImage id={photoId} className="size-full object-cover" fallback={<ImageOff className="text-ink/30" />} />
      </div>
      <div className="flex flex-col gap-2">
        <Button type="button" variant="soft" size="sm" onClick={() => ref.current?.click()}><Camera size={16} />{photoId ? 'تغيير الصورة' : 'إضافة صورة'}</Button>
        {photoId && <Button type="button" variant="ghost" size="sm" onClick={onClear}><Trash2 size={16} />إزالة</Button>}
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = '' }} />
    </div>
  )
}

/** زر حذف بخطوتين (بدون نوافذ confirm المزعجة) */
export function DeleteButton({ onConfirm, label = 'حذف', className }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3000); return () => clearTimeout(t) }, [armed])
  return (
    <Button type="button" variant="danger" size="sm" aria-label={armed ? 'اضغط للتأكيد' : label || 'حذف'} title={label || 'حذف'} className={className} onClick={() => (armed ? onConfirm() : setArmed(true))}>
      <Trash2 size={15} />{armed ? 'اضغط للتأكيد' : label}
    </Button>
  )
}

export function Checkbox({ checked, onChange, label }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cx('shrink-0 size-6 rounded-lg border-2 grid place-items-center transition', checked ? 'bg-maroon-700 border-maroon-700 text-white' : 'border-sand-200 bg-white')}>
      {checked && <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="3"><path d="M4 10.5l4 4 8-9" /></svg>}
    </button>
  )
}

export function Toast({ message, onDone }) {
  useEffect(() => { if (!message) return; const t = setTimeout(onDone, 2600); return () => clearTimeout(t) }, [message, onDone])
  if (!message) return null
  return <div className="fixed z-[1100] inset-x-4 bottom-[calc(var(--nav-h)+var(--safe-bottom)+20px)] mx-auto max-w-sm rounded-2xl bg-ink text-white text-sm font-bold px-4 py-3 text-center shadow-xl fade-in" role="status">{message}</div>
}
