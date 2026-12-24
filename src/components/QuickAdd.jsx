import { useNavigate } from 'react-router-dom'
import { Sheet, brandAccent } from './ui.jsx'

export default function QuickAdd({ open, onClose, modules }) {
  const nav = useNavigate()
  const actions = modules.flatMap((m) => (m.quickAdd || []).map((a) => ({ ...a, color: a.color || m.color, key: `${m.id}:${a.to}` })))
  return (
    <Sheet open={open} onClose={onClose} title="إضافة سريعة">
      <div className="grid grid-cols-3 gap-3 pb-2">
        {actions.map((a) => (
          <button key={a.key} onClick={() => { onClose(); nav(a.to) }}
            className="flex flex-col items-center gap-2 rounded-2xl bg-white border border-sand-200 p-3 active:scale-95 transition">
            <span className="grid place-items-center size-11 rounded-xl text-white" style={{ background: brandAccent(a.color) }}><a.icon size={21} /></span>
            <span className="text-xs font-bold text-center leading-tight">{a.label}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
