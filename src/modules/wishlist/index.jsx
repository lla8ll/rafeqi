import { lazy } from 'react'
import { Sparkles } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const WishlistPage = lazy(() => import('./ui.jsx'))
const WishlistWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.WishlistWidget })))

// «أمنياتي» — مشتريات مؤجلة مدروسة: سعر متوقع ورابط يُحفظ كما هو وأولوية
// وسبب وقاعدة انتظار اختيارية (لا شراء قبل كذا يوم) وملخص إجمالي وما نضج،
// وعند الشراء تحويل لمصروف في حساباتي بضغطة وأرشفة أو إلغاء بسبب.
export default defineModule({
  id: 'wishlist',
  title: 'أمنياتي',
  icon: Sparkles,
  color: '#a21caf',
  description: 'قائمة مشتريات مؤجلة بسعر متوقع وأولوية وسبب وقاعدة انتظار ضد الاندفاع، ملخص ما نضج منها بعد المدة، وتحويل الشراء لمصروف في حساباتي وأرشفته أو إلغاؤه بسبب تتعلم منه.',
  storage: 'wishlist',
  navPlacement: 'home',
  routes: [{ path: 'wishes', component: WishlistPage }],
  homeWidget: WishlistWidget,
  widgetOrder: 27,
  quickAdd: [{ label: 'أمنية', icon: Sparkles, to: '/wishes?new=1' }],
  defaultEnabled: true,
  order: 90,
})
