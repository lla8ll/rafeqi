import { lazy } from 'react'
import { PartyPopper } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const OccasionsPage = lazy(() => import('./OccasionsPage.jsx'))
const OccasionsWidget = lazy(() => import('./OccasionsPage.jsx').then((m) => ({ default: m.OccasionsWidget })))

// «مناسباتي» — عدّ تنازلي للمناسبات السنوية والكبيرة، ميلادية وهجرية، محليًا دون حساب
export default defineModule({
  id: 'occasions',
  title: 'مناسباتي',
  icon: PartyPopper,
  color: '#7a1f2b',
  description: 'مناسبات ميلادية أو هجرية، سنوية تتجدد تلقائيًا أو لمرة واحدة، عدّ تنازلي بالأيام مرتّب بالأقرب وأرشيف لما مضى، فئات وهدية مخططة، تذكير قبلها بعدد أيام تختاره، وصورة عدّ تنازلي للمشاركة.',
  storage: 'occasions',
  navPlacement: 'home',
  routes: [{ path: 'occasions', component: OccasionsPage }],
  homeWidget: OccasionsWidget,
  widgetOrder: 12,
  quickAdd: [{ label: 'مناسبة', icon: PartyPopper, to: '/occasions?new=1' }],
  defaultEnabled: true,
  order: 72,
})
