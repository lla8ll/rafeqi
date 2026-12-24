import { lazy } from 'react'
import { Luggage } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const PackingPage = lazy(() => import('./ui.jsx'))
const PackingWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.PackingWidget })))

// «تجهيزاتي» — قوالب جاهزة قابلة للتعديل (سفر، عمرة/حج، دوام، طوارئ سيارة،
// زيارة عائلية) تُنسخ لقوائم جديدة بتواريخ دون تعديل الأصل، عناصر بمجموعات
// وتأشير ونسبة جاهزية وإضافة سريعة وحذف ونسخ قائمة وطباعة/مشاركة نصية.
export default defineModule({
  id: 'packing',
  title: 'تجهيزاتي',
  icon: Luggage,
  color: '#0369a1',
  description: 'قوائم تجهيز من قوالب سفر وعمرة ودوام وطوارئ سيارة وزيارة عائلية تُنسخ وتُعدَّل بحرية، عناصر بمجموعات وتأشير ونسبة جاهزية ومشاركة نصية — تعمل دون اتصال.',
  storage: 'packing',
  navPlacement: 'home',
  routes: [{ path: 'packing', component: PackingPage }],
  homeWidget: PackingWidget,
  widgetOrder: 30,
  quickAdd: [{ label: 'قائمة تجهيز', icon: Luggage, to: '/packing?new=1' }],
  defaultEnabled: true,
  order: 96,
})
