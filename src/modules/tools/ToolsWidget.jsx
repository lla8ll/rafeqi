import { useNavigate } from 'react-router-dom'
import { Wrench, ImageDown, FileStack, QrCode, KeyRound } from 'lucide-react'
import { Card } from '../../components/ui.jsx'

const SHORTCUTS = [
  { id: 'image', label: 'ضغط صورة', icon: ImageDown },
  { id: 'pdf', label: 'صور إلى PDF', icon: FileStack },
  { id: 'qr', label: 'رمز QR', icon: QrCode },
  { id: 'password', label: 'كلمة مرور', icon: KeyRound },
]

/** ويدجت صغيرة في الرئيسية: اختصارات أدوات محلية */
export default function ToolsWidget() {
  const nav = useNavigate()
  return (
    <Card className="p-3 border-maroon-100 bg-gradient-to-l from-maroon-50 to-white">
      <button type="button" className="w-full text-start" onClick={() => nav('/tools')}>
        <p className="font-extrabold flex items-center gap-1.5">
          <Wrench size={18} className="text-maroon-700" />
          أدواتي
          <span className="text-xs font-bold text-ink/50">· محلية 100٪، بلا رفع ملفات</span>
        </p>
      </button>
      <div className="grid grid-cols-4 gap-1.5 mt-2.5">
        {SHORTCUTS.map((s) => {
          const Icon = s.icon
          return (
            <button key={s.id} type="button" onClick={() => nav(`/tools?tool=${s.id}`)}
              className="rounded-xl bg-white border border-sand-200 px-1 py-2 text-center transition active:scale-95 hover:bg-sand-100">
              <Icon size={19} className="mx-auto text-maroon-700" />
              <span className="block text-[11px] font-bold mt-1 leading-tight">{s.label}</span>
            </button>
          )
        })}
      </div>
    </Card>
  )
}
