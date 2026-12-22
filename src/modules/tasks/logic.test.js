import { describe, it, expect } from 'vitest'
import {
  normalizeTask, sortTasks, bucketOf, viewTasks, kanbanColumns, moveTask,
  snoozeTask, archiveTask, restoreTask, subtaskProgress, toggleSubtask,
  buildQuickTask, summary, todayTasks, importFromAgenda, addDays, matchesQuery,
} from './logic.js'

const TODAY = '2026-12-22' // ثلاثاء
const task = (o = {}) => normalizeTask({
  id: 'a', title: 'مهمة', priority: 'normal', due: TODAY, status: 'todo',
  subtasks: [], note: '', createdAt: '2026-12-20T00:00:00Z', ...o,
})

describe('التطبيع', () => {
  it('قيم افتراضية آمنة وgoalId محجوز فارغًا', () => {
    const t = normalizeTask({ title: '  س  ', priority: 'x', status: 'y', due: 'غدًا' })
    expect(t.title).toBe('س')
    expect(t.priority).toBe('normal')
    expect(t.status).toBe('todo')
    expect(t.due).toBe('')
    expect(t.goalId).toBeNull()
    expect(t.archived).toBe(false)
  })
  it('خطوات فرعية: تحذف الفارغة وتفك تكرار المعرّفات', () => {
    const t = task({ subtasks: [{ id: 's', title: 'أ' }, { id: 's', title: 'ب', done: true }, { title: ' ' }] })
    expect(t.subtasks).toHaveLength(2)
    expect(new Set(t.subtasks.map((s) => s.id)).size).toBe(2)
    expect(subtaskProgress(t)).toEqual({ done: 1, total: 2 })
    expect(subtaskProgress(toggleSubtask(t, t.subtasks[0].id))).toEqual({ done: 2, total: 2 })
  })
})

describe('الفرز والعروض الزمنية', () => {
  const list = [
    task({ id: 'nodate', due: '', priority: 'high' }),
    task({ id: 'future', due: '2026-12-25' }),
    task({ id: 'today-low', due: TODAY, priority: 'low' }),
    task({ id: 'overdue', due: '2026-12-20', priority: 'low' }),
    task({ id: 'today-high', due: TODAY, priority: 'high' }),
    task({ id: 'done', due: TODAY, status: 'done', completedAt: '2026-12-22T10:00:00Z' }),
    task({ id: 'arch', due: TODAY, status: 'done', archived: true, completedAt: '2026-12-21T10:00:00Z' }),
  ]
  it('الفرز: الأقرب استحقاقًا ثم الأولوية، وبلا تاريخ أخيرًا، والمنجزة بعد المفتوحة', () => {
    const ids = sortTasks(list.filter((t) => !t.archived)).map((t) => t.id)
    expect(ids).toEqual(['overdue', 'today-high', 'today-low', 'future', 'nodate', 'done'])
  })
  it('اليوم يشمل المتأخرة ويستبعد المنجزة والمؤرشفة', () => {
    expect(bucketOf(task({ due: '2026-12-01' }), TODAY)).toBe('today')
    expect(viewTasks(list, 'today', TODAY).map((t) => t.id)).toEqual(['overdue', 'today-high', 'today-low'])
    expect(viewTasks(list, 'upcoming', TODAY).map((t) => t.id)).toEqual(['future'])
    expect(viewTasks(list, 'nodate', TODAY).map((t) => t.id)).toEqual(['nodate'])
    expect(viewTasks(list, 'archive', TODAY).map((t) => t.id)).toEqual(['arch'])
  })
  it('الملخص وويدجت اليوم', () => {
    expect(summary(list, TODAY)).toEqual({ today: 3, overdue: 1, upcoming: 1, nodate: 1, doing: 0, done: 1, archived: 1 })
    expect(todayTasks(list, TODAY, 2).map((t) => t.id)).toEqual(['overdue', 'today-high'])
  })
  it('تصفية بالمشروع والبحث في العنوان والملاحظة والخطوات واسم المشروع', () => {
    const projects = [{ id: 'p1', name: 'تجهيز السفر' }]
    const tasks = [
      task({ id: 'x', projectId: 'p1', note: 'حجز الفندق', subtasks: [{ id: 's', title: 'تذاكر القطار' }] }),
      task({ id: 'y', title: 'أخرى' }),
    ]
    expect(viewTasks(tasks, 'today', TODAY, { projectId: 'p1', projects }).map((t) => t.id)).toEqual(['x'])
    expect(viewTasks(tasks, 'today', TODAY, { projectId: 'none', projects }).map((t) => t.id)).toEqual(['y'])
    expect(matchesQuery(tasks[0], 'قطار', 'تجهيز السفر')).toBe(true)
    expect(matchesQuery(tasks[0], 'فندق سفر', 'تجهيز السفر')).toBe(true)
    expect(matchesQuery(tasks[0], 'سيارة', 'تجهيز السفر')).toBe(false)
  })
})

describe('الكانبان والنقل', () => {
  it('ثلاثة أعمدة دون المؤرشفة، مرتّبة داخل كل عمود', () => {
    const cols = kanbanColumns([
      task({ id: 't2', due: '2026-12-24' }),
      task({ id: 't1', due: TODAY }),
      task({ id: 'd1', status: 'doing' }),
      task({ id: 'done1', status: 'done', completedAt: '2026-12-22T09:00:00Z' }),
      task({ id: 'arch', status: 'done', archived: true }),
    ])
    expect(cols.todo.map((t) => t.id)).toEqual(['t1', 't2'])
    expect(cols.doing.map((t) => t.id)).toEqual(['d1'])
    expect(cols.done.map((t) => t.id)).toEqual(['done1'])
  })
  it('النقل للإنجاز يختم الوقت ولا يغيّره عند إعادة النقل، والعودة تمسحه وتفك الأرشفة', () => {
    const doing = moveTask(task(), 'doing', '2026-12-22T08:00:00Z')
    expect(doing.status).toBe('doing')
    expect(doing.completedAt).toBeNull()
    const done = moveTask(doing, 'done', '2026-12-22T09:00:00Z')
    expect(done.completedAt).toBe('2026-12-22T09:00:00Z')
    expect(moveTask(done, 'done', '2026-12-23T09:00:00Z').completedAt).toBe('2026-12-22T09:00:00Z')
    const back = moveTask(archiveTask(done), 'todo')
    expect(back).toMatchObject({ status: 'todo', archived: false, completedAt: null })
    expect(moveTask(task(), 'حالة-وهمية').status).toBe('todo')
  })
})

describe('التأجيل بضغطة', () => {
  it('غدًا والأسبوع القادم من اليوم، عبر نهاية الشهر والسنة', () => {
    expect(snoozeTask(task(), 'tomorrow', TODAY).due).toBe('2026-12-23')
    expect(snoozeTask(task(), 'nextWeek', TODAY).due).toBe('2026-12-29')
    expect(snoozeTask(task({ due: '2026-12-01' }), 'tomorrow', '2026-12-31').due).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29') // سنة كبيسة
  })
  it('لا يؤجّل المنجزة ولا المؤرشفة، ويعطي تاريخًا لبلا تاريخ', () => {
    expect(snoozeTask(task({ status: 'done', completedAt: 'x' }), 'tomorrow', TODAY).due).toBe(TODAY)
    expect(snoozeTask(task({ due: '' }), 'nextWeek', TODAY).due).toBe('2026-12-29')
  })
})

describe('الأرشيف والاستعادة', () => {
  it('الأرشفة للمنجزة فقط، والاستعادة تعيدها للتنفيذ', () => {
    expect(archiveTask(task()).archived).toBe(false)
    const arch = archiveTask(task({ status: 'done', completedAt: '2026-12-22T09:00:00Z' }))
    expect(arch.archived).toBe(true)
    expect(restoreTask(arch)).toMatchObject({ archived: false, status: 'todo', completedAt: null })
  })
})

describe('الإضافة السريعة', () => {
  it('عنوان فقط يكفي، والاستحقاق اليوم افتراضيًا أو غدًا أو بلا تاريخ', () => {
    expect(buildQuickTask('  شراء حليب ', { today: TODAY })).toMatchObject({ title: 'شراء حليب', due: TODAY, status: 'todo', priority: 'normal' })
    expect(buildQuickTask('س', { today: TODAY, due: 'tomorrow', priority: 'high', projectId: 'p1' }))
      .toMatchObject({ due: '2026-12-23', priority: 'high', projectId: 'p1' })
    expect(buildQuickTask('س', { today: TODAY, due: 'none' }).due).toBe('')
    expect(buildQuickTask('   ', { today: TODAY })).toBeNull()
  })
})

describe('الاستيراد من أجندتي دون تكرار ودون مسّها', () => {
  const agenda = [
    { id: 'g1', title: 'تجديد الاستمارة', due: TODAY, priority: 'high', done: false, createdAt: '2026-12-20T00:00:00Z' },
    { id: 'g2', title: 'منجزة هناك', due: TODAY, priority: 'low', done: true },
    { id: 'g3', title: 'بلا تاريخ', priority: 'normal', done: false },
  ]
  it('ينسخ المفتوحة فقط بمعرّف حتمي ويحفظ الأولوية والاستحقاق', () => {
    const out = importFromAgenda(agenda, [])
    expect(out.map((t) => t.id)).toEqual(['agenda-g1', 'agenda-g3'])
    expect(out[0]).toMatchObject({ title: 'تجديد الاستمارة', due: TODAY, priority: 'high', status: 'todo', sourceAgendaId: 'g1' })
    expect(out[1].due).toBe('')
    expect(agenda[0].done).toBe(false) // الأصل كما هو
  })
  it('إعادة الاستيراد لا تكرر، حتى لو حُذفت علامة المصدر وبقي المعرّف', () => {
    const first = importFromAgenda(agenda, [])
    expect(importFromAgenda(agenda, first)).toEqual([])
    expect(importFromAgenda(agenda, [{ id: 'agenda-g1' }, { id: 'z', sourceAgendaId: 'g3' }])).toEqual([])
  })
})
