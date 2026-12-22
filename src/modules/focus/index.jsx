import { lazy } from 'react'
import { Timer } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const FocusPage = lazy(() => import('./ui.jsx'))
const FocusWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.FocusWidget })))

// «تركيزي» — بومودورو وتنفس: مؤقّت قابل للتعديل (تركيز/استراحة قصيرة/
// طويلة وعدد جولات) مبني على لحظة انتهاء فيبقى دقيقًا عند تصغير التبويب
// أو مغادرة الصفحة قدر ما يسمح المتصفح (مع تنبيه صريح بحدود الصوت عند
// إغلاق التطبيق)، صوت مولّد محليًا واهتزاز بلا ملفات خارجية، ربط الجلسة
// بمهمة مفتوحة من «مهامي» اختيارًا (goalId محجوز لربط «أهدافي» لاحقًا)،
// إحصاء جلسات اليوم والأسبوع وسلسلة أيام ورسم آخر ٧ أيام وسجل جلسات،
// وتمارين تنفس موقوتة (مربع ٤-٤-٤-٤ ومثلث و٤-٧-٨ ومتوازن ٥-٥) بحركة
// هادئة تحترم تقليل الحركة في النظام. يبدأ فارغًا.
export default defineModule({
  id: 'focus',
  title: 'تركيزي',
  icon: Timer,
  color: '#b45309',
  description: 'جلسات تركيز بومودورو قابلة للتعديل (تركيز واستراحة قصيرة وطويلة وعدد جولات) بمؤقّت دقيق يعمل عند تصغير التبويب قدر ما يسمح المتصفح، صوت تنبيه مولّد محليًا واهتزاز، ربط الجلسة بمهمة من «مهامي»، إحصاء اليوم والأسبوع وسلسلة أيام وسجل جلسات، وتمارين تنفس موقوتة (٤-٤-٤-٤ وغيرها) بحركة هادئة تحترم تقليل الحركة.',
  storage: 'focus',
  navPlacement: 'home',
  routes: [{ path: 'focus', component: FocusPage }],
  homeWidget: FocusWidget,
  widgetOrder: 23,
  quickAdd: [{ label: 'جلسة تركيز', icon: Timer, to: '/focus' }],
  defaultEnabled: true,
  order: 83,
})
