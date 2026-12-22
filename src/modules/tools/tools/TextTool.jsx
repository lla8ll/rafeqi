import { useMemo, useState } from 'react'
import { Copy, Download, Eraser } from 'lucide-react'
import { Button, Textarea } from '../../../components/ui.jsx'
import {
  textStats, dedupeLines, sortLines, removeEmptyLines, formatMinutes, MAX_TEXT_CHARS,
} from '../logic.js'
import { LocalNote, ErrorBox, ToolCard, copyText, downloadBlob } from './shared.jsx'

export default function TextTool({ notify }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const stats = useMemo(() => textStats(text), [text])

  const onChange = (value) => {
    if ([...value].length > MAX_TEXT_CHARS) {
      setError(`النص أطول من الحد (${MAX_TEXT_CHARS.toLocaleString('ar-SA-u-nu-latn')} حرف) — قُصّ عند الحد`)
      setText([...value].slice(0, MAX_TEXT_CHARS).join(''))
      return
    }
    setError('')
    setText(value)
  }

  const apply = (next, message) => { setText(next); notify(message) }

  const cards = [
    ['كلمة', stats.words],
    ['حرف', stats.chars],
    ['حرف بلا مسافات', stats.charsNoSpaces],
    ['سطر', stats.lines],
    ['فقرة', stats.paragraphs],
    ['جملة', stats.sentences],
  ]

  return (
    <div>
      <LocalNote>نصك يبقى في هذه الصفحة فقط — لا يُحفظ ولا يُرسل لأي خادم.</LocalNote>
      <ErrorBox message={error} />
      <ToolCard>
        <Textarea rows={9} placeholder="الصق أو اكتب نصك هنا…" aria-label="النص المراد عدّه ومعالجته"
          value={text} onChange={(e) => onChange(e.target.value)} />
        <div className="grid grid-cols-3 gap-2 mt-3">
          {cards.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-sand-100 px-2 py-2 text-center">
              <p className="text-lg font-extrabold leading-none">{value.toLocaleString('ar-SA-u-nu-latn')}</p>
              <p className="text-[11px] text-ink/60 mt-1">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-ink/70 mt-3 text-center">
          زمن القراءة التقريبي: <b>{formatMinutes(stats.readingMinutes)}</b>
          {' · '}زمن الإلقاء: <b>{formatMinutes(stats.speakingMinutes)}</b>
        </p>
      </ToolCard>

      <ToolCard>
        <p className="font-extrabold mb-2">معالجة الأسطر</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="soft" disabled={!text} onClick={() => {
            const r = dedupeLines(text)
            apply(r.text, r.removed ? `أُزيل ${r.removed} سطر مكرر` : 'لا أسطر مكررة')
          }}>إزالة الأسطر المكررة</Button>
          <Button size="sm" variant="soft" disabled={!text}
            onClick={() => apply(sortLines(text, 'asc'), 'فُرزت الأسطر تصاعديًا')}>فرز أ ← ي</Button>
          <Button size="sm" variant="soft" disabled={!text}
            onClick={() => apply(sortLines(text, 'desc'), 'فُرزت الأسطر تنازليًا')}>فرز ي ← أ</Button>
          <Button size="sm" variant="soft" disabled={!text} onClick={() => {
            const r = removeEmptyLines(text)
            apply(r.text, r.removed ? `أُزيل ${r.removed} سطر فارغ` : 'لا أسطر فارغة')
          }}>حذف الأسطر الفارغة</Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-sand-200">
          <Button size="sm" disabled={!text} onClick={async () =>
            notify(await copyText(text) ? 'نُسخ النص' : 'تعذّر النسخ — انسخه يدويًا')}>
            <Copy size={15} />نسخ النص</Button>
          <Button size="sm" variant="soft" disabled={!text} onClick={() => {
            downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'rafeqi-text.txt')
            notify('بدأ تنزيل الملف النصي')
          }}><Download size={15} />تنزيل .txt</Button>
          <Button size="sm" variant="danger" disabled={!text}
            onClick={() => { setText(''); notify('مُسح النص') }}>
            <Eraser size={15} />مسح</Button>
        </div>
      </ToolCard>
    </div>
  )
}
