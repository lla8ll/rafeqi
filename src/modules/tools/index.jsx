import { lazy } from 'react'
import { Wrench } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const ToolsPage = lazy(() => import('./ToolsPage.jsx'))
const ToolsWidget = lazy(() => import('./ToolsWidget.jsx'))

// «أدواتي» — صندوق أدوات يعمل في المتصفح 100٪ محليًا: ضغط صور، صور إلى PDF،
// QR، تحويل هجري/ميلادي، عدّاد نصوص، مولّد كلمات مرور. كل أداة حزمة كسولة
// مستقلة، ولا بيانات محفوظة إلا تفضيلات بسيطة — لا رفع ملفات لأي خادم أبدًا.
export default defineModule({
  id: 'tools',
  title: 'أدواتي',
  icon: Wrench,
  color: '#7a1f2b',
  description: 'صندوق أدوات محلي يعمل دون اتصال: ضغط الصور وتغيير مقاسها وتحويل صيغتها، صور إلى PDF بترتيب ومقاس صفحة، مولّد QR لنص ورابط وبيانات اتصال، محوّل هجري/ميلادي مع تقويم شهري، عدّاد كلمات مع إزالة تكرار وفرز أسطر، ومولّد كلمات مرور قوية — كل المعالجة على جهازك بلا رفع لأي خادم.',
  storage: 'tools',
  navPlacement: 'home',
  routes: [{ path: 'tools', component: ToolsPage }],
  homeWidget: ToolsWidget,
  widgetOrder: 15,
  quickAdd: [{ label: 'أداة سريعة', icon: Wrench, to: '/tools' }],
  defaultEnabled: true,
  order: 75,
})
