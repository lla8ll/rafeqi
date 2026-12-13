import { lazy } from 'react'
// ✨ إضافة مثال فارغة — انسخ هذا المجلد لتبدأ قسمًا جديدًا (راجع README.ar.md)
import { Puzzle } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const ExamplePage = lazy(() => import('./ExamplePage.jsx'))

export default defineModule({
  id: 'example',               // معرّف فريد بالإنجليزي (يصير الرابط /example)
  title: 'إضافتي',             // الاسم الظاهر
  icon: Puzzle,                // أي أيقونة من lucide.dev
  color: '#64748b',
  description: 'قسم مثال فارغ لتبني عليه إضافتك الخاصة.',
  storage: 'example',          // مساحة التخزين الخاصة بالقسم
  navPlacement: 'home',        // 'home' بطاقة في الرئيسية | 'bottom' | 'hidden'
  routes: [{ path: 'example', component: ExamplePage }],
  quickAdd: [],                // مثال: [{ label: 'عنصر', icon: Puzzle, to: '/example?new=1' }]
  defaultEnabled: false,       // مخفي افتراضيًا — فعّله من الإعدادات ← الأقسام
  order: 900,
})
