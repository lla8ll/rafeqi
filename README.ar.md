# رفيقي — دليل إضافة قسم جديد (إضافة)

كل قسم في «رفيقي» وحدة مستقلة داخل `src/modules/<id>/`، وكل الوحدات مسجّلة في ملف واحد فقط: **`src/modules/registry.js`**.

## أضف قسمًا في ٤ خطوات

1. **انسخ المثال الفارغ**
   ```bash
   cp -r src/modules/_example src/modules/notes2
   ```
2. **عدّل التعريف** في `src/modules/notes2/index.jsx`:
   ```js
   export default defineModule({
     id: 'notes2',                 // إنجليزي صغير، فريد — يصير الرابط /notes2
     title: 'ملاحظاتي ٢',          // الاسم الظاهر
     icon: Puzzle,                 // أي أيقونة من https://lucide.dev
     color: '#64748b',
     storage: 'notes2',            // مساحة التخزين الخاصة بالقسم
     navPlacement: 'home',         // 'home' بطاقة في «أقسامي» | 'bottom' | 'hidden'
     routes: [{ path: 'notes2', component: ExamplePage }],
     quickAdd: [],                 // اختصارات زر +  مثل: [{ label: 'ملاحظة', icon: Puzzle, to: '/notes2?new=1' }]
     defaultEnabled: true,         // اجعلها true ليظهر مباشرة
     order: 70,
   })
   ```
3. **سجّله** في `src/modules/registry.js`:
   ```js
   import notes2 from './notes2/index.jsx'
   export default [ /* ... */, notes2 ]
   ```
4. **شغّل** `npm run dev` — يظهر القسم في الرئيسية تحت «أقسامي» وفي الإعدادات ← الأقسام (تقدر تفعّله/تعطّله من هناك).

## أدوات جاهزة تستخدمها داخل القسم
| الأداة | الاستخدام |
|---|---|
| `useCollection(ns, 'items')` من `core/storage.js` | قائمة محفوظة محليًا مع `add / update / remove` |
| `useStore(ns, key, initial)` | قيمة واحدة محفوظة (مثل الإعدادات) |
| `saveBlob / useBlobUrl / compressImage` | حفظ صور وصوت في IndexedDB |
| `Page, Card, Button, Sheet, Field, Input, Tabs, Chip…` من `components/ui.jsx` | واجهة موحّدة RTL |
| `useNewParam()` من `core/hooks.js` | يفتح نموذج الإضافة عند `?new=1` (لزر +) |
| `getPosition / distanceKm` من `core/geo.js` | الموقع والمسافة |
| `downloadIcs` من `core/ics.js` | تصدير للتقويم مع تنبيه |
| `notifyOnce(ns, tag, title, body)` من `core/notify.js` | تنبيه متصفح مرة واحدة يوميًا لكل وسم (v1.2) |
| `toHijri / fromHijri / formatHijri` من `core/hijri.js` | التاريخ الهجري (أم القرى) |

## حقول اختيارية
- `homeWidget`: مكوّن يظهر في «ملخّص يومك» بالرئيسية (`widgetSize: 'half'` لنصف عرض).
- `navItems`: عناصر الشريط السفلي (لـ `navPlacement: 'bottom'`، الحد ٤ عناصر مع زر +).
- `seed(api)`: بيانات تجريبية عند أول تشغيل — ضع `demo: true` على كل عنصر ليُمسح بزر «مسح البيانات التجريبية».

## الإزالة
احذف السطر من `registry.js` (أو عطّل القسم من الإعدادات). بيانات القسم تبقى في الجهاز تحت المفتاح `rafeqi:<storage>:*`.

## المزامنة السحابية (v1.1)
أي بيانات تحفظها بـ `useStore` / `useCollection` / `writeJSON` تتزامن تلقائيًا مع حساب المستخدم إذا كان مسجّل دخول — ما تحتاج تكتب أي كود للمزامنة. كل مفتاح `rafeqi:<storage>:<key>` = صف في جدول `records`، والملفات من `saveBlob` تنرفع لمجلد المستخدم في Storage. لا تكتب في `localStorage` مباشرة (تفوت المزامنة)؛ وإذا اضطريت استدعِ `touchKeys([fullKey])` ثم `notifyAll()`.
