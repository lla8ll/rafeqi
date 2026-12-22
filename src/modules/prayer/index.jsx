import { lazy } from 'react'
import { MoonStar } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const PrayerPage = lazy(() => import('./ui.jsx'))
const PrayerWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.PrayerWidget })))

// «مواقيتي» — واجهة مركزة لمواقيت الصلاة والقبلة والتقويم الهجري فوق حساب
// «سكينة» نفسه (adhan، أم القرى افتراضيًا): عدّ تنازلي وتمييز الحالية/القادمة،
// مدينة (مُزامَنة مع سكينة) أو إحداثيات يدوية أو موقع بضغطة صريحة لا يُحفظ إلا
// بموافقة، طريقة حساب ومذهب وتعديل دقائق، قبلة ببوصلة الجهاز أو زاوية ثابتة،
// تقويم هجري شهري، وتنبيه اختياري والتطبيق مفتوح. تفضيلات فقط rafeqi:prayer:prefs.
export default defineModule({
  id: 'prayer',
  title: 'مواقيتي',
  icon: MoonStar,
  color: '#0e7490',
  description: 'مواقيت الصلوات الخمس والشروق محسوبة على جهازك (أم القرى افتراضيًا، وطرق أخرى ومذهب العصر وتعديل دقائق لكل وقت) مع عدّ تنازلي وتمييز الحالية والقادمة، مدينة من قائمة مُزامَنة مع «سكينة» أو إحداثيات يدوية أو موقعك بضغطة صريحة لا يُحفظ إلا بموافقتك، اتجاه القبلة ببوصلة الجهاز أو زاوية ثابتة من الشمال، تاريخ هجري وتقويم هجري شهري، وتنبيه اختياري قبل الأذان أو عنده بإشعار المتصفح والتطبيق مفتوح. يعمل دون اتصال.',
  storage: 'prayer',
  navPlacement: 'home',
  routes: [{ path: 'prayer', component: PrayerPage }],
  homeWidget: PrayerWidget,
  widgetOrder: 18,
  quickAdd: [{ label: 'الصلاة القادمة', icon: MoonStar, to: '/prayer' }],
  defaultEnabled: true,
  order: 78,
})
