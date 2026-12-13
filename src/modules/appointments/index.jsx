import { lazy } from 'react'
import { CalendarClock } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const AppointmentsPage = lazy(() => import('./AppointmentsPage.jsx'))
const AppointmentsWidget = lazy(() => import('./AppointmentsPage.jsx').then((m) => ({ default: m.AppointmentsWidget })))
import { addDaysISO } from '../../core/format.js'

export default defineModule({
  id: 'appointments',
  title: 'المواعيد',
  icon: CalendarClock,
  color: '#0f766e',
  description: 'مواعيد الطبيب والعمل والمعاملات، مع إضافتها لتقويم جهازك بتذكير.',
  storage: 'appointments',
  navPlacement: 'home',
  routes: [{ path: 'appointments', component: AppointmentsPage }],
  homeWidget: AppointmentsWidget,
  widgetSize: 'half',
  quickAdd: [{ label: 'موعد', icon: CalendarClock, to: '/appointments?new=1' }],
  seed: (api) => {
    const now = new Date().toISOString()
    api.set('items', [
      { id: api.uid(), demo: true, title: 'طبيب الأسنان (تجريبي)', date: addDaysISO(1), time: '17:30', duration: 60, location: 'عيادة الابتسامة', category: 'health', notes: '', remind: 60, createdAt: now },
      { id: api.uid(), demo: true, title: 'اجتماع الفريق (تجريبي)', date: addDaysISO(3), time: '10:00', duration: 60, location: 'المكتب', category: 'work', notes: '', remind: 15, createdAt: now },
      { id: api.uid(), demo: true, title: 'صيانة السيارة (تجريبي)', date: addDaysISO(9), time: '08:00', duration: 120, location: 'الوكالة', category: 'car', notes: 'تغيير زيت + فحص الفرامل', remind: 1440, createdAt: now },
    ])
  },
  order: 50,
})
