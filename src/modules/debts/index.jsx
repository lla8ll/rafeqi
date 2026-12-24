import { lazy } from 'react'
import { HandCoins } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const DebtsPage = lazy(() => import('./ui.jsx'))
const DebtsWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.DebtsWidget })))

// «ديوني وأقساطي» — سجل خاص لمن يدين لك ومن تدين له: التزام بشخص واتجاه
// ومبلغ أصلي وموعد سداد واحد أو أقساط شهرية (عدد ومبلغ ويوم استحقاق يُقصّ
// لآخر الشهر القصير وآخر قسط يطابق الأصلي)، دفعات جزئية ومتبقٍّ تلقائي
// وحالة قائم/قريب/متأخر/مسدد وتنبيه قبل الموعد والتطبيق مفتوح، ملخص إجمالي
// ما لك وما عليك والصافي، وربط اختياري بحساباتي (الدفعة مصروف أو دخل
// بضغطة وبمعرّف ثابت لا يتكرر). سجل شخصي لا وثيقة قانونية، يبدأ فارغًا.
export default defineModule({
  id: 'debts',
  title: 'ديوني وأقساطي',
  icon: HandCoins,
  color: '#7c2d12',
  description: 'سجل خاص لمن يدين لك ومن تدين له: مبلغ أصلي وموعد سداد أو أقساط شهرية، دفعات جزئية ومتبقٍّ تلقائي وحالة قائم/متأخر/مسدد وتنبيه قبل الموعد، ملخص ما لك وما عليك، وربط اختياري بحساباتي. سجل شخصي على جهازك لا وثيقة قانونية.',
  storage: 'debts',
  navPlacement: 'home',
  routes: [{ path: 'debts', component: DebtsPage }],
  homeWidget: DebtsWidget,
  widgetOrder: 24,
  quickAdd: [{ label: 'دين أو قسط', icon: HandCoins, to: '/debts?new=1' }],
  defaultEnabled: true,
  order: 84,
})
