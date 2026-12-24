import { lazy } from 'react'
import { HeartHandshake } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const ZakatPage = lazy(() => import('./ui.jsx'))
const ZakatWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.ZakatWidget })))

// «صدقاتي وزكاتي» — حاسبة زكاة مال إرشادية (نقد ومدخرات وذهب بالغرام والعيار
// بسعر يدوي وفضة وعروض تجارة وخصم ديون اختياري، نصاب 85غ ذهب ونسبة 2.5٪
// ونتيجة مفصلة) وتاريخ حولان بتنبيه سنوي هجري في مناسباتي اختيارًا، وسجل
// صدقات بملخص سنوي وربط اختياري بحساباتي. لا أسعار خارجية وليست فتوى.
export default defineModule({
  id: 'zakat',
  title: 'صدقاتي وزكاتي',
  icon: HeartHandshake,
  color: '#166534',
  description: 'حاسبة زكاة مال إرشادية بسعر ذهب تحدّثه يدويًا (نصاب 85 غرامًا ونسبة 2.5٪ ونتيجة مفصلة بكل بند)، تاريخ حولان بتنبيه سنوي في مناسباتي، وسجل صدقات بملخص سنوي وربط اختياري بحساباتي. ليست فتوى.',
  storage: 'zakat',
  navPlacement: 'home',
  routes: [{ path: 'zakat', component: ZakatPage }],
  homeWidget: ZakatWidget,
  widgetOrder: 25,
  quickAdd: [{ label: 'صدقة', icon: HeartHandshake, to: '/zakat?new=1' }],
  defaultEnabled: true,
  order: 86,
})
