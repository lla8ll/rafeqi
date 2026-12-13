import { lazy } from 'react'
import { Plane } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
import { packingTemplate, docsTemplate } from './templates.js'
const TravelPage = lazy(() => import('./TravelPage.jsx'))
const TripPage = lazy(() => import('./TravelPage.jsx').then((m) => ({ default: m.TripPage })))
const TravelWidget = lazy(() => import('./TravelPage.jsx').then((m) => ({ default: m.TravelWidget })))
import { addDaysISO } from '../../core/format.js'

export default defineModule({
  id: 'travel',
  title: 'السفر',
  icon: Plane,
  color: '#4f46e5',
  description: 'شنطة لكل مسافر حسب الطقس، الأوراق، المصاريف، وبرنامج يومًا بيوم.',
  storage: 'travel',
  navPlacement: 'home',
  routes: [
    { path: 'travel', component: TravelPage },
    { path: 'travel/:id', component: TripPage },
  ],
  homeWidget: TravelWidget,
  quickAdd: [{ label: 'رحلة', icon: Plane, to: '/travel?new=1' }],
  seed: (api) => {
    const start = addDaysISO(12)
    const packing = [...packingTemplate('cold', 'أنا'), ...packingTemplate('cold', 'سارة')]
    packing.slice(0, 5).forEach((p) => { p.done = true })
    api.set('trips', [{
      id: api.uid(), demo: true, destination: 'أبها (رحلة تجريبية)', start, end: addDaysISO(16), climate: 'cold', travelers: ['أنا', 'سارة'], currency: 'SAR',
      packing, docs: docsTemplate().slice(2, 5),
      expenses: [{ id: api.uid(), label: 'تذاكر الطيران', amount: '1240', currency: 'SAR', date: start }, { id: api.uid(), label: 'الفندق', amount: '1800', currency: 'SAR', date: start }],
      itinerary: { [start]: [{ id: api.uid(), time: '09:00', text: 'الوصول واستلام السيارة' }, { id: api.uid(), time: '16:00', text: 'جولة في السودة' }] },
      createdAt: new Date().toISOString(),
    }])
  },
  order: 60,
})
