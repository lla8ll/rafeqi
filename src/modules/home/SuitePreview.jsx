import { useState } from 'react'
import { Link } from 'react-router-dom'
import { firstPath } from '../../core/layout.js'
import { suiteGroups } from './suite.js'

export default function SuitePreview({ tiles }) {
  const [open, setOpen] = useState(false)
  const groups = suiteGroups(tiles)
  return (
    <details className="rounded-2xl border border-sand-200 p-4" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-extrabold">معاينة دليل 3BOT · {groups.length} وجهة</summary>
      {open && <>
        <p className="my-3 text-sm text-ink/70">الروابط بعلامة ↗ تفتح تطبيقًا مستقلًا. الأقسام الفرعية تفتح داخل رفيقي وتبقى بياناتها في مكانها.</p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {groups.map(g => (
            <li key={g.id} className="rounded-xl bg-sand-100 p-3">
              {g.href
                ? <a className="block py-2 font-bold" href={g.href} target="_blank" rel="noopener noreferrer">{g.title} ↗</a>
                : <Link className="block py-2 font-bold" to={firstPath(g)}>{g.title}</Link>}
              {g.children.map(m => <Link className="block border-t border-sand-200 py-2 text-sm" key={m.id} to={firstPath(m)}>{m.title}</Link>)}
            </li>
          ))}
        </ul>
      </>}
    </details>
  )
}
