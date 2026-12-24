import { lazy } from 'react'
import { Clapperboard } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const WatchPage = lazy(() => import('./ui.jsx'))
const WatchWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.WatchWidget })))

// «مشاهداتي» — فيلم/مسلسل بحالة أريد/أشاهد/أنهيت/توقفت وتقييم نجوم ومراجعة
// قصيرة وللمسلسل موسم وحلقة حالية بزر «شاهدت الحلقة التالية» وقوائم مخصصة
// ووسوم وبحث وتصفية وملخص سنوي. إضافة يدوية دون أي خدمة أفلام خارجية.
export default defineModule({
  id: 'watch',
  title: 'مشاهداتي',
  icon: Clapperboard,
  color: '#6d28d9',
  description: 'قائمة أفلام ومسلسلات بحالة أريد وأشاهد وأنهيت وتوقفت وتقييم ومراجعة وتتبع موسم وحلقة وقوائم مخصصة ووسوم وملخص سنوي — إضافة يدوية دون خدمات خارجية.',
  storage: 'watch',
  navPlacement: 'home',
  routes: [{ path: 'watch', component: WatchPage }],
  homeWidget: WatchWidget,
  widgetOrder: 31,
  quickAdd: [{ label: 'فيلم أو مسلسل', icon: Clapperboard, to: '/watch?new=1' }],
  defaultEnabled: true,
  order: 98,
})
