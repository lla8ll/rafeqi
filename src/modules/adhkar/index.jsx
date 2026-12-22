import { lazy } from 'react'
import { Sparkles } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const AdhkarPage = lazy(() => import('./ui.jsx'))
const AdhkarWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.AdhkarWidget })))

// «أذكاري» — واجهة مركزة للأذكار والمسبحة فوق نصوص «سكينة» نفسها
// (حصن المسلم حرفيًا مع الحاشية، بلا نسخ نصوص): مجموعات صباح/مساء/بعد
// الصلاة/قبل النوم/مختارة (نجمة على أي ذكر)، كل ذكر بعدّاد وهدف وشريط
// تقدم مجموعة وخط عربي كبير قابل للتكبير، والعدّ محفوظ فلا يضيع عند
// إغلاق الصفحة (عدّ سكينة داخل الجلسة فقط). إتمام مجموعة يُكتب في علم
// سكينة نفسه rafeqi:sakina:log ويُقرأ منه — نفس المعنى فلا كسر لتقدمها.
// مسبحة حرة بعدّاد كبير واهتزاز خفيف وهدف يومي، وسلسلة أيام إتمام
// الورد (الصباح+المساء) من سجل القسمين المدمج. يعمل دون اتصال.
export default defineModule({
  id: 'adhkar',
  title: 'أذكاري',
  icon: Sparkles,
  color: '#0f766e',
  description: 'أذكار «حصن المسلم» (نفس نصوص «سكينة» وحواشيها) في مجموعات صباح ومساء وبعد الصلاة وقبل النوم ومختارة بنجمة، كل ذكر بعدّاد وهدف وشريط تقدم وخط عربي كبير قابل للتكبير، والعدّ محفوظ على جهازك فلا يضيع عند إغلاق الصفحة ويبدأ من صفر كل يوم. إتمام مجموعة يُسجَّل في «سكينة» أيضًا. مسبحة حرة بعدّاد كبير واهتزاز خفيف وهدف يومي ومجموع كلي، وسلسلة أيام إتمام الورد. يعمل دون اتصال.',
  storage: 'adhkar',
  navPlacement: 'home',
  routes: [{ path: 'adhkar', component: AdhkarPage }],
  homeWidget: AdhkarWidget,
  widgetOrder: 21,
  quickAdd: [{ label: 'المسبحة', icon: Sparkles, to: '/adhkar?tab=tasbih' }],
  defaultEnabled: true,
  order: 81,
})
