import LayoutEditor from './LayoutEditor.jsx'
import { useLayout } from '../core/layout.js'
import { NavLink } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { cx } from './ui.jsx'

export default function BottomNav({ modules, onPlus }) {
  const { selected } = useLayout(modules, 'shortcuts')
  const items = [...modules.find(m => m.id === 'home').navItems, ...selected]
  const half = Math.ceil(items.length / 2)
  const link = (it) => (
    <NavLink key={it.path} to={it.path} end={it.path === '/'}
      className={({ isActive }) => cx('min-w-0 flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold h-full', isActive ? 'text-maroon-700' : 'text-ink/45')}>
      {({ isActive }) => (<>
        <span className={cx('grid place-items-center h-7 w-12 rounded-full transition', isActive && 'bg-maroon-50')}><it.icon size={21} strokeWidth={isActive ? 2.4 : 2} /></span>
        <span className="max-w-full truncate">{it.label}</span>
      </>)}
    </NavLink>
  )
  return (
    <nav aria-label="التنقل الرئيسي" className="brand-nav print:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-sand-200 pb-safe">
      <div className="relative flex items-stretch h-[var(--nav-h)] max-w-2xl mx-auto px-1">
        <div className="flex flex-1 min-w-0">{items.slice(0, half).map(link)}</div>
        <div className="w-16 shrink-0 flex flex-col items-center">
          <button onClick={onPlus} aria-label="إضافة سريعة"
            className="-mt-4 size-11 shrink-0 rounded-full brand-quick-add text-white grid place-items-center active:scale-95 transition ring-4 ring-sand-50">
            <Plus size={24} strokeWidth={2.6} />
          </button>
          <LayoutEditor modules={modules} kind="shortcuts" inBar />
        </div>
        <div className="flex flex-1 min-w-0">{items.slice(half).map(link)}</div>
      </div>
    </nav>
  )
}
