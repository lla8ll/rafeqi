import { useEffect, useState } from 'react'
import { Megaphone, X } from 'lucide-react'
import { supabase, cloudEnabled } from '../core/supabase.js'

/** إعلان عام من لوحة الإدارة — يُغلق على الجهاز لكل نص إعلان */
export default function AnnouncementBar() {
  const [text, setText] = useState('')
  useEffect(() => {
    if (!cloudEnabled) return
    supabase.from('app_settings').select('value').eq('key', 'announcement').maybeSingle()
      .then(({ data }) => {
        const v = data?.value
        if (v?.active && v.text && localStorage.getItem('rafeqi-announcement-dismissed') !== v.text) setText(v.text)
      })
      .catch(() => {})
  }, [])
  if (!text) return null
  return (
    <div role="status" className="mx-auto max-w-md px-4 pt-3 print:hidden">
      <div className="flex items-start gap-2 rounded-2xl bg-ember-50 border border-ember-100 px-3 py-2.5 text-sm font-bold">
        <Megaphone size={16} className="shrink-0 mt-0.5 text-ember-600" />
        <p className="flex-1 leading-relaxed">{text}</p>
        <button type="button" aria-label="إغلاق الإعلان" className="shrink-0 text-ink/50"
          onClick={() => { localStorage.setItem('rafeqi-announcement-dismissed', text); setText('') }}>
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
