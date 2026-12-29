import { lazy } from 'react'
import { Target } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const GoalsPage = lazy(() => import('../../centers/goals/Center.jsx'))
const GoalsWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.GoalsWidget })))

// «أهدافي» — هدف بعنوان وسبب شخصي وتاريخ مستهدف ومقياس تقدم (خطوات خاصة
// ومهام مرتبطة من مهامي عبر goalId، أو نسبة يدوية، أو رقم مستهدف بوحدة)،
// عادات مرتبطة، شريط تقدم ومراجعة شهرية (تقدم/تعثر/خطوة تالية) تستحق بعد
// 30 يومًا، حالات نشط/متوقف/محقق/مؤرشف واحتفال هادئ عند التحقيق.
export default defineModule({
  id: 'goals',
  title: 'أهدافي',
  icon: Target,
  color: '#0f766e',
  description: 'أهداف بسبب شخصي وتاريخ مستهدف ومقياس تقدم بخطوات ومهام مرتبطة من مهامي أو نسبة يدوية أو رقم مستهدف، عادات مرتبطة ومراجعة شهرية قصيرة وحالات نشط ومتوقف ومحقق ومؤرشف.',
  storage: 'goals',
  navPlacement: 'home',
  routes: [{ path: 'goals', component: GoalsPage }],
  homeWidget: GoalsWidget,
  widgetOrder: 28,
  quickAdd: [{ label: 'هدف', icon: Target, to: '/goals?new=1' }],
  defaultEnabled: true,
  order: 92,
})
