import { lazy } from 'react'
import { Scale, ArrowDownLeft } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const HuqooqPage = lazy(() => import('./HuqooqPage.jsx'))
const HuqooqWidget = lazy(() => import('./HuqooqPage.jsx').then((m) => ({ default: m.HuqooqWidget })))
import { seedHuqooq } from './store.js'

// «حقوقي» — دفتر الديون والأمانات والأغراض المعارة وهدايا المناسبات + الوصية (مقفلة برمز) وحاسبة مواريث إرشادية
export default defineModule({
  id: 'huqooq',
  title: 'حقوقي',
  icon: Scale,
  color: '#7c3aed',
  description: 'ما لك وما عليك بأكثر من عملة، الأقساط والتذكير، الأغراض المعارة، هدايا المناسبات، ووصيتك مقفلة برمز مع حساب إرشادي للمواريث.',
  storage: 'huqooq',
  navPlacement: 'home',
  routes: [{ path: 'dues', component: HuqooqPage }],
  homeWidget: HuqooqWidget,
  widgetOrder: 2,
  quickAdd: [{ label: 'دين / سلفة', icon: ArrowDownLeft, to: '/dues?new=1' }],
  seed: seedHuqooq,
  order: 47,
})
