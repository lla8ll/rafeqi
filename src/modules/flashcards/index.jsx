import { lazy } from 'react'
import { GraduationCap } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const FlashcardsPage = lazy(() => import('./FlashcardsPage.jsx'))
const FlashcardsWidget = lazy(() => import('./FlashcardsPage.jsx').then((m) => ({ default: m.FlashcardsWidget })))

// «كلماتي» — بطاقات تعليمية بتكرار متباعد SM-2: مجموعات وجه/ظهر ومثال ووسوم،
// إضافة سريعة واستيراد CSV/TSV بمعاينة ودمج دون تكرار، جلسة مراجعة بقلب
// البطاقة وتقييم نسيت/صعب/جيد/سهل يجدول المراجعة التالية (ease/interval/
// reps/lapses/dueDate)، إحصاءات مستحق اليوم والاحتفاظ وسلسلة المراجعة،
// ومجموعة مفردات إنجليزية جاهزة تُثبَّت بطلب المستخدم فقط. يبدأ فارغًا.
export default defineModule({
  id: 'flashcards',
  title: 'كلماتي',
  icon: GraduationCap,
  color: '#0f766e',
  description: 'بطاقات تعليمية بتكرار متباعد SM-2: مجموعات بوجه وظهر ومثال ووسوم، إضافة سريعة واستيراد CSV/TSV بمعاينة ودمج دون تكرار (نفس الوجه والظهر في المجموعة) بحد حجم وصفوف، جلسة مراجعة بقلب البطاقة وتقييم نسيت/صعب/جيد/سهل يحدد موعد المراجعة التالية وتعمل دون اتصال، إحصاءات مستحق اليوم ونسبة الاحتفاظ وسلسلة أيام المراجعة، بحث وتعديل وحذف، ومجموعة مفردات إنجليزية أساسية جاهزة (٣٠ بطاقة) تُثبَّت بطلبك فقط.',
  storage: 'flashcards',
  navPlacement: 'home',
  routes: [{ path: 'flashcards', component: FlashcardsPage }],
  homeWidget: FlashcardsWidget,
  widgetOrder: 17,
  quickAdd: [{ label: 'بطاقة', icon: GraduationCap, to: '/flashcards?new=1' }],
  defaultEnabled: true,
  order: 77,
})
