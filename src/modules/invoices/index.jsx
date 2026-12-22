import { lazy } from 'react'
import { ReceiptText } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const InvoicesPage = lazy(() => import('./InvoicesPage.jsx'))
const InvoicesWidget = lazy(() => import('./InvoicesPage.jsx').then((m) => ({ default: m.InvoicesWidget })))

// «فواتيري» — فواتير وعروض أسعار عربية: بيانات مُصدِر مرة واحدة، بنود وخصم
// وضريبة قيمة مضافة، ترقيم متسلسل لا يتكرر، حالات ومتأخر محسوب، قالبا
// طباعة/PDF فاتحان دائمًا، تحويل عرض لفاتورة، وتسجيل المدفوعة دخلًا في حساباتي.
export default defineModule({
  id: 'invoices',
  title: 'فواتيري',
  icon: ReceiptText,
  color: '#7a1f2b',
  description: 'فواتير وعروض أسعار عربية ببيانات مُصدِر وشعار محلي، بنود بكمية وسعر، خصم مبلغ أو نسبة قبل ضريبة قيمة مضافة قابلة للتعديل (15٪ افتراضيًا)، ترقيم تلقائي INV/QUO لا يتكرر عند الحذف، حالات مسودة/مُرسلة/مدفوعة ومتأخرة محسوبة من الاستحقاق، قالبا طباعة وحفظ PDF فاتحان دائمًا، تحويل عرض السعر لفاتورة بضغطة، وتسجيل الفاتورة المدفوعة دخلًا في «حساباتي» دون تكرار.',
  storage: 'invoices',
  navPlacement: 'home',
  routes: [{ path: 'invoices', component: InvoicesPage }],
  homeWidget: InvoicesWidget,
  widgetOrder: 16,
  quickAdd: [{ label: 'فاتورة جديدة', icon: ReceiptText, to: '/invoices?new=1' }],
  defaultEnabled: true,
  order: 76,
})
