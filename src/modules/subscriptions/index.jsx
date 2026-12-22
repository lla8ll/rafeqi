import { lazy } from 'react'
import { RefreshCcw } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const SubscriptionsPage = lazy(() => import('./ui.jsx'))
const SubscriptionsWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.SubscriptionsWidget })))

// «اشتراكاتي» — الخدمات المدفوعة وكلفتها وتجديدها (مختلف عن تبويب الاشتراكات
// في «وثائقي» الخاص بوثائق العائلة ومواعيد انتهائها؛ لا تُنقل بيانات بينهما):
// مبلغ ودورة شهرية/سنوية/مخصصة بالأشهر أو الأيام، تجديد قادم بيوم ارتكاز
// يحفظ نهاية الشهر والسنة الكبيسة، وسيلة دفع وصفية فقط مع منع الأرقام
// الطويلة، حالة نشط/موقوف/ملغي، تنبيه قبل التجديد بأيام مختارة والتطبيق
// مفتوح، كلفة شهرية مكافئة وسنوية، وتأكيد تجديد يسجّل مصروفًا في «حساباتي»
// بمعرّف حتمي لكل دورة دون تكرار. يبدأ فارغًا.
export default defineModule({
  id: 'subscriptions',
  title: 'اشتراكاتي',
  icon: RefreshCcw,
  color: '#c2410c',
  description: 'خدماتك المدفوعة وكلفتها الحقيقية: مبلغ ودورة شهرية أو سنوية أو مخصصة بالأشهر أو الأيام، تاريخ تجديد قادم، وسيلة دفع وصفية فقط (لا أرقام بطاقات أبدًا)، حالة نشط أو موقوف أو ملغي، تنبيه قبل التجديد بعدد أيام تختاره والتطبيق مفتوح، ملخص كلفة شهرية مكافئة وإجمالي سنوي وأقرب التجديدات، وتأكيد التجديد بضغطة يسجّله مصروفًا في «حساباتي» دون تكرار ويقدّم التاريخ. مختلف عن اشتراكات «وثائقي» العائلية بمواعيد الانتهاء.',
  storage: 'subscriptions',
  navPlacement: 'home',
  routes: [{ path: 'subscriptions', component: SubscriptionsPage }],
  homeWidget: SubscriptionsWidget,
  widgetOrder: 19,
  quickAdd: [{ label: 'اشتراك', icon: RefreshCcw, to: '/subscriptions?new=1' }],
  defaultEnabled: true,
  order: 79,
})
