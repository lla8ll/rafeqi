import { NavLink } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { cx } from './ui.jsx'

export default function BottomNav({ modules, onPlus }) {
  const items = modules
    .filter((m) => m.navPlacement === 'bottom')
    .flatMap((m) => (m.navItems.length ? m.navItems : [{ path: `/${m.id}`, label: m.title, icon: m.icon, order: m.order }]))
    .sort((a, b) => a.order - b.order)
    .slice(0, 4)
  const half = Math.ceil(items.length / 2)
  const link = (it) => (
    <NavLink key={it.path} to={it.path} end={it.path === '/'}
      className={({ isActive }) => cx('flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold h-full', isActive ? 'text-maroon-700' : 'text-ink/45')}>
      {({ isActive }) => (<>
        <span className={cx('grid place-items-center h-7 w-12 rounded-full transition', isActive && 'bg-maroon-50')}><it.icon size={21} strokeWidth={isActive ? 2.4 : 2} /></span>
        {it.label}
      </>)}
    </NavLink>
  )
  return (
    <nav aria-label="التنقل الرئيسي" className="brand-nav print:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-sand-200 pb-safe">
      <div className="relative flex items-stretch h-[var(--nav-h)] max-w-2xl mx-auto px-1">
        {items.slice(0, half).map(link)}
        <div className="w-16 shrink-0 grid place-items-center">
          <button onClick={onPlus} aria-label="إضافة سريعة"
            className="-mt-7 size-14 rounded-full brand-quick-add text-white grid place-items-center active:scale-95 transition ring-4 ring-sand-50">
            <Plus size={28} strokeWidth={2.6} />
          </button>
        </div>
        {items.slice(half).map(link)}
      </div>
    </nav>
  )
}
