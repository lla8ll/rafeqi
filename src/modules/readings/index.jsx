import { lazy } from 'react'
import { BookOpen } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const ReadingsPage = lazy(() => import('./ReadingsPage.jsx'))
const ReadingsWidget = lazy(() => import('./ReadingsPage.jsx').then((m) => ({ default: m.ReadingsWidget })))

// «قراءاتي» — متتبع كتب واقتباسات: تقدم بالصفحة والنسبة، نجوم ومراجعة،
// اقتباسات برقم صفحة وبحث ونسخ، وهدف سنوي وملخص — محليًا دون حساب.
export default defineModule({
  id: 'readings',
  title: 'قراءاتي',
  icon: BookOpen,
  color: '#7a1f2b',
  description: 'كتبك بحالات أقرأه/أنهيته/أريد قراءته/توقفت، غلاف صورة محلية مضغوطة، تقدم بالصفحة الحالية ونسبة مئوية، تاريخ بدء وإنهاء، تقييم نجوم ومراجعة قصيرة، اقتباسات برقم صفحة مع بحث ونسخ بضغطة، وهدف سنوي بعدد الكتب وملخص سنوي.',
  storage: 'readings',
  navPlacement: 'home',
  routes: [{ path: 'readings', component: ReadingsPage }],
  homeWidget: ReadingsWidget,
  widgetOrder: 14,
  quickAdd: [{ label: 'كتاب جديد', icon: BookOpen, to: '/readings?new=1' }],
  defaultEnabled: true,
  order: 74,
})
