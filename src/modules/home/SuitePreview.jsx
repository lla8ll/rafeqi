import { useState } from 'react'
import { Link } from 'react-router-dom'
import { firstPath } from '../../core/layout.js'
import { suiteGroups } from './suite.js'

export default function SuitePreview({ tiles, full=false }) {
  const [open, setOpen] = useState(false)
  const groups = suiteGroups(tiles)
  const label='دليل 3BOT · '+groups.length+' تطبيقًا'
  const list=<>
    <p className="my-4 text-sm text-ink/70">افتح التطبيق لتثبيته من المتصفح. تظل بيانات أقسام رفيقي في متصفحك. للتطبيقات الخارجية ↗ تخزين منفصل.</p>
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {groups.map(g => (
        <li key={g.id} className="rounded-2xl border border-sand-200 p-3">
          {g.href ? <a className="block py-3 font-bold" href={g.href} rel="noopener noreferrer">{g.title} ↗</a>
           : <a className="flex items-center gap-2 py-3 font-bold" href={g.legacy ? firstPath(g) : '/apps/'+g.id+'/'}>
             <g.icon size={22} color={g.color} className="shrink-0"/>{g.title}</a>}
          {g.integration && <a className="block border-t border-sand-200 py-3 text-sm" href={'/apps/'+g.id+'/'+g.integration.toLowerCase()}>{g.integration}</a>}
          {g.children.filter(m=>!['prayer','adhkar'].includes(m.id)).map(m => <a className="block border-t border-sand-200 py-3 text-sm" key={m.id}
            href={('/apps/'+g.id)+firstPath(m)}>{m.title}</a>)}
        </li>
      ))}
    </ul>
  </>
  if(full) return <main className="max-w-3xl mx-auto px-4 pt-6 pb-36">
    <Link to="/" className="text-sm">العودة إلى رفيقي</Link>
    <h1 className="font-extrabold text-2xl mt-4">{label}</h1>{list}
  </main>
  return <details className="rounded-2xl border border-sand-200 p-4" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer font-extrabold">{label}</summary>
    {open && <><Link className="block mt-3 font-bold underline" to="/apps">عرض كل التطبيقات</Link>{list}</>}
  </details>
}
