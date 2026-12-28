import Combined from '../unified/Combined.jsx'
import { useState } from 'react'
import { Mic, Square, NotebookPen, ListTodo, Plus, Volume2, Play, Pause, ArrowLeftRight, Info } from 'lucide-react'
import { Page, Card, Button, IconButton, Tabs, Empty, Sheet, Field, Input, Textarea, Select, Checkbox, DeleteButton, DemoBadge, Toast, cx } from '../../components/ui.jsx'
import { useCollection, useStore, saveBlob, deleteBlob, useBlobUrl, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { useRecorder, speechToTextSupported, recordingSupported, ttsSupported, speak, fmtDur } from './recorder.js'
import { fmtShortDate, fmtTime, todayISO } from '../../core/format.js'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useEffect, useRef } from 'react'

function AudioPlayer({ audioId, duration }) {
  const url = useBlobUrl(audioId)
  const ref = useRef()
  const [playing, setPlaying] = useState(false)
  if (!audioId) return null
  return (
    <div className="flex items-center gap-2">
      <button aria-label={playing ? 'إيقاف' : 'تشغيل'} disabled={!url} onClick={() => { const a = ref.current; if (!a) return; if (a.paused) a.play(); else a.pause() }}
        className="grid place-items-center size-9 rounded-full bg-maroon-700 text-white disabled:opacity-40">{playing ? <Pause size={16} /> : <Play size={16} className="flip-rtl" />}</button>
      <span className="text-xs text-ink/60 tabular-nums">{fmtDur(duration || 0)}</span>
      {url && <audio ref={ref} src={url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />}
    </div>
  )
}

function Recorder({ onSaved }) {
  const [transcribe, setTranscribe] = useStore('agenda', 'transcribe', true)
  const r = useRecorder({
    transcribe: transcribe && speechToTextSupported(),
    onDone: async ({ blob, mime, duration, transcript }) => {
      const audioId = `audio-${uid()}`
      await saveBlob(audioId, blob)
      onSaved({ kind: 'voice', audioId, mime, duration, text: transcript, title: transcript ? transcript.split(' ').slice(0, 6).join(' ') : `ملاحظة صوتية ${fmtTime(new Date())}` })
    },
  })
  const rec = r.state === 'recording'
  return (
    <Card className="p-5 text-center mb-4 bg-gradient-to-b from-white to-maroon-50/60">
      <button onClick={rec ? r.stop : r.start} aria-label={rec ? 'إيقاف التسجيل' : 'ابدأ التسجيل'}
        className={cx('mx-auto grid place-items-center size-24 rounded-full text-white shadow-xl transition active:scale-95', rec ? 'bg-maroon-600 rec-pulse' : 'bg-gradient-to-b from-ember-500 to-maroon-600')}>
        {rec ? <Square size={34} fill="currentColor" /> : <Mic size={42} />}
      </button>
      <p className="text-xl font-extrabold mt-3">{rec ? `جارٍ التسجيل ${fmtDur(r.elapsed)}` : 'سجّل بصوتك'}</p>
      <p className="text-sm text-ink/60">{rec ? 'اضغط مرة ثانية للحفظ' : 'ضغطة واحدة وابدأ الكلام — فكرة، مهمة، أو تذكير'}</p>
      {rec && r.liveText && <p className="mt-3 text-sm bg-white rounded-xl p-2 text-ink/80">{r.liveText}</p>}
      {r.error && <p className="mt-3 text-sm text-red-700">{r.error}</p>}
      <div className="mt-3 flex items-center justify-center gap-2 text-xs text-ink/60">
        {speechToTextSupported()
          ? <label className="flex items-center gap-2"><Checkbox checked={transcribe} onChange={setTranscribe} label="تفريغ نصي" />تحويل الكلام إلى نص (تجريبي)</label>
          : <span className="flex items-center gap-1"><Info size={14} />التفريغ النصي غير متاح في هذا المتصفح — يُحفظ الصوت فقط.</span>}
      </div>
      {!recordingSupported() && <p className="mt-2 text-xs text-red-700">هذا المتصفح لا يدعم التسجيل الصوتي.</p>}
    </Card>
  )
}

function NoteSheet({ open, onClose, initial, onSave }) {
  const [f, setF] = useState({ title: '', text: '' })
  useEffect(() => { if (open) setF(initial || { title: '', text: '' }) }, [open, initial])
  return (
    <Sheet open={open} onClose={onClose} title={initial?.id ? 'تعديل الملاحظة' : 'ملاحظة نصية'}
      footer={<Button className="w-full" disabled={!f.title?.trim() && !f.text?.trim()} onClick={() => { onSave({ ...f, title: f.title?.trim() || f.text.trim().split(' ').slice(0, 6).join(' ') }); onClose() }}>حفظ</Button>}>
      <Field label="العنوان"><Input value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="عنوان قصير" /></Field>
      <Field label="النص"><Textarea rows={6} value={f.text || ''} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="اكتب فكرتك…" /></Field>
      {initial?.audioId && <AudioPlayer audioId={initial.audioId} duration={initial.duration} />}
    </Sheet>
  )
}

function TaskSheet({ open, onClose, initial, onSave }) {
  const [f, setF] = useState({ title: '', due: '', priority: 'normal' })
  useEffect(() => { if (open) setF(initial || { title: '', due: todayISO(), priority: 'normal' }) }, [open, initial])
  return (
    <Sheet open={open} onClose={onClose} title={initial?.id ? 'تعديل المهمة' : 'مهمة جديدة'}
      footer={<Button className="w-full" disabled={!f.title?.trim()} onClick={() => { onSave({ ...f, title: f.title.trim() }); onClose() }}>حفظ المهمة</Button>}>
      <Field label="المهمة"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="مثال: تجديد الاستمارة" /></Field>
      <Field label="تاريخ الاستحقاق"><Input type="date" value={f.due || ''} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
      <Field label="الأولوية">
        <Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>
          <option value="high">عالية</option><option value="normal">عادية</option><option value="low">منخفضة</option>
        </Select>
      </Field>
    </Sheet>
  )
}

const PRI = { high: 'bg-red-50 text-red-700', normal: 'bg-sand-100 text-ink/60', low: 'bg-emerald-50 text-emerald-700' }
const PRI_L = { high: 'عالية', normal: 'عادية', low: 'منخفضة' }

export default function AgendaPage() {
  const notes = useCollection('agenda', 'notes', [])
  const tasks = useCollection('agenda', 'tasks', [])
  const [params] = useSearchParams()
  const [tab, setTab] = useState(params.get('tab') || 'notes')
  const [newOpen, setNewOpen] = useNewParam()
  const [noteEdit, setNoteEdit] = useState(null)
  const [taskEdit, setTaskEdit] = useState(null)
  const [toast, setToast] = useState('')
  useEffect(() => { const t = params.get('tab'); if (t) setTab(t) }, [params])
  useEffect(() => { if (newOpen) { if (tab === 'tasks') setTaskEdit({}); else setNoteEdit({}); setNewOpen(false) } }, [newOpen, tab, setNewOpen])

  const openTasks = tasks.items.filter((t) => !t.done)
  const doneTasks = tasks.items.filter((t) => t.done)
  const sorted = [...openTasks.sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), ...doneTasks]

  return (
    <Page title="أجندتي" subtitle="سجّل أفكارك ومهامك بصوتك" icon={NotebookPen} accent="#a83445"
      actions={<IconButton label={tab === 'tasks' ? 'مهمة جديدة' : 'ملاحظة نصية'} onClick={() => (tab === 'tasks' ? setTaskEdit({}) : setNoteEdit({}))}><Plus size={22} /></IconButton>}>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'notes', label: 'الملاحظات', icon: NotebookPen, count: notes.items.length }, { id: 'tasks', label: 'المهام', icon: ListTodo, count: openTasks.length }]} />
      {tab === 'notes' && (<>
        <Combined notes />
        <Recorder onSaved={(n) => { notes.add(n); setToast('حُفظت الملاحظة الصوتية ✓') }} />
        <div className="space-y-2">
          {notes.items.map((n) => (
            <Card key={n.id} className="p-3">
              <div className="flex items-start gap-2">
                <span className={cx('grid place-items-center size-9 rounded-xl shrink-0', n.kind === 'voice' ? 'bg-maroon-50 text-maroon-700' : 'bg-ember-50 text-ember-600')}>{n.kind === 'voice' ? <Mic size={18} /> : <NotebookPen size={18} />}</span>
                <button className="flex-1 min-w-0 text-start" onClick={() => setNoteEdit(n)}>
                  <p className="font-extrabold truncate">{n.title} <DemoBadge show={n.demo} /></p>
                  {n.text && <p className="text-sm text-ink/70 line-clamp-2">{n.text}</p>}
                  <p className="text-[11px] text-ink/45 mt-0.5">{fmtShortDate(n.createdAt)} · {fmtTime(n.createdAt)}</p>
                </button>
              </div>
              <div className="flex items-center gap-1 mt-2 flex-wrap">
                <AudioPlayer audioId={n.audioId} duration={n.duration} />
                <div className="ms-auto flex gap-1">
                  {ttsSupported() && (n.text || n.title) && <Button size="sm" variant="ghost" onClick={() => speak(n.text || n.title)}><Volume2 size={15} />اسمعني</Button>}
                  <Button size="sm" variant="ghost" onClick={() => { tasks.add({ title: n.title || n.text, due: todayISO(), priority: 'normal', done: false }); setToast('أُضيفت إلى المهام ✓') }}><ArrowLeftRight size={15} />لمهمة</Button>
                  <DeleteButton label="" onConfirm={() => { if (n.audioId) deleteBlob(n.audioId); notes.remove(n.id) }} />
                </div>
              </div>
            </Card>
          ))}
          {notes.items.length === 0 && <Empty icon={Mic} title="لا توجد ملاحظات" text="اضغط زر الميكروفون وابدأ الكلام." />}
        </div>
      </>)}
      {tab === 'tasks' && (
        <div className="space-y-2">
          {sorted.map((t) => (
            <Card key={t.id} className={cx('p-3 flex items-center gap-3', t.done && 'opacity-60')}>
              <Checkbox checked={!!t.done} onChange={(v) => tasks.update(t.id, { done: v })} label={t.title} />
              <button className="flex-1 min-w-0 text-start" onClick={() => setTaskEdit(t)}>
                <p className={cx('font-bold truncate', t.done && 'line-through')}>{t.title} <DemoBadge show={t.demo} /></p>
                <p className="text-[11px] text-ink/50">{t.due ? fmtShortDate(t.due) : 'بدون تاريخ'}{t.due && t.due < todayISO() && !t.done && <span className="text-red-600 font-bold"> · متأخرة</span>}</p>
              </button>
              <span className={cx('text-[11px] font-bold rounded-full px-2 py-0.5', PRI[t.priority])}>{PRI_L[t.priority]}</span>
              <DeleteButton label="" onConfirm={() => tasks.remove(t.id)} />
            </Card>
          ))}
          {tasks.items.length === 0 && <Empty icon={ListTodo} title="لا توجد مهام" action={<Button onClick={() => setTaskEdit({})}><Plus size={18} />مهمة جديدة</Button>} />}
        </div>
      )}
      <NoteSheet open={!!noteEdit} onClose={() => setNoteEdit(null)} initial={noteEdit?.id ? noteEdit : null}
        onSave={(v) => (noteEdit?.id ? notes.update(noteEdit.id, v) : notes.add({ kind: 'text', ...v }))} />
      <TaskSheet open={!!taskEdit} onClose={() => setTaskEdit(null)} initial={taskEdit?.id ? taskEdit : null}
        onSave={(v) => (taskEdit?.id ? tasks.update(taskEdit.id, v) : tasks.add({ ...v, done: false }))} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function AgendaWidget() {
  const tasks = useCollection('agenda', 'tasks', [])
  const notes = useCollection('agenda', 'notes', [])
  const nav = useNavigate()
  const due = tasks.items.filter((t) => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 3)
  return (
    <Card className="p-3">
      <div className="flex items-center justify-between mb-2">
        <button className="font-extrabold flex items-center gap-1.5" onClick={() => nav('/agenda?tab=tasks')}><ListTodo size={18} className="text-maroon-600" />مهامي القادمة</button>
        <button onClick={() => nav('/agenda')} className="flex items-center gap-1 text-xs font-bold text-white bg-maroon-700 rounded-full ps-2 pe-3 h-7"><Mic size={14} />سجّل ({notes.items.length})</button>
      </div>
      {due.map((t) => (
        <div key={t.id} className="flex items-center gap-2 py-1.5 border-t border-sand-100 first-of-type:border-0">
          <Checkbox checked={false} onChange={() => tasks.update(t.id, { done: true })} label={t.title} />
          <span className="flex-1 text-sm font-bold truncate">{t.title}</span>
          <span className={cx('text-[11px]', t.due && t.due < todayISO() ? 'text-red-600 font-bold' : 'text-ink/70')}>{t.due ? fmtShortDate(t.due) : ''}</span>
        </div>
      ))}
      {due.length === 0 && <p className="text-sm text-ink/50 py-2">لا توجد مهام مفتوحة 🎉</p>}
    </Card>
  )
}
