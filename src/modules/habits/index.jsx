import { lazy } from 'react'
import { Repeat } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const HabitsPage = lazy(() => import('./HabitsPage.jsx'))
const HabitsWidget = lazy(() => import('./HabitsPage.jsx').then((m) => ({ default: m.HabitsWidget })))

// «عاداتي» — متتبع عادات: تأشير بضغطة وسلاسل وتقويم شهري، محليًا دون حساب
export default defineModule({
  id: 'habits',
  title: 'عاداتي',
  icon: Repeat,
  color: '#ea580c',
  description: 'عادات بأيام مستهدفة وهدف يومي (مرة/عدد/دقائق)، تأشير بضغطة يعمل دون اتصال، سلسلة حالية وأطول سلسلة، نسبة إنجاز الأسبوع والشهر، تقويم شهري ملوّن، أرشفة تحفظ التاريخ، وتذكير اختياري.',
  storage: 'habits',
  navPlacement: 'home',
  routes: [{ path: 'habits', component: HabitsPage }],
  homeWidget: HabitsWidget,
  widgetOrder: 11,
  quickAdd: [{ label: 'عادة', icon: Repeat, to: '/habits?new=1' }],
  defaultEnabled: true,
  order: 71,
})
