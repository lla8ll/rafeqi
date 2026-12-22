import { lazy } from 'react'
import { Wallet, ReceiptText } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const FinancePage = lazy(() => import('./FinancePage.jsx'))
const FinanceWidget = lazy(() => import('./FinancePage.jsx').then((m) => ({ default: m.FinanceWidget })))

// «حساباتي» — المصروفات والدخل والميزانية الشهرية والمعاملات المتكررة، محليًا دون حساب
export default defineModule({
  id: 'finance',
  title: 'حساباتي',
  icon: Wallet,
  color: '#047857',
  description: 'مصروفاتك ودخلك بتصنيفات وميزانية شهرية لكل تصنيف مع تنبيه عند 80٪ والتجاوز، معاملات متكررة تُولَّد في موعدها، بحث وتصفية وتصدير CSV.',
  storage: 'finance',
  navPlacement: 'home',
  routes: [{ path: 'finance', component: FinancePage }],
  homeWidget: FinanceWidget,
  widgetOrder: 10,
  quickAdd: [{ label: 'معاملة', icon: ReceiptText, to: '/finance?new=1' }],
  defaultEnabled: true,
  order: 70,
})
