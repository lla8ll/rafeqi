import { lazy } from 'react'
import { ListChecks } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const TasksPage = lazy(() => import('./ui.jsx'))
const TasksWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.TasksWidget })))

// «مهامي» — قوائم مهام ومشاريع (مختلف عن مهام «أجندتي» السريعة بعنوان
// واستحقاق وأولوية؛ هنا مشاريع وكانبان وخطوات فرعية): مهمة بمشروع/قائمة
// وأولوية واستحقاق اختياري وخطوات فرعية قابلة للتأشير وملاحظة، عروض
// اليوم (يشمل المتأخرة)/القادم/بلا تاريخ، لوحة كانبان للتنفيذ/جارية/منجزة
// بالسحب أو أزرار النقل، إضافة سريعة، تأجيل بضغطة لغدًا أو الأسبوع القادم،
// أرشيف منجز مع استعادة، وبحث. استيراد اختياري بنسخ من أجندتي دون مسّها
// ودون تكرار. goalId محجوز في البيانات لربط «أهدافي» لاحقًا. يبدأ فارغًا.
export default defineModule({
  id: 'tasks',
  title: 'مهامي',
  icon: ListChecks,
  color: '#be185d',
  description: 'قوائم مهام ومشاريع: مهمة بمشروع وأولوية واستحقاق اختياري وخطوات فرعية قابلة للتأشير وملاحظة، عروض اليوم والقادم وبلا تاريخ، لوحة كانبان (للتنفيذ/جارية/منجزة) بالسحب أو أزرار النقل، إضافة سريعة، تأجيل بضغطة لغدًا أو الأسبوع القادم، أرشيف للمنجز مع استعادة، وبحث. مختلف عن مهام «أجندتي» السريعة، مع استيراد اختياري منها بالنسخ دون مسّ بياناتها ودون تكرار.',
  storage: 'tasks',
  navPlacement: 'home',
  routes: [{ path: 'tasks', component: TasksPage }],
  homeWidget: TasksWidget,
  widgetOrder: 20,
  quickAdd: [{ label: 'مهمة', icon: ListChecks, to: '/tasks?new=1' }],
  defaultEnabled: true,
  order: 80,
})
