import { lazy } from 'react'
import { Users } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const FamilyPage = lazy(() => import('../../centers/family/Center.jsx'))
const FamilyWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.FamilyWidget })))

// «عائلتي» — فرد باسم وصلة وتاريخ ميلاد يغذي مناسباتي اختيارًا ومقاسات
// ملابس وأحذية وملاحظات خاصة وأفكار هدايا بميزانية وحالة، بحث سريع وملخص
// مناسبات قريبة داخل القسم. خصوصية مشددة: الويدجت عدّادات مجردة بلا أسماء.
export default defineModule({
  id: 'family',
  title: 'عائلتي',
  icon: Users,
  color: '#be123c',
  description: 'ملفات أفراد العائلة: صلة وميلاد ومقاسات وملاحظات خاصة وأفكار هدايا بميزانية وحالة وبحث سريع ومناسبات قريبة — بخصوصية مشددة لا تظهر بياناتهم في أي ملخص عام.',
  storage: 'family',
  navPlacement: 'home',
  routes: [{ path: 'family', component: FamilyPage }],
  homeWidget: FamilyWidget,
  widgetOrder: 29,
  quickAdd: [{ label: 'فرد من العائلة', icon: Users, to: '/family?new=1' }],
  defaultEnabled: true,
  order: 94,
})
