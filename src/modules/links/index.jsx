import { lazy } from 'react'
import { Link2 } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const LinksPage = lazy(() => import('./LinksPage.jsx'))
const LinksWidget = lazy(() => import('./LinksPage.jsx').then((m) => ({ default: m.LinksWidget })))

// «روابطي» — روابط ومقالات محفوظة محليًا: وسوم ومجلدات وحالات قراءة،
// بحث فوري، تصدير/استيراد JSON وإشارات مرجعية HTML، واستقبال مشاركة أندرويد.
export default defineModule({
  id: 'links',
  title: 'روابطي',
  icon: Link2,
  color: '#7a1f2b',
  description: 'حفظ الروابط والمقالات بعنوان ووصف ووسوم ومجلدات، حالات للقراءة لاحقًا/مقروء/مفضلة، بحث فوري بالعنوان والوسم والنطاق، جلب عنوان اختياري مباشر من متصفحك دون خادم وسيط، تصدير واستيراد JSON وإشارات مرجعية HTML بمعاينة ومنع تكرار، واستقبال روابط من مشاركة أندرويد.',
  storage: 'links',
  navPlacement: 'home',
  routes: [{ path: 'links', component: LinksPage }],
  homeWidget: LinksWidget,
  widgetOrder: 13,
  quickAdd: [{ label: 'رابط جديد', icon: Link2, to: '/links?new=1' }],
  defaultEnabled: true,
  order: 73,
})
