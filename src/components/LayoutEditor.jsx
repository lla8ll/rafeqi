import { createPortal } from 'react-dom'
import { useState } from 'react'
import { ArrowUp, ArrowDown, Plus, Minus, SlidersHorizontal, RotateCcw } from 'lucide-react'
import { useLayout } from '../core/layout.js'
import { Button, Card, Sheet } from './ui.jsx'

export default function LayoutEditor({ modules, kind, compact = false, inBar = false }) {
  const layout = useLayout(modules, kind)
  const [draft, setDraft] = useState(null)
  const nav = kind === 'shortcuts'
  const title = nav ? 'تخصيص الشريط السفلي' : 'تخصيص ملخّص يومك'
  const close = () => setDraft(null)
  const items = draft?.filter(item => layout.options.some(o => o.id === item.id)) ?? []
  const available = layout.options.filter(o => !items.some(item => item.id === o.id))
  const full = items.length >= layout.limit
  function move(i, delta) {
    const next = [...items]
    next.splice(i + delta, 0, ...next.splice(i, 1))
    setDraft(next)
  }
  const action = 'grid place-items-center size-10 shrink-0 rounded-xl text-maroon-700 hover:bg-maroon-50 disabled:opacity-25'
  return (
    <>
      {inBar ? (
        <button type="button" aria-label="تعديل اختصارات الشريط" aria-haspopup="dialog"
          onClick={() => setDraft(layout.selected)}
          className="flex items-center justify-center gap-1 w-full flex-1 text-xs font-bold text-maroon-700 rounded-xl hover:bg-maroon-50">
          <SlidersHorizontal size={13} />تعديل
        </button>
      ) : (
      <Button variant="soft" aria-label={title} onClick={() => setDraft(layout.selected)}>
        <SlidersHorizontal size={17} />{compact ? 'تخصيص' : title}
      </Button>
      )}
      {createPortal(<Sheet open={draft !== null} title={title} onClose={close} footer={
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => { layout.save(items); close() }}>حفظ</Button>
          <Button variant="ghost" onClick={() => setDraft(layout.defaults)}><RotateCcw size={16} />استعادة الافتراضي</Button>
        </div>
      }>
        <p className="text-sm text-ink/60 mb-3">{nav
          ? 'اختر حتى ٣ اختصارات ورتّبها من اليمين إلى اليسار. الرئيسية والإضافة السريعة ثابتتان.'
          : 'اختر البطاقات التي تهمّك، واستخدم الأسهم لترتيبها من الأعلى إلى الأسفل.'}</p>
        <h3 className="font-bold mb-2" aria-live="polite">المختارة ({items.length})</h3>
        <Card className="divide-y divide-sand-200">
          {!items.length && <p className="p-3 text-sm text-ink/60">يمكنك الإضافة من القائمة أدناه</p>}
          {items.map((item, i) => {
            const name = item.label || item.title
            return (
              <div key={item.id} className="flex items-center p-1.5 text-sm font-bold">
                <item.icon size={18} className="mx-1.5 shrink-0 text-maroon-700" />
                <span className="flex-1">{name}</span>
                <button className={action} aria-label={'تقديم ' + name} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
                <button className={action} aria-label={'تأخير ' + name} disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
                <button className={action} aria-label={'إزالة ' + name} onClick={() => setDraft(items.filter(o => o.id !== item.id))}><Minus size={19} /></button>
              </div>
            )
          })}
        </Card>
        {available.length > 0 && <>
          <h3 className="font-bold mt-5 mb-2">{full ? 'أزل اختصارًا لإضافة آخر' : 'متاحة للإضافة'}</h3>
          <Card className="divide-y divide-sand-200">
            {available.map(item => (
              <button key={item.id} disabled={full} aria-label={'إضافة ' + (item.label || item.title)}
                className="w-full flex items-center gap-3 p-3 text-sm font-bold text-start disabled:opacity-60 enabled:hover:bg-maroon-50"
                onClick={() => setDraft([...items, item])}>
                <item.icon size={18} className="text-maroon-700" />{item.label || item.title}
                <Plus size={18} className="ms-auto text-maroon-700" />
              </button>
            ))}
          </Card>
        </>}
      </Sheet>, document.body)}
    </>
  )
}
