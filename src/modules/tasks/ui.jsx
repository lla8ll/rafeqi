import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ListChecks, Plus, Search, Pencil, Archive, ArchiveRestore, CalendarClock,
  Play, Check, Undo2, FolderPlus, Import, X,
} from 'lucide-react'
import { Page, Card, Button, IconButton, Sheet, Field, Input, Select, Textarea, Chip, Empty, DeleteButton, Checkbox, Toast, Tabs, cx } from '../../components/ui.jsx'
import { useCollection, uid } from '../../core/storage.js'
import { useNewParam } from '../../core/hooks.js'
import { fmtShortDate, todayISO } from '../../core/format.js'
import {
  NS, ACCENT, PRIORITIES, STATUSES, priorityLabel, normalizeTask,
  viewTasks, kanbanColumns, moveTask, snoozeTask, archiveTask, restoreTask,
  subtaskProgress, toggleSubtask, buildQuickTask, summary, todayTasks,
  importFromAgenda, daysUntilDue,
} from './logic.js'

const useTasks = () => useCollection(NS, 'tasks', [])
const useProjects = () => useCollection(NS, 'projects', [])

const PRI_CLS = { high: 'bg-red-50 text-red-700', normal: 'bg-sand-100 text-ink/60', low: 'bg-sand-100 text-ink/45' }

function dueLabel(t, today) {
  const left = daysUntilDue(t, today)
  if (left == null) return 'بلا تاريخ'
  if (t.status === 'done') return fmtShortDate(t.due)
  return left < 0 ? `متأخرة ${-left} يوم · ${fmtShortDate(t.due)}`
    : left === 0 ? 'اليوم' : left === 1 ? 'غدًا' : `${fmtShortDate(t.due)} · بعد ${left} يوم`
}

function TaskSheet({ open, onClose, initial, projects, onSave, onAddProject }) {
  const blank = { title: '', projectId: '', newProject: '', priority: 'normal', due: '', status: 'todo', note: '', subtasks: [] }
  const [f, setF] = useState(blank)
  const [subDraft, setSubDraft] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!open) return
    setErr(''); setSubDraft('')
    setF(initial ? { ...normalizeTask(initial), projectId: initial.projectId || '', newProject: '' } : blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id])
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const addSub = () => {
    const title = subDraft.trim()
    if (!title) return
    set({ subtasks: [...f.subtasks, { id: uid(), title, done: false }] })
    setSubDraft('')
  }
  const save = () => {
    if (!f.title.trim()) return setErr('اكتب عنوان المهمة.')
    let projectId = f.projectId || null
    if (f.newProject.trim()) projectId = onAddProject(f.newProject.trim())
    const base = normalizeTask({ ...f, projectId })
    // تغيير الحالة من النموذج يمر بمنطق النقل نفسه (ختم الإنجاز/مسحه)
    onSave(initial && base.status !== normalizeTask(initial).status
      ? moveTask({ ...base, completedAt: initial.completedAt }, base.status)
      : base)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'تعديل مهمة' : 'مهمة جديدة'}
      footer={<Button className="w-full" onClick={save} data-testid="task-save">حفظ المهمة</Button>}>
      <Field label="المهمة"><Input value={f.title} placeholder="مثال: تجهيز ملف السفر" data-testid="task-title" onChange={(e) => set({ title: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="المشروع / القائمة">
          <Select value={f.projectId} data-testid="task-project" onChange={(e) => set({ projectId: e.target.value, newProject: '' })}>
            <option value="">بلا مشروع</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="أو مشروع جديد"><Input value={f.newProject} placeholder="اسم المشروع" data-testid="task-new-project" onChange={(e) => set({ newProject: e.target.value })} /></Field>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Field label="الأولوية">
          <Select value={f.priority} onChange={(e) => set({ priority: e.target.value })}>
            {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
        </Field>
        <Field label="الاستحقاق (اختياري)"><Input type="date" dir="ltr" value={f.due} data-testid="task-due" onChange={(e) => set({ due: e.target.value })} /></Field>
        <Field label="الحالة">
          <Select value={f.status} onChange={(e) => set({ status: e.target.value })}>
            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="الخطوات الفرعية">
        <div className="space-y-1.5">
          {f.subtasks.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <Checkbox checked={!!s.done} label={s.title}
                onChange={(v) => set({ subtasks: f.subtasks.map((x) => (x.id === s.id ? { ...x, done: v } : x)) })} />
              <Input value={s.title} aria-label="خطوة فرعية"
                onChange={(e) => set({ subtasks: f.subtasks.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)) })} />
              <IconButton label={`حذف خطوة ${s.title}`} onClick={() => set({ subtasks: f.subtasks.filter((x) => x.id !== s.id) })}><X size={17} /></IconButton>
            </div>
          ))}
          <div className="flex gap-2">
            <Input value={subDraft} placeholder="خطوة جديدة ثم Enter" data-testid="task-subtask-input"
              onChange={(e) => setSubDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub() } }} />
            <Button type="button" variant="soft" onClick={addSub} data-testid="task-subtask-add"><Plus size={17} />خطوة</Button>
          </div>
        </div>
      </Field>
      <Field label="ملاحظة"><Textarea value={f.note} placeholder="تفاصيل إضافية (اختياري)" onChange={(e) => set({ note: e.target.value })} /></Field>
      {err && <p className="text-sm font-bold text-red-700" role="alert">{err}</p>}
    </Sheet>
  )
}

function TaskCard({ t, today, projectName, onPatch, onEdit, onDelete, compact = false }) {
  const prog = subtaskProgress(t)
  const overdue = t.status !== 'done' && t.due && t.due < today
  const patch = (next) => onPatch(t.id, next)
  return (
    <Card className={cx('p-3', t.status === 'done' && 'opacity-75')} data-testid="task-card" data-task-id={t.id}>
      <div className="flex items-start gap-2.5">
        <Checkbox checked={t.status === 'done'} label={t.title}
          onChange={(v) => patch(moveTask(t, v ? 'done' : 'todo'))} />
        <button type="button" className="flex-1 min-w-0 text-start" onClick={() => onEdit(t)}>
          <p className={cx('font-extrabold leading-snug', t.status === 'done' && 'line-through text-ink/50')}>{t.title}</p>
          <p className="text-xs text-ink/55 mt-0.5 flex flex-wrap gap-x-2">
            <span className={cx(overdue && 'text-red-700 font-bold')}>{dueLabel(t, today)}</span>
            {projectName && <span>📁 {projectName}</span>}
            {prog.total > 0 && <span>خطوات {prog.done}/{prog.total}</span>}
          </p>
          {!compact && t.note && <p className="text-sm text-ink/60 mt-1 line-clamp-2">{t.note}</p>}
        </button>
        <span className={cx('text-[11px] font-bold rounded-full px-2 py-0.5 shrink-0', PRI_CLS[t.priority])}>{priorityLabel(t.priority)}</span>
      </div>

      {!compact && t.subtasks.length > 0 && (
        <div className="mt-2 ms-9 space-y-1">
          {t.subtasks.map((s) => (
            <label key={s.id} className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={s.done} label={s.title} onChange={() => patch(toggleSubtask(t, s.id))} />
              <span className={cx(s.done && 'line-through text-ink/45')}>{s.title}</span>
            </label>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 mt-2.5">
        {t.archived ? (
          <Button size="sm" variant="soft" onClick={() => patch(restoreTask(t))} data-testid="task-restore">
            <ArchiveRestore size={15} />استعادة للتنفيذ
          </Button>
        ) : (
          <>
            {t.status === 'todo' && <Button size="sm" variant="soft" onClick={() => patch(moveTask(t, 'doing'))} data-testid="task-start"><Play size={15} />ابدأ</Button>}
            {t.status === 'doing' && <Button size="sm" variant="outline" onClick={() => patch(moveTask(t, 'todo'))}><Undo2 size={15} />للتنفيذ</Button>}
            {t.status !== 'done'
              ? <Button size="sm" variant="outline" onClick={() => patch(moveTask(t, 'done'))} data-testid="task-done"><Check size={15} />إنجاز</Button>
              : <Button size="sm" variant="soft" onClick={() => patch(archiveTask(t))} data-testid="task-archive"><Archive size={15} />أرشفة</Button>}
            {t.status !== 'done' && (
              <>
                <Button size="sm" variant="ghost" onClick={() => patch(snoozeTask(t, 'tomorrow', today))} data-testid="task-snooze-tomorrow">
                  <CalendarClock size={15} />تأجيل لغدًا
                </Button>
                <Button size="sm" variant="ghost" onClick={() => patch(snoozeTask(t, 'nextWeek', today))} data-testid="task-snooze-week">للأسبوع القادم</Button>
              </>
            )}
          </>
        )}
        <Button size="sm" variant="ghost" onClick={() => onEdit(t)} aria-label={`تعديل ${t.title}`}><Pencil size={15} />تعديل</Button>
        <DeleteButton label="" onConfirm={() => onDelete(t.id)} />
      </div>
    </Card>
  )
}

export default function TasksPage() {
  const tasks = useTasks()
  const projects = useProjects()
  const agendaTasks = useCollection('agenda', 'tasks', []) // قراءة فقط للاستيراد الاختياري
  const [view, setView] = useState('today')
  const [query, setQuery] = useState('')
  const [projectId, setProjectId] = useState('all')
  const [sheet, setSheet] = useState(null) // null | {} جديد | مهمة للتعديل
  const [projectDraft, setProjectDraft] = useState('')
  const [showProjectForm, setShowProjectForm] = useState(false)
  const [quick, setQuick] = useState('')
  const [quickDue, setQuickDue] = useState('today')
  const [quickPri, setQuickPri] = useState('normal')
  const [dragId, setDragId] = useState(null)
  const [toast, setToast] = useState('')
  const [newOpen, setNewOpen] = useNewParam()
  useEffect(() => { if (newOpen) { setSheet({}); setNewOpen(false) } }, [newOpen, setNewOpen])

  const today = todayISO()
  const opts = useMemo(() => ({ query, projectId, projects: projects.items }), [query, projectId, projects.items])
  const sum = useMemo(() => summary(tasks.items, today), [tasks.items, today])
  const list = useMemo(() => (view === 'kanban' ? [] : viewTasks(tasks.items, view, today, opts)), [tasks.items, view, today, opts])
  const cols = useMemo(() => kanbanColumns(tasks.items, opts), [tasks.items, opts])
  const importable = useMemo(() => importFromAgenda(agendaTasks.items, tasks.items), [agendaTasks.items, tasks.items])
  const projectName = (id) => projects.items.find((p) => p.id === id)?.name || ''

  const patch = (id, next) => tasks.update(id, next)
  const addProject = (name) => {
    const existing = projects.items.find((p) => p.name.trim() === name.trim())
    if (existing) return existing.id
    return projects.add({ name: name.trim() }).id
  }
  const quickAdd = () => {
    const t = buildQuickTask(quick, {
      today, due: quickDue, priority: quickPri,
      projectId: projectId !== 'all' && projectId !== 'none' ? projectId : null,
    })
    if (!t) return
    tasks.add(t)
    setQuick('')
    setToast(`أُضيفت «${t.title}» ✓`)
    if (view === 'archive' || view === 'kanban') setView('today')
  }
  const doImport = () => {
    if (!importable.length) return
    tasks.setItems((l) => [...importable, ...l])
    setToast(`استُوردت ${importable.length} مهمة نسخًا من أجندتي — الأصل كما هو هناك`)
  }
  const deleteProject = (p) => {
    projects.remove(p.id)
    tasks.setItems((l) => l.map((t) => (t.projectId === p.id ? { ...t, projectId: null } : t)))
    if (projectId === p.id) setProjectId('all')
    setToast(`حُذف مشروع «${p.name}» وبقيت مهامه بلا مشروع`)
  }

  const cardProps = { today, onPatch: patch, onEdit: setSheet, onDelete: tasks.remove }
  const emptyText = {
    today: ['لا مهام لليوم 🎉', 'أضف مهمة سريعة من الأعلى أو من زر +، وستظهر هنا في يوم استحقاقها.'],
    upcoming: ['لا مهام قادمة', 'المهام ذات الاستحقاق بعد اليوم تظهر هنا مرتّبة بالأقرب.'],
    nodate: ['لا مهام بلا تاريخ', 'المهام التي لم تحدد لها استحقاقًا تنتظرك هنا.'],
    archive: ['الأرشيف فارغ', 'أرشف المهام المنجزة من عرض الكانبان أو بطاقتها، واستعدها متى شئت.'],
  }[view]

  return (
    <Page title="مهامي" subtitle="مشاريع وكانبان وخطوات فرعية" icon={ListChecks} accent={ACCENT} back="/"
      actions={<IconButton label="مهمة جديدة" onClick={() => setSheet({})}><Plus size={22} /></IconButton>}>
      <div className="space-y-3 pb-6">
        <Card className="p-3">
          <div className="flex gap-2">
            <Input value={quick} placeholder="إضافة سريعة: اكتب المهمة واضغط Enter" data-testid="task-quick-input"
              onChange={(e) => setQuick(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') quickAdd() }} />
            <Button onClick={quickAdd} disabled={!quick.trim()} data-testid="task-quick-add"><Plus size={18} />أضف</Button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            {[['today', 'اليوم'], ['tomorrow', 'غدًا'], ['nextWeek', 'الأسبوع القادم'], ['none', 'بلا تاريخ']].map(([id, label]) => (
              <Chip key={id} active={quickDue === id} onClick={() => setQuickDue(id)}>{label}</Chip>
            ))}
            <Select value={quickPri} aria-label="أولوية الإضافة السريعة" className="w-auto h-8 text-sm"
              onChange={(e) => setQuickPri(e.target.value)}>
              {PRIORITIES.map((p) => <option key={p.id} value={p.id}>أولوية {p.label}</option>)}
            </Select>
          </div>
          <p className="text-[11px] text-ink/50 mt-2">
            هنا مشاريعك ولوحة الكانبان والخطوات الفرعية والتأجيل والأرشيف. أما مهامك السريعة بصوتك فتبقى في
            {' '}<Link to="/agenda?tab=tasks" className="font-bold underline">«أجندتي»</Link> كما هي — القسمان منفصلان.
          </p>
        </Card>

        {importable.length > 0 && (
          <Card className="p-3 flex items-center gap-2">
            <Import size={18} style={{ color: ACCENT }} />
            <p className="flex-1 text-sm">عندك {importable.length} مهمة مفتوحة في «أجندتي» — انسخها هنا بمشاريع وخطوات دون أن يتغير شيء هناك.</p>
            <Button size="sm" variant="soft" onClick={doImport} data-testid="task-import-agenda">استيراد نسخًا</Button>
          </Card>
        )}

        <div className="relative">
          <Search size={17} className="absolute start-3 top-1/2 -translate-y-1/2 text-ink/40" />
          <Input value={query} placeholder="ابحث في العنوان أو الملاحظة أو الخطوات أو المشروع" className="ps-9"
            data-testid="task-search" onChange={(e) => setQuery(e.target.value)} />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <Chip active={projectId === 'all'} onClick={() => setProjectId('all')}>كل المشاريع</Chip>
          {projects.items.map((p) => (
            <Chip key={p.id} active={projectId === p.id} onClick={() => setProjectId(p.id)}>📁 {p.name}</Chip>
          ))}
          <Chip active={projectId === 'none'} onClick={() => setProjectId('none')}>بلا مشروع</Chip>
          <Chip onClick={() => setShowProjectForm((v) => !v)} data-testid="task-new-project-chip"><FolderPlus size={15} className="inline" /> مشروع</Chip>
        </div>
        {showProjectForm && (
          <Card className="p-3 space-y-2">
            <div className="flex gap-2">
              <Input value={projectDraft} placeholder="اسم المشروع / القائمة" data-testid="project-name-input"
                onChange={(e) => setProjectDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && projectDraft.trim()) { setProjectId(addProject(projectDraft)); setProjectDraft(''); setShowProjectForm(false) }
                }} />
              <Button variant="soft" disabled={!projectDraft.trim()} data-testid="project-add"
                onClick={() => { setProjectId(addProject(projectDraft)); setProjectDraft(''); setShowProjectForm(false) }}>إنشاء</Button>
            </div>
            {projects.items.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {projects.items.map((p) => (
                  <span key={p.id} className="inline-flex items-center gap-1 text-sm bg-sand-100 rounded-full ps-3 pe-1 py-0.5">
                    {p.name}
                    <DeleteButton label="" onConfirm={() => deleteProject(p)} />
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] text-ink/50">حذف مشروع لا يحذف مهامه — تبقى بلا مشروع.</p>
          </Card>
        )}

        <Tabs value={view} onChange={setView} tabs={[
          { id: 'today', label: 'اليوم', count: sum.today },
          { id: 'upcoming', label: 'القادم', count: sum.upcoming },
          { id: 'nodate', label: 'بلا تاريخ', count: sum.nodate },
          { id: 'kanban', label: 'كانبان', count: sum.today + sum.upcoming + sum.nodate + sum.done },
          { id: 'archive', label: 'الأرشيف', count: sum.archived },
        ]} />
        {sum.overdue > 0 && view === 'today' && (
          <p className="text-sm font-bold text-red-700 -mt-1">منها {sum.overdue} متأخرة — أجّلها بضغطة أو أنجزها.</p>
        )}

        {view !== 'kanban' && (
          list.length === 0
            ? <Empty icon={ListChecks} title={query ? 'لا نتائج للبحث' : emptyText[0]} text={query ? 'جرّب كلمة أخرى أو امسح البحث.' : emptyText[1]}
                action={!query && view !== 'archive' ? <Button onClick={() => setSheet({})}><Plus size={18} />مهمة جديدة</Button> : null} />
            : <div className="space-y-2">{list.map((t) => <TaskCard key={t.id} t={t} projectName={projectName(t.projectId)} {...cardProps} />)}</div>
        )}

        {view === 'kanban' && (
          <div className="overflow-x-auto no-scrollbar -mx-4 px-4 pb-2">
            <div className="grid grid-cols-3 gap-2 min-w-[640px]">
              {STATUSES.map((s) => (
                <section key={s.id} aria-label={`عمود ${s.label}`} data-testid={`kanban-${s.id}`}
                  className={cx('rounded-2xl bg-sand-100/80 border border-sand-200/70 p-2 min-h-40', dragId && 'border-dashed')}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    const t = tasks.items.map(normalizeTask).find((x) => x.id === dragId)
                    if (t && t.status !== s.id) { patch(t.id, moveTask(t, s.id)); setToast(`نُقلت «${t.title}» إلى ${s.label}`) }
                    setDragId(null)
                  }}>
                  <h3 className="font-extrabold text-sm px-1 pb-2">{s.label} <span className="text-ink/45">({cols[s.id].length})</span></h3>
                  <div className="space-y-2">
                    {cols[s.id].map((t) => (
                      <div key={t.id} draggable onDragStart={() => setDragId(t.id)} onDragEnd={() => setDragId(null)}>
                        <TaskCard t={t} projectName={projectName(t.projectId)} compact {...cardProps} />
                      </div>
                    ))}
                    {cols[s.id].length === 0 && <p className="text-xs text-ink/45 text-center py-4">فارغ — اسحب مهمة هنا أو انقلها بأزرارها</p>}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}
        <p className="text-[11px] text-ink/50 px-1">
          التأجيل بضغطة ينقل الاستحقاق لغدًا أو بعد أسبوع من اليوم. الأرشفة للمنجزة فقط واستعادتها تعيدها للتنفيذ.
          كل شيء محلي على جهازك، ويبدأ القسم فارغًا.
        </p>
      </div>
      <TaskSheet open={sheet !== null} onClose={() => setSheet(null)} initial={sheet?.id ? sheet : null}
        projects={projects.items} onAddProject={addProject}
        onSave={(v) => (sheet?.id ? tasks.update(sheet.id, v) : tasks.add(v))} />
      <Toast message={toast} onDone={() => setToast('')} />
    </Page>
  )
}

export function TasksWidget() {
  const tasks = useTasks()
  const nav = useNavigate()
  const today = todayISO()
  const sum = summary(tasks.items, today)
  const top = todayTasks(tasks.items, today, 3)
  return (
    <Card className="p-3" data-testid="tasks-widget">
      <button type="button" className="w-full text-start" onClick={() => nav('/tasks')}>
        <p className="font-extrabold flex items-center gap-1.5 mb-1">
          <ListChecks size={18} style={{ color: ACCENT }} />مهام اليوم
          {sum.today > 0 && <span className="text-xs text-ink/50 font-bold">{sum.today} مهمة{sum.overdue > 0 ? ` · ${sum.overdue} متأخرة` : ''}</span>}
        </p>
      </button>
      {top.length === 0
        ? <p className="text-sm text-ink/70">لا مهام مستحقة اليوم — أضف من «مهامي»</p>
        : top.map((t) => (
          <div key={t.id} className="flex items-center gap-2 py-1">
            <Checkbox checked={false} label={t.title} onChange={() => tasks.update(t.id, moveTask(t, 'done'))} />
            <button type="button" className="flex-1 min-w-0 text-start text-sm truncate" onClick={() => nav('/tasks')}>{t.title}</button>
            <span className={cx('text-[11px] font-bold', t.due < today ? 'text-red-700' : 'text-ink/50')}>{dueLabel(t, today)}</span>
          </div>
        ))}
    </Card>
  )
}
