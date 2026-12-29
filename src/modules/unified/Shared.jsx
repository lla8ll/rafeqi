import { suiteTitle } from '../home/suite.js'
import { Link } from 'react-router-dom'
import { useEnabledModules } from '../../core/modules.js'
import { useCollection } from '../../core/storage.js'
import { firstPath } from '../../core/layout.js'

export function Siblings({ ids }) {
  const modules = useEnabledModules()
  const links = modules.filter(m => ids.includes(m.id))
  if (!links.length) return null
  return <nav className="flex flex-wrap gap-2 mb-3" aria-label="الأقسام المرتبطة">
    {links.map(m => <Link key={m.id} to={firstPath(m)} className="rounded-xl bg-sand-100 px-4 py-2 font-bold text-sm">{suiteTitle(m)}</Link>)}
  </nav>
}

// No duplicate packing records. Trip bags and general lists keep their original IDs.
export function SharedPacking({ trips = false }) {
  const modules = useEnabledModules()
  if (!modules.some(m => m.id === (trips ? 'travel' : 'packing'))) return null
  return trips ? <TripBags /> : <Lists />
}

function Group({ title, items, toggle, to }) {
  return <details className="rounded-2xl border border-sand-200 p-3 mb-2">
    <summary className="cursor-pointer font-bold">{title} · {items.filter(i => i.done).length} / {items.length}</summary>
    {items.map(i => <label key={i.id} className="flex gap-2 py-2 items-center">
      <input type="checkbox" checked={!!i.done} onChange={() => toggle(i.id)} />
      {[i.traveler || i.group, i.name || i.label].filter(Boolean).join(' · ')}
    </label>)}
    <Link to={to} className="inline-block underline py-2">فتح للتعديل</Link>
  </details>
}

function TripBags() {
  const trips = useCollection('travel', 'trips')
  return trips.items.map(t => <Group key={t.id} title={'شنطة ' + t.destination}
    items={t.packing || []} to={'/travel/' + encodeURIComponent(t.id)}
    toggle={id => trips.update(t.id, x => ({ packing: x.packing.map(i => i.id === id ? { ...i, done: !i.done } : i) }))} />)
}

function Lists() {
  const lists = useCollection('packing', 'lists')
  const items = useCollection('packing', 'items')
  return lists.items.map(l => <Group key={l.id} title={l.title} items={items.items.filter(i => i.listId === l.id)}
    to={'/packing?list=' + encodeURIComponent(l.id)}
    toggle={id => items.update(id, i => ({ done: !i.done }))} />)
}
