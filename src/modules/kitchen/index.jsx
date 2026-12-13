import { lazy } from 'react'
import { ChefHat, ShoppingBasket, BookOpen } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
import { guessSection } from './sections.js'
const KitchenPage = lazy(() => import('./KitchenPage.jsx'))
const KitchenWidget = lazy(() => import('./KitchenPage.jsx').then((m) => ({ default: m.KitchenWidget })))
import { addDaysISO } from '../../core/format.js'

export default defineModule({
  id: 'kitchen',
  title: 'المطبخ',
  icon: ChefHat,
  color: '#e8772e',
  description: 'قائمة مشتريات مرتبة حسب أقسام السوبرماركت، المخزن، الوصفات بالصور، وخطة طعام الأسبوع.',
  storage: 'kitchen',
  navPlacement: 'home',
  routes: [{ path: 'kitchen', component: KitchenPage }],
  homeWidget: KitchenWidget,
  widgetSize: 'half',
  quickAdd: [
    { label: 'للمشتريات', icon: ShoppingBasket, to: '/kitchen?tab=shopping' },
    { label: 'وصفة', icon: BookOpen, to: '/kitchen?tab=recipes&new=1' },
  ],
  seed: (api) => {
    const now = new Date().toISOString()
    const it = (name, qty = '') => ({ id: api.uid(), demo: true, name, qty, section: guessSection(name), done: false, createdAt: now })
    api.set('shopping', [it('طماطم', '١ كيلو'), it('حليب', '٢'), it('خبز صامولي'), it('رز بسمتي', '٥ كيلو'), it('دجاج', '٢'), it('مناديل')])
    api.set('pantry', [
      { id: api.uid(), demo: true, name: 'لبنة', qty: '١ علبة', expiry: addDaysISO(2), createdAt: now },
      { id: api.uid(), demo: true, name: 'تمر سكري', qty: '٣ كيلو', expiry: addDaysISO(60), createdAt: now },
      { id: api.uid(), demo: true, name: 'زبادي', qty: '٤', expiry: addDaysISO(-1), createdAt: now },
    ])
    api.set('recipes', [
      { id: api.uid(), demo: true, emoji: '🍛', title: 'كبسة دجاج', time: '60', servings: '5', photoId: null, createdAt: now,
        ingredients: 'دجاج\nرز بسمتي\nبصل\nطماطم\nبهارات كبسة\nهيل', steps: 'حمّر البصل ثم أضف الدجاج والبهارات.\nأضف الطماطم والماء واتركه حتى ينضج الدجاج.\nأضف الرز واتركه على نار هادئة ٢٥ دقيقة.' },
      { id: api.uid(), demo: true, emoji: '🥗', title: 'سلطة فتوش', time: '15', servings: '3', photoId: null, createdAt: now,
        ingredients: 'خس\nطماطم\nخيار\nخبز محمص\nليمون\nدبس رمان', steps: 'قطّع الخضار.\nأضف الخبز المحمص.\nتبّل بالليمون ودبس الرمان وزيت الزيتون.' },
    ])
  },
  order: 40,
})
