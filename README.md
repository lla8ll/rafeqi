<div dir="rtl" align="center">

<img src="public/icons/icon-192.png" width="110" alt="أيقونة رفيقي">

# رفيقي · Rafeqi

### نظّم حياتك في مكان واحد

**منظّم حياة شخصي عربي (RTL) يعمل كتطبيق ويب تقدّمي PWA على الجوال وسطح المكتب،
يجمع العبادة والأجندة والأماكن والمطبخ والمواعيد والسفر والوثائق والسيرة الذاتية
والحقوق والمركبات في تطبيق واحد — يعمل دون إنترنت، وبياناتك على جهازك،
ومع حساب اختياري تتزامن بين أجهزتك.**

[![الموقع](https://img.shields.io/badge/الموقع-rafeqi.vercel.app-b91c1c?style=for-the-badge)](https://rafeqi.vercel.app)
[![الإصدار](https://img.shields.io/badge/الإصدار-v1.5.0-92400e?style=for-the-badge)](https://github.com/lla8ll/rafeqi/releases/tag/v1.5.0)
[![CI](https://github.com/lla8ll/rafeqi/actions/workflows/ci.yml/badge.svg)](https://github.com/lla8ll/rafeqi/actions/workflows/ci.yml)
[![الترخيص](https://img.shields.io/badge/الترخيص-MIT-166534?style=for-the-badge)](LICENSE)

[جرّب التطبيق](https://rafeqi.vercel.app) ·
[سياسة الخصوصية](https://rafeqi.vercel.app/privacy.html) ·
[دليل إضافة قسم](README.ar.md) ·
[خارطة الطريق والتفاصيل](PROJECT.md)

</div>

<div dir="rtl">

## المحتويات

- [لماذا رفيقي؟](#لماذا-رفيقي)
- [الأقسام والمزايا](#الأقسام-والمزايا)
- [لقطات الشاشة](#لقطات-الشاشة)
- [الخصوصية والأمان](#الخصوصية-والأمان)
- [التقنية والمعمارية](#التقنية-والمعمارية)
- [التشغيل محليًا](#التشغيل-محليًا)
- [الاختبارات](#الاختبارات)
- [النشر](#النشر)
- [إضافة قسم جديد](#إضافة-قسم-جديد)
- [أندرويد (TWA)](#أندرويد-twa--google-play)
- [حدود معروفة](#حدود-معروفة)
- [الترخيص](#الترخيص)

## لماذا رفيقي؟

- **تطبيق واحد بدل عشرة:** أقسام مستقلة (وحدات) يمكن تفعيلها أو تعطيلها من الإعدادات، وكل قسم يعمل بمعزل عن الباقي — خطأ في قسم لا يُسقط التطبيق.
- **يعمل دون إنترنت (Offline-first):** يُثبَّت على الشاشة الرئيسية، وكل البيانات محلية أولًا؛ المزامنة اختيارية وتحدث عند عودة الاتصال.
- **بدون حساب:** وضع الضيف كامل المزايا. الحساب اختياري فقط لمزامنة البيانات والصور والتسجيلات بين الأجهزة عبر Supabase، وكل مستخدم يرى بياناته فقط (RLS).
- **عربي أصيل:** واجهة RTL كاملة، تاريخ هجري (أم القرى) بجانب الميلادي، مواقيت صلاة محسوبة محليًا، وأذكار من «حصن المسلم» بمصادرها.
- **بياناتك ملكك:** نسخة احتياطية مشفّرة بكلمة مرور (AES-256-GCM) أو JSON، وتصدير تذكيرات للتقويم بملفات `.ics`، وحذف كامل من داخل التطبيق.

## الأقسام والمزايا

| القسم | أبرز ما يقدمه |
|---|---|
| 🏠 **الرئيسية** | ترحيب بالتاريخين الهجري والميلادي، بطاقات الأقسام، «ملخّص يومك»، وزر **+** للإضافة السريعة |
| 🌙 **سكينة** | مواقيت الصلاة محليًا (adhan، أم القرى) وعدّاد للصلاة القادمة، أذكار بعدّاد ومصادر، صيام السنن والقضاء، ختمة بخطة يومية، صلة الرحم، الصدقة والزكاة، القبلة، وضع رمضان وقيام الليل، وصحتي (نوم/خطوات/وزن) |
| 🎙️ **أجندتي** | ملاحظات صوتية مع تفريغ نصي اختياري وقراءة بصوت عالٍ، ملاحظات نصية، ومهام بأولوية وتاريخ استحقاق |
| 📍 **أماكني** | خريطة OpenStreetMap، حفظ مكان من رابط تيك توك/إنستقرام/خرائط Google، قوائم جاهزة وخاصة، «زرته/أريد زيارته»، تقييم وصور، اقتراح مكان حسب الوقت والمسافة، و«حولي» مرتبة بالقرب |
| 🍳 **المطبخ** | مشتريات مرتبة حسب أقسام السوبرماركت، مخزن بتواريخ انتهاء، تبويب «وصفاتي» (وصفات بالصور المحلية، وقت تحضير وطبخ، مقادير بكمية ووحدة تتضاعف كسريًا بالعربية بتغيير الحصص، وسوم ومفضلة وبحث بالمكوّن، وضع طبخ بخط كبير وخطوة بخطوة وشاشة مضيئة ومؤقّتات من نص الخطوات يعمل دون اتصال، مشاركة نصية، وإضافة المقادير للمشتريات دون تكرار)، وخطة وجبات الأسبوع |
| 📅 **المواعيد** | مواعيد مصنّفة (صحة، عمل، سيارة…) قادمة وسابقة، وإضافة لتقويم الجهاز بملف `.ics` مع تذكير |
| ✈️ **السفر** | رحلات ومسافرون، شنطة حسب الطقس، أوراق مطلوبة، برنامج يومًا بيوم، ومصاريف بعدة عملات بمجموع لكل عملة |
| 🗂️ **وثائقي** | وثائق واشتراكات لكل فرد بالعائلة مع عدّاد انتهاء، إدخال هجري أو ميلادي، أنواع الإقامة، تجديد سريع، تنبيهات وتصدير `.ics` |
| 📄 **سيرتي** | معالج ٥ خطوات بالعربي والإنجليزي، نسخة مفصّلة لكل وظيفة بمطابقة كلمات الإعلان محليًا، متابعة التقديمات، حفظ PDF، وإعادة صياغة اختيارية بالذكاء الاصطناعي |
| ⚖️ **حقوقي** | ما لك وما عليك (سلف، أمانات، بيع بالآجل…) بعملات متعددة وأقساط وكشف واتساب، المناسبات والهدايا، **الوصية** بقفل PIN محلي، و**حاسبة مواريث إرشادية** |
| 🚗 **مركباتي** | سيارة ودباب وسكوتر، صيانة خاصة بكل نوع بتذكير بالكيلو أو المدة، وقود/شحن وحساب التكلفة، استمارة وتأمين وفحص، دليل لمبات الطبلون وأكواد OBD-II |
| 💰 **حساباتي** | مصروفات ودخل بتصنيفات قابلة للتعديل، ملخص شهري ورسم حسب التصنيف ومقارنة بالشهر الماضي، ميزانية لكل تصنيف بتنبيه عند 80٪ والتجاوز، معاملات متكررة تُولَّد في موعدها مع تخطي شهر، بحث وتصفية وتصدير CSV، بعملة واحدة (الريال افتراضيًا) |
| 🔁 **عاداتي** | متتبع عادات بأيقونة وأيام أسبوع مستهدفة وهدف يومي (مرة/عدد/دقائق)، تأشير بضغطة يعمل دون اتصال، سلسلة حالية وأطول سلسلة، نسبة إنجاز الأسبوع والشهر، تقويم شهري ملوّن لكل عادة، ترتيب وأرشفة تحفظ التاريخ، وتذكير اختياري بإشعار المتصفح |
| 🎉 **مناسباتي** | مناسبات ميلادية أو هجرية (أم القرى)، سنوية تتجدد تلقائيًا أو لمرة واحدة، عدّ تنازلي بالأيام مرتّب بالأقرب وأرشيف لما مضى، فئات (عائلية/عمل/سفر/ذكرى) وهدية مخططة، تذكير قبلها بعدد أيام تختاره بإشعار المتصفح، صورة عدّ تنازلي للمشاركة، واستيراد اختياري بنسخ لمرة واحدة من هدايا «حقوقي» |
| 🔗 **روابطي** | حفظ روابط ومقالات بعنوان ووصف ووسوم ومجلدات (حذف المجلد لا يحذف روابطه)، حالات للقراءة لاحقًا/مقروء/مفضلة، بحث فوري بالعنوان والوسم والنطاق والوصف، جلب عنوان اختياري بـ fetch مباشر من المتصفح دون خادم وسيط (غالبًا يمنعه CORS فيبقى العنوان اليدوي/من النطاق، ولا جلب favicon)، تصدير/استيراد JSON وإشارات مرجعية HTML بصيغة المتصفحات مع معاينة ودمج آمن ومنع تكرار بالرابط المطبع، واستقبال من مشاركة أندرويد عبر share_target بعد تثبيت التطبيق |
| 📚 **قراءاتي** | متتبع كتب بحالات أقرأه/أنهيته/أريد قراءته/توقفت، غلاف صورة محلية مضغوطة تدخل النسخة الاحتياطية، تقدم بالصفحة الحالية ونسبة مئوية (الإنهاء يضبط 100٪ وتاريخ الإنهاء)، تقييم نجوم ومراجعة قصيرة، اقتباسات برقم صفحة مع بحث ونسخ بضغطة، بحث وتصفية بالحالة، وهدف سنوي بعدد الكتب وشريط تقدم وملخص سنوي |
| 🛠️ **أدواتي** | صندوق أدوات يعمل في المتصفح **100٪ محليًا** (ويعمل دون اتصال بعد أول تحميل، وكل أداة تُحمَّل كسولًا عند فتحها فقط): ضغط الصور وتغيير مقاسها وتحويل صيغتها JPG/PNG/WebP مع معاينة قبل/بعد وحجم الملف، صور إلى PDF بترتيب قابل للتعديل ومقاس صفحة A4/Letter/حسب الصورة (PDF يُبنى يدويًا بتضمين JPEG دون مكتبة)، مولّد QR لنص ورابط وبيانات اتصال vCard بتنزيل PNG/SVG (مكتبة `qrcode-generator` الصغيرة بلا تبعيات، توليد محلي بلا خدمة خارجية)، محوّل هجري/ميلادي (أم القرى) مع تقويم شهري، عدّاد كلمات وحروف وأسطر وزمن قراءة مع إزالة الأسطر المكررة وفرزها، ومولّد كلمات مرور قوية بـ `crypto.getRandomValues` ومقياس قوة ونسخ فوري لا تُحفظ أبدًا — لا رفع ملفات لأي خادم، ولا بيانات محفوظة إلا تفضيلات بسيطة، مع حدود حجم واضحة ورسائل خطأ عربية |
| 🧾 **فواتيري** | فواتير وعروض أسعار عربية: بيانات مُصدِر مرة واحدة (اسم وجوال وبريد ورقم ضريبي وشعار محلي)، عميل وبنود بكمية وسعر، خصم مبلغ أو نسبة قبل ضريبة قيمة مضافة قابلة للتعديل (15٪ افتراضيًا) بحساب هللات دقيق، ترقيم تلقائي `INV-0001`/`QUO-0001` لا يتكرر عند الحذف، حالات مسودة/مُرسلة/مدفوعة ومتأخرة محسوبة من الاستحقاق مع ويدجت مستحق/متأخر، قالبا طباعة وحفظ PDF من المتصفح فاتحان دائمًا حتى في الوضع الليلي والمطبوع مطابق للمعاينة، تحويل عرض السعر لفاتورة بضغطة، تسجيل الفاتورة المدفوعة دخلًا في «حساباتي» دون تكرار، وبحث وتصفية بالحالة والنوع |
| 🎓 **كلماتي** | بطاقات تعليمية بتكرار متباعد **SM-2** موثق في الكود (ease يبدأ 2.5 بحد أدنى 1.3، فترات «جيد» 1 ثم 6 ثم ×ease، «نسيت» يعيد البطاقة لغدًا ويزيد lapses): مجموعات بوجه/ظهر ومثال اختياري ووسوم، إضافة سريعة (حفظ وأخرى)، استيراد CSV/TSV بمعاينة ودمج دون تكرار (نفس الوجه+الظهر في المجموعة) بحد 512KB و2000 صف وعناوين عربية/إنجليزية وحقول مقتبسة، جلسة مراجعة بقلب البطاقة وتقييم نسيت/صعب/جيد/سهل مع معاينة الموعد على كل زر وتعمل دون اتصال، إحصاءات مستحق اليوم ونسبة احتفاظ من سجل المراجعات وسلسلة أيام مراجعة وويدجت في الرئيسية، بحث وتعديل/حذف بطاقة ومجموعة (حذف المجموعة بتأكيد يحذف بطاقاتها)، ويبدأ فارغًا مع مجموعة مفردات إنجليزية أساسية جاهزة (٣٠ بطاقة) تُثبَّت بطلب المستخدم فقط |
| 🌙 **مواقيتي** | مواقيت الخمس والشروق محسوبة محليًا بمكتبة `adhan` (نفس حساب «سكينة»، أم القرى افتراضيًا وعشاء رمضان 120 دقيقة) مع عدّ تنازلي وتمييز الحالية/القادمة عبر منتصف الليل، طرق حساب أخرى ومذهب العصر وتعديل دقائق لكل وقت، مدينة مُزامَنة مع سكينة أو إحداثيات يدوية أو موقع بضغطة صريحة لا يُحفظ إلا بموافقة، قبلة ببوصلة الجهاز أو زاوية ثابتة من الشمال، تاريخ وتقويم هجري شهري (أم القرى)، وتنبيه اختياري قبل الأذان/عنده بإشعار المتصفح والتطبيق مفتوح فقط؛ تفضيلات فقط `rafeqi:prayer:prefs` ويعمل دون اتصال |
| 👤 **حسابي** | تسجيل بالإيميل أو رابط سحري، مزامنة offline-first على مستوى العنصر مع سجل تعارضات، وحذف الحساب نهائيًا من داخل التطبيق |
| ⚙️ **الإعدادات** | تفعيل الأقسام، نسخة احتياطية مشفّرة `.rafeqi` أو JSON واستعادتها بدمج أو استبدال، بطاقة «سلامة البيانات»، وتعليمات التثبيت |

> الميزات غير المنفّذة لا تظهر في الواجهة؛ خارطة الطريق وتفاصيل كل ميزة في [PROJECT.md](PROJECT.md).

## لقطات الشاشة

</div>

<p dir="rtl"><b>v1.2 — الأقسام الجديدة</b></p>
<table>
  <tr>
    <td align="center"><img src="previews/v1.2-home.png" width="220" alt="الرئيسية v1.2"><br><sub>الرئيسية v1.2</sub></td>
    <td align="center"><img src="previews/v1.2-sakina-today.png" width="220" alt="سكينة — رفيقي"><br><sub>سكينة — رفيقي</sub></td>
    <td align="center"><img src="previews/v1.2-sakina-adhkar.png" width="220" alt="الأذكار"><br><sub>الأذكار</sub></td>
    <td align="center"><img src="previews/v1.2-sakina-fasting.png" width="220" alt="الصيام"><br><sub>الصيام</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/v1.2-sakina-wird.png" width="220" alt="الورد والختمة"><br><sub>الورد والختمة</sub></td>
    <td align="center"><img src="previews/v1.2-sakina-rahim.png" width="220" alt="صلة الرحم"><br><sub>صلة الرحم</sub></td>
    <td align="center"><img src="previews/v1.2-dues-summary.png" width="220" alt="حقوقي — الملخّص"><br><sub>حقوقي — الملخّص</sub></td>
    <td align="center"><img src="previews/v1.2-dues-ledger.png" width="220" alt="السجل"><br><sub>السجل</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/v1.2-dues-new.png" width="220" alt="تسجيل حق"><br><sub>تسجيل حق</sub></td>
    <td align="center"><img src="previews/v1.2-dues-will.png" width="220" alt="الوصية"><br><sub>الوصية</sub></td>
    <td align="center"><img src="previews/v1.2-dues-will-heirs.png" width="220" alt="الورثة والميراث"><br><sub>الورثة والميراث</sub></td>
    <td align="center"><img src="previews/v1.2-dues-will-locked.png" width="220" alt="الوصية مقفلة"><br><sub>الوصية مقفلة</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/v1.2-vehicles-list.png" width="220" alt="مركباتي"><br><sub>مركباتي</sub></td>
    <td align="center"><img src="previews/v1.2-vehicles-car.png" width="220" alt="السيارة"><br><sub>السيارة</sub></td>
    <td align="center"><img src="previews/v1.2-vehicles-car-service.png" width="220" alt="صيانة السيارة"><br><sub>صيانة السيارة</sub></td>
    <td align="center"><img src="previews/v1.2-vehicles-car-fuel.png" width="220" alt="الوقود"><br><sub>الوقود</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/v1.2-vehicles-car-papers.png" width="220" alt="التجديدات"><br><sub>التجديدات</sub></td>
    <td align="center"><img src="previews/v1.2-vehicles-moto-service.png" width="220" alt="صيانة الدباب"><br><sub>صيانة الدباب</sub></td>
    <td align="center"><img src="previews/v1.2-vehicles-scooter.png" width="220" alt="السكوتر"><br><sub>السكوتر</sub></td>
    <td align="center"><img src="previews/v1.2-vehicles-scooter-charge.png" width="220" alt="شحن السكوتر"><br><sub>شحن السكوتر</sub></td>
  </tr>
</table>

<p dir="rtl">لقطات سطح المكتب: [home](previews/v1.2-desktop-home.png) · [sakina](previews/v1.2-desktop-sakina.png) · [sakina-adhkar](previews/v1.2-desktop-sakina-adhkar.png) · [dues](previews/v1.2-desktop-dues.png) · [dues-will](previews/v1.2-desktop-dues-will.png) · [vehicles](previews/v1.2-desktop-vehicles.png) · [vehicles-car](previews/v1.2-desktop-vehicles-car.png)</p>

<p dir="rtl"><b>v1.0 / v1.1</b></p>

<table>
  <tr>
    <td align="center"><img src="previews/iphone-xsmax-home.png" width="220" alt="الرئيسية"><br><sub>الرئيسية</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-places-map.png" width="220" alt="أماكني"><br><sub>أماكني</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-wishlist.png" width="220" alt="أريد زيارته"><br><sub>أريد زيارته</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-nearby.png" width="220" alt="حولي"><br><sub>حولي</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/iphone-xsmax-place-from-link.png" width="220" alt="حفظ مكان من رابط"><br><sub>حفظ مكان من رابط</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-pick-for-me.png" width="220" alt="اقترح مكان"><br><sub>اقترح مكان</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-quickadd.png" width="220" alt="الإضافة السريعة"><br><sub>الإضافة السريعة</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-agenda.png" width="220" alt="أجندتي"><br><sub>أجندتي</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/iphone-xsmax-kitchen.png" width="220" alt="المطبخ"><br><sub>المطبخ</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-appointments.png" width="220" alt="المواعيد"><br><sub>المواعيد</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-travel.png" width="220" alt="السفر"><br><sub>السفر</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-trip.png" width="220" alt="تفاصيل رحلة"><br><sub>تفاصيل رحلة</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/iphone-xsmax-documents.png" width="220" alt="وثائقي"><br><sub>وثائقي</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-documents-add-hijri.png" width="220" alt="إضافة وثيقة بالهجري"><br><sub>إضافة وثيقة بالهجري</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-documents-renew.png" width="220" alt="تجديد وثيقة"><br><sub>تجديد وثيقة</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-cv-hub.png" width="220" alt="سيرتي"><br><sub>سيرتي</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/iphone-xsmax-cv-wizard.png" width="220" alt="معالج السيرة"><br><sub>معالج السيرة</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-cv-tailor.png" width="220" alt="سيرة لوظيفة"><br><sub>سيرة لوظيفة</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-cv-tailored-preview.png" width="220" alt="معاينة السيرة المفصّلة"><br><sub>معاينة السيرة المفصّلة</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-cv-preview-en.png" width="220" alt="السيرة بالإنجليزي"><br><sub>السيرة بالإنجليزي</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/iphone-xsmax-cv-applications.png" width="220" alt="التقديمات"><br><sub>التقديمات</sub></td>
    <td align="center"><img src="previews/iphone-xsmax-settings.png" width="220" alt="الإعدادات"><br><sub>الإعدادات</sub></td>
    <td align="center"><img src="previews/live-v1.1-signin.png" width="220" alt="تسجيل الدخول"><br><sub>تسجيل الدخول</sub></td>
    <td align="center"><img src="previews/live-v1.1-account.png" width="220" alt="حسابي"><br><sub>حسابي</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="previews/live-v1.1-home-signed-in.png" width="220" alt="الرئيسية بعد الدخول"><br><sub>الرئيسية بعد الدخول</sub></td>
    <td align="center"><img src="previews/live-v1.1-signup.png" width="220" alt="حساب جديد"><br><sub>حساب جديد</sub></td>
    <td></td>
    <td></td>
  </tr>
</table>

<div dir="rtl">

## الخصوصية والأمان

**كضيف (بدون حساب):** بياناتك تبقى على جهازك — نصوص وقوائم في `localStorage` تحت مفاتيح `rafeqi:<القسم>:<المفتاح>`، وصور وتسجيلات في IndexedDB (قاعدة `rafeqi-files`). الطلبات الخارجية: بلاطات OpenStreetMap، وأسعار الصرف عند تحديثها، وخدمة الذكاء الاصطناعي إن فعّلتها.

**مع حساب (اختياري):** نسخة على جهازك ونسخة في Supabase؛ كل مفتاح صف في جدول `records` والملفات في مجلد خاص بالمستخدم، وقواعد RLS تضمن عزل كل مستخدم عن غيره (مختبرة بحسابين)، مع حدود حجم على الصفوف.

**حمايات مدمجة:**

- نسخة احتياطية مشفّرة على الجهاز: AES-256-GCM مع PBKDF2-SHA256 بـ 600,000 دورة وملح عشوائي؛ تُقبل ملفات `.yawmi` القديمة وتُحوَّل تلقائيًا. نسيان كلمة المرور يعني عدم إمكان الاسترجاع.
- ترويسات أمان على النشر: CSP صارمة، HSTS، منع التضمين في إطارات، وPermissions-Policy.
- دالة إعادة الصياغة بالذكاء الاصطناعي خلف خادم: مفتاح API لا يصل العميل أبدًا، وتتطلب جلسة موثقة مع حد معدل ومهلة وسقف رموز.
- حماية البيانات المحلية من التلف وامتلاء المساحة مع حجر للبيانات المشبوهة وبطاقة «سلامة البيانات».
- إجراءات CI مثبّتة ببصمات SHA، وملفات مفاتيح التوقيع مستبعدة من المستودع.

التفاصيل للمستخدمين في [سياسة الخصوصية](https://rafeqi.vercel.app/privacy.html).

## التقنية والمعمارية

| المجال | الأداة |
|---|---|
| الواجهة | React 19 + React Router 7 |
| البناء | Vite 8 (`@vitejs/plugin-react`) |
| التنسيق | Tailwind CSS 4 (`@tailwindcss/vite`) |
| PWA | `vite-plugin-pwa` (Workbox، تحديث باختيار المستخدم، تخزين بلاطات الخريطة) |
| الخرائط | Leaflet + react-leaflet (OpenStreetMap) |
| مواقيت الصلاة | adhan (حساب محلي بطريقة أم القرى) |
| التخزين | `localStorage` + IndexedDB عبر `idb-keyval` |
| الحسابات والمزامنة | Supabase (Auth + Postgres بـ RLS + Storage) |
| QR | `qrcode-generator` (MIT، بلا تبعيات، تُحمَّل كسولًا مع أداة QR فقط وتولّد محليًا) |
| الأيقونات والخط | `lucide-react` + Tajawal مضمّن محليًا |
| الاختبارات | Vitest (وحدة) + Playwright (طرفي ولقطات) |
| الاستضافة | Vercel (ملفات ثابتة + دالة خادم واحدة) |

كل قسم وحدة مستقلة في `src/modules/<id>/` مسجّلة في [`src/modules/registry.js`](src/modules/registry.js)، وتُحمَّل صفحاته كسولًا. النواة المشتركة في `src/core/` (تخزين، مزامنة، نسخ احتياطي، تقويم `.ics`، هجري، إملاء صوتي، ترحيل الهوية من الاسم القديم).

## التشغيل محليًا

يحتاج Node.js ‏22+ وnpm:

</div>

```bash
git clone https://github.com/lla8ll/rafeqi.git
cd rafeqi
npm install
npm run dev       # خادم التطوير
npm run build     # بناء نسخة الإنتاج في dist/
npm run preview   # معاينة نسخة الإنتاج محليًا
```

<div dir="rtl">

**الحسابات والمزامنة (اختياري):** انسخ [`.env.example`](.env.example) إلى `.env.local` واملأه:

</div>

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable/anon key>   # المفتاح العام فقط — لا تضع service-role أبدًا
```

<div dir="rtl">

بدون المتغيرين يعمل التطبيق كضيف فقط. مخطط قاعدة البيانات وقواعد الحماية في [`supabase/migrations/`](supabase/migrations/)، وأضف رابط موقعك في Supabase ← Authentication ← Site URL وRedirect URLs. إعادة الصياغة بالذكاء الاصطناعي اختيارية عبر متغيرات خادم في Vercel (`AI_API_KEY` واختياريًا `AI_ENDPOINT`/`AI_MODEL`)؛ بدونها تعيد الدالة 501 برسالة واضحة.

## الاختبارات

</div>

```bash
npm test                                   # اختبارات الوحدة (vitest)
npm run icons                              # توليد أيقونات التطبيق
npm run shots                              # لقطات بمقاس iPhone XS Max (يحتاج build + preview على 4173)
node scripts/auth-sync-test.mjs            # الحسابات والمزامنة والعزل (مستخدمَا اختبار)
node scripts/identity-migration-test.mjs   # ترحيل معرّفات الاسم القديم في متصفح حقيقي
OUT=previews node scripts/v13-backup-test.mjs   # النسخة المشفّرة طرفيًا
OUT=previews node scripts/v14-keyless-test.mjs  # ميزات v1.4 بساعة مزيّفة
```

<div dir="rtl">

يعمل CI على GitHub Actions مع كل دفع وطلب سحب: تثبيت، اختبارات، وبناء.

## النشر

منشور على **Vercel**: [`vercel.json`](vercel.json) يحدد الإطار وأمر البناء ومجلد الناتج، ويعيد توجيه المسارات إلى `index.html` (SPA) عدا `/api/`، ويمنع تخزين `sw.js`، ويضبط ترويسات الأمان. اربط المستودع بمشروع Vercel وأضف متغيرات البيئة (Production + Preview)، أو:

</div>

```bash
npx vercel          # معاينة
npx vercel --prod   # إنتاج
```

<div dir="rtl">

## إضافة قسم جديد

1. انسخ القالب [`src/modules/_example`](src/modules/_example) إلى مجلد جديد.
2. عدّل تعريف القسم عبر `defineModule` (المعرّف، الاسم، الأيقونة، المسارات، التنقل، اختصارات زر +).
3. سجّله في [`src/modules/registry.js`](src/modules/registry.js).
4. `npm run dev` — يظهر في «أقسامي» والإعدادات.

📘 الدليل الكامل بالأدوات الجاهزة في **[README.ar.md](README.ar.md)**.

## أندرويد (TWA / Google Play)

يُغلَّف الموقع كما هو كـ Trusted Web Activity (الحزمة `com.threebot.rafeqi`، إعداد Bubblewrap في `twa-manifest.json`) فتصل تحديثات الموقع فورًا دون إعادة بناء. البناء بسير عمل `android-twa.yml` اليدوي، وسياسة الخصوصية وملف `/.well-known/assetlinks.json` منشوران. بصمة شهادة مفتاح التوقيع الحقيقية مضبوطة في assetlinks. قبل النشر العام يلزم: حساب Play Console واختباره المغلق، وحفظ مفتاح التوقيع وكلمة مروره بأمان مع نسخة احتياطية.

## حدود معروفة

- **الإشعارات تعمل والتطبيق مفتوح فقط** (لا خادم Push)؛ البديل المضمون تصدير التذكير للتقويم `.ics`.
- **روابط Google المختصرة** (`maps.app.goo.gl`) لا تُقرأ من المتصفح — انسخ الرابط الكامل أو حدّد المكان على الخريطة.
- **تأكيد الإيميل موقوف مؤقتًا** لحدود خدمة إيميل Supabase الافتراضية؛ يلزم دومين وخدمة إيميل لإعادته. الدخول بـ Google/Apple غير مفعّل.
- **الرابط السحري على الآيفون** يفتح في Safari لا التطبيق المثبّت؛ الأفضل كلمة المرور داخل التطبيق.
- مواقيت الصلاة حسابية وقد تختلف دقيقة أو دقيقتين عن تقويم أم القرى الرسمي، وحاسبة المواريث إرشادية فقط، وقفل الوصية واجهة محلية لا يشفّر البيانات المتزامنة.
- قيد التطوير: قراءة الصور بالذكاء الاصطناعي، فتح الوصية للوصي عن بُعد، المصحف والتلاوات.

## الترخيص

هذا المشروع مرخّص بترخيص [MIT](LICENSE) © 2026 عبدالله عياش (3bot).

---

<div align="center">

**رفيقي** من عائلة **3bot** · صُنع ليكون رفيقك اليومي 🤎

[الموقع](https://rafeqi.vercel.app) · [الإصدارات](https://github.com/lla8ll/rafeqi/releases) · [الخصوصية](https://rafeqi.vercel.app/privacy.html)

</div>

</div>
