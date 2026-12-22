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
  description: 'قائمة مشتريات مرتبة حسب أقسام السوبرماركت، المخزن، وصفاتي بالصور والمقادير المضاعفة ووضع الطبخ، وخطة طعام الأسبوع.',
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
      { id: api.uid(), demo: true, emoji: '🍛', title: 'كبسة دجاج', time: '60', prepTime: '15', cookTime: '45', servings: '5', photoId: null, tags: ['غداء'], favorite: false, createdAt: now,
        ingredientsList: [
          { qty: 1, unit: 'حبة', name: 'دجاج' }, { qty: 3, unit: 'كوب', name: 'رز بسمتي' },
          { qty: 2, unit: 'حبة', name: 'بصل' }, { qty: 3, unit: 'حبة', name: 'طماطم' },
          { qty: 2, unit: 'ملعقة كبيرة', name: 'بهارات كبسة' }, { qty: 0.5, unit: 'ملعقة صغيرة', name: 'هيل' },
        ],
        stepsList: ['حمّر البصل ثم أضف الدجاج والبهارات.', 'أضف الطماطم والماء واتركه حتى ينضج الدجاج ٣٠ دقيقة.', 'أضف الرز واتركه على نار هادئة ٢٥ دقيقة.'],
        ingredients: '١ حبة دجاج\n٣ كوب رز بسمتي\n٢ حبة بصل\n٣ حبة طماطم\n٢ ملعقة كبيرة بهارات كبسة\nنصف ملعقة صغيرة هيل',
        steps: 'حمّر البصل ثم أضف الدجاج والبهارات.\nأضف الطماطم والماء واتركه حتى ينضج الدجاج ٣٠ دقيقة.\nأضف الرز واتركه على نار هادئة ٢٥ دقيقة.' },
      { id: api.uid(), demo: true, emoji: '🥗', title: 'سلطة فتوش', time: '15', prepTime: '15', cookTime: '', servings: '3', photoId: null, tags: ['سريع', 'صحي'], favorite: false, createdAt: now,
        ingredientsList: [
          { qty: 1, unit: 'حبة', name: 'خس' }, { qty: 2, unit: 'حبة', name: 'طماطم' },
          { qty: 2, unit: 'حبة', name: 'خيار' }, { qty: 1, unit: '', name: 'خبز محمص' },
          { qty: 1, unit: 'حبة', name: 'ليمون' }, { qty: 2, unit: 'ملعقة كبيرة', name: 'دبس رمان' },
        ],
        stepsList: ['قطّع الخضار.', 'أضف الخبز المحمص.', 'تبّل بالليمون ودبس الرمان وزيت الزيتون.'],
        ingredients: '١ حبة خس\n٢ حبة طماطم\n٢ حبة خيار\n١ خبز محمص\n١ حبة ليمون\n٢ ملعقة كبيرة دبس رمان',
        steps: 'قطّع الخضار.\nأضف الخبز المحمص.\nتبّل بالليمون ودبس الرمان وزيت الزيتون.' },
    ])
  },
  order: 40,
})
