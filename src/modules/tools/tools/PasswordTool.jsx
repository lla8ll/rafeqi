import { useCallback, useEffect, useMemo, useState } from 'react'
import { Copy, RefreshCw, Eye, EyeOff } from 'lucide-react'
import { Button, Checkbox, cx } from '../../../components/ui.jsx'
import { generatePassword, passwordStrength } from '../logic.js'
import { LocalNote, ErrorBox, ToolCard, copyText } from './shared.jsx'

const GROUP_LABELS = [
  ['lower', 'حروف صغيرة a-z'],
  ['upper', 'حروف كبيرة A-Z'],
  ['digits', 'أرقام 0-9'],
  ['symbols', 'رموز !@#$'],
]
const BAR_COLORS = ['bg-red-500', 'bg-ember-500', 'bg-amber-400', 'bg-emerald-500', 'bg-emerald-600']

export default function PasswordTool({ prefs, setPrefs, notify }) {
  // كلمة المرور في ذاكرة الصفحة فقط — لا تُحفظ في أي تخزين أبدًا،
  // المحفوظ هو تفضيلات التوليد (الطول والمجموعات) فقط.
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(true)
  const [error, setError] = useState('')

  const options = useMemo(() => ({
    length: Math.min(64, Math.max(8, prefs.pwLength ?? 20)),
    lower: prefs.pwLower !== false,
    upper: prefs.pwUpper !== false,
    digits: prefs.pwDigits !== false,
    symbols: prefs.pwSymbols !== false,
    excludeAmbiguous: !!prefs.pwExcludeAmbiguous,
  }), [prefs])

  const regenerate = useCallback(() => {
    try {
      setPassword(generatePassword(options))
      setError('')
    } catch (e) {
      setPassword('')
      setError(e.message || 'تعذّر التوليد')
    }
  }, [options])

  useEffect(() => { regenerate() }, [regenerate])

  const strength = passwordStrength(password, options)
  const toggle = (key, prefKey) => {
    const next = { ...options, [key]: !options[key] }
    if (!next.lower && !next.upper && !next.digits && !next.symbols) {
      setError('لازم مجموعة أحرف واحدة على الأقل')
      return
    }
    setPrefs({ [prefKey]: !options[key] })
  }

  return (
    <div>
      <LocalNote>
        تُولَّد كلمة المرور على جهازك بمولّد المتصفح الآمن (crypto) ولا تُحفظ أبدًا —
        انسخها إلى مدير كلمات مرورك، فإغلاق الأداة يمحوها.
      </LocalNote>
      <ErrorBox message={error} />
      <ToolCard>
        <div className="flex items-center gap-2 rounded-xl bg-sand-100 border border-sand-200 px-3 py-3">
          <output aria-label="كلمة المرور المولّدة" dir="ltr"
            className="flex-1 min-w-0 break-all font-mono text-base font-bold text-start select-all">
            {shown ? password : '•'.repeat(password.length)}
          </output>
          <button type="button" aria-label={shown ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
            className="grid place-items-center size-9 shrink-0 rounded-full hover:bg-sand-200"
            onClick={() => setShown((s) => !s)}>
            {shown ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <div className="mt-3" role="meter" aria-label={`قوة كلمة المرور: ${strength.label}`}
          aria-valuenow={strength.score} aria-valuemin={0} aria-valuemax={4}>
          <div className="flex gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cx('h-2 flex-1 rounded-full', i < strength.score ? BAR_COLORS[strength.score] : 'bg-sand-200')} />
            ))}
          </div>
          <p className="text-xs font-bold text-ink/70 mt-1.5">
            {strength.label} · إنتروبيا تقريبية {strength.bits} بت
          </p>
        </div>

        <div className="flex gap-2 mt-3">
          <Button className="flex-1" disabled={!password} onClick={async () =>
            notify(await copyText(password) ? 'نُسخت كلمة المرور — الصقها في مكان آمن' : 'تعذّر النسخ — حدّدها وانسخها يدويًا')}>
            <Copy size={17} />نسخ فوري</Button>
          <Button variant="soft" onClick={regenerate} aria-label="توليد كلمة مرور جديدة">
            <RefreshCw size={17} />جديدة</Button>
        </div>
      </ToolCard>

      <ToolCard>
        <label className="block mb-3">
          <span className="block text-sm font-bold mb-1 text-ink/80">الطول: {options.length} حرفًا</span>
          <input type="range" min="8" max="64" step="1" value={options.length}
            aria-label="طول كلمة المرور" className="w-full accent-[#7a1f2b]"
            onChange={(e) => setPrefs({ pwLength: Number(e.target.value) })} />
        </label>
        <div className="space-y-2.5">
          {GROUP_LABELS.map(([key, label]) => (
            <div key={key} className="flex items-center gap-2.5">
              <Checkbox checked={options[key]} label={label}
                onChange={() => toggle(key, `pw${key[0].toUpperCase()}${key.slice(1)}`)} />
              <button type="button" className="text-sm font-bold text-ink/80"
                onClick={() => toggle(key, `pw${key[0].toUpperCase()}${key.slice(1)}`)}>{label}</button>
            </div>
          ))}
          <div className="flex items-center gap-2.5 pt-1 border-t border-sand-200">
            <Checkbox checked={options.excludeAmbiguous} label="استبعاد الأحرف الملتبسة"
              onChange={() => setPrefs({ pwExcludeAmbiguous: !options.excludeAmbiguous })} />
            <button type="button" className="text-sm font-bold text-ink/80"
              onClick={() => setPrefs({ pwExcludeAmbiguous: !options.excludeAmbiguous })}>
              استبعاد الملتبسة (I l 1 O 0)
            </button>
          </div>
        </div>
      </ToolCard>
    </div>
  )
}
