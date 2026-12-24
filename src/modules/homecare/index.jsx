import { lazy } from 'react'
import { House } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const HomecarePage = lazy(() => import('./ui.jsx'))
const HomecareWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.HomecareWidget })))

// «بيتي وصيانتي» — ذاكرة للبيت: جهاز/أثاث بمكانه وتاريخ شرائه وسعره وضمانه
// وصورة أو فاتورة محلية اختيارية، صيانة دورية بموعد قادم وحالة متأخر/قريب
// وسجل صيانة بكلفة ترتبط بحساباتي اختيارًا، وأرقام خدمة موثوقة بلا مشاركة.
export default defineModule({
  id: 'homecare',
  title: 'بيتي وصيانتي',
  icon: House,
  color: '#9a3412',
  description: 'أجهزة البيت وأثاثه بمكانها وتاريخ شرائها وضمانها وصورة فاتورة محلية، صيانة دورية بموعد قادم وسجل صيانة بكلفة ترتبط بحساباتي اختيارًا، وأرقام خدمة موثوقة على جهازك فقط.',
  storage: 'homecare',
  navPlacement: 'home',
  routes: [{ path: 'homecare', component: HomecarePage }],
  homeWidget: HomecareWidget,
  widgetOrder: 26,
  quickAdd: [{ label: 'عنصر في البيت', icon: House, to: '/homecare?new=1' }],
  defaultEnabled: true,
  order: 88,
})
