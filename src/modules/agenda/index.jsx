import { lazy } from 'react'
import { NotebookPen, Mic, ListTodo } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const AgendaPage = lazy(() => import('./AgendaPage.jsx'))
const AgendaWidget = lazy(() => import('./AgendaPage.jsx').then((m) => ({ default: m.AgendaWidget })))
import { todayISO, addDaysISO } from '../../core/format.js'

export default defineModule({
  id: 'agenda',
  title: 'أجندتي',
  icon: NotebookPen,
  color: '#a83445',
  description: 'ملاحظات صوتية ونصية ومهام — سجّل بضغطة واحدة.',
  storage: 'agenda',
  navPlacement: 'home',
  routes: [{ path: 'agenda', component: AgendaPage }],
  homeWidget: AgendaWidget,
  quickAdd: [
    { label: 'ملاحظة صوتية', icon: Mic, to: '/agenda' },
    { label: 'مهمة', icon: ListTodo, to: '/agenda?tab=tasks&new=1' },
  ],
  seed: (api) => {
    const now = new Date().toISOString()
    api.set('notes', [
      { id: api.uid(), demo: true, kind: 'text', title: 'فكرة: رحلة العمرة في الإجازة', text: 'نحجز فندق قريب من الحرم ونسافر بالقطار من الرياض. (بيانات تجريبية)', createdAt: now },
      { id: api.uid(), demo: true, kind: 'text', title: 'هدية عيد ميلاد سارة', text: 'ساعة أو عطر — أسأل أمها عن ذوقها. (بيانات تجريبية)', createdAt: now },
    ])
    api.set('tasks', [
      { id: api.uid(), demo: true, title: 'تجديد الاستمارة (تجريبي)', due: todayISO(), priority: 'high', done: false, createdAt: now },
      { id: api.uid(), demo: true, title: 'دفع فاتورة الكهرباء (تجريبي)', due: addDaysISO(2), priority: 'normal', done: false, createdAt: now },
      { id: api.uid(), demo: true, title: 'الاتصال بالسبّاك (تجريبي)', due: addDaysISO(-1), priority: 'low', done: false, createdAt: now },
    ])
  },
  order: 30,
})
