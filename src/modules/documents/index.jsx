import { lazy } from 'react'
import { ShieldCheck, CreditCard } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const DocumentsPage = lazy(() => import('./DocumentsPage.jsx'))
const DocumentsWidget = lazy(() => import('./DocumentsPage.jsx').then((m) => ({ default: m.DocumentsWidget })))
import { seedDocuments } from './store.js'

export default defineModule({
  id: 'documents',
  title: 'وثائقي',
  icon: ShieldCheck,
  color: '#0e7490',
  description: 'الإقامة والجوازات والرخص والاشتراكات لكل فرد في العائلة، بعدّاد انتهاء وتاريخ هجري وميلادي وتنبيهات.',
  storage: 'documents',
  navPlacement: 'home',
  routes: [{ path: 'documents', component: DocumentsPage }],
  homeWidget: DocumentsWidget,
  widgetOrder: 1,
  quickAdd: [{ label: 'وثيقة / اشتراك', icon: CreditCard, to: '/documents?new=1' }],
  seed: seedDocuments,
  order: 45,
})
