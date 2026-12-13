import { lazy } from 'react'
import { MoonStar, Sparkles, HandCoins } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const SakinaPage = lazy(() => import('./SakinaPage.jsx'))
const SakinaWidget = lazy(() => import('./SakinaPage.jsx').then((m) => ({ default: m.SakinaWidget })))
import { addDays } from './fasting.js'
import { todayISO } from '../../core/format.js'

// «سكينة» — رفيق العبادات اليومية: مواقيت، أذكار حصن المسلم، صيام السنة، الورد، صلة الرحم، الصدقة، الزكاة، القبلة
export default defineModule({
  id: 'sakina',
  title: 'سكينة',
  icon: MoonStar,
  color: '#15803d',
  description: 'مواقيت الصلاة محسوبة على جهازك، أذكار «حصن المسلم» بعدّاد، صيام السنة، الورد والختمات، صلة الرحم والصدقة والزكاة.',
  storage: 'sakina',
  navPlacement: 'home',
  routes: [{ path: 'sakina', component: SakinaPage }],
  homeWidget: SakinaWidget,
  widgetOrder: 0,
  quickAdd: [
    { label: 'أذكار الآن', icon: Sparkles, to: '/sakina?tab=adhkar' },
    { label: 'صدقة', icon: HandCoins, to: '/sakina?tab=more' },
  ],
  seed: (api) => {
    api.set('relatives', [
      { id: api.uid(), demo: true, name: 'خالي أحمد (تجريبي)', relation: 'الأخوال', phone: '', everyDays: 14, last: addDays(todayISO(), -20) },
      { id: api.uid(), demo: true, name: 'أمي (تجريبي)', relation: 'الأم', phone: '', everyDays: 1, last: addDays(todayISO(), -1) },
    ])
    api.set('khatmas', [{ id: api.uid(), demo: true, name: 'ختمة تجريبية', mode: 'days', days: 30, start: addDays(todayISO(), -5), page: 92, marks: [], history: {} }])
  },
  order: 25,
})
