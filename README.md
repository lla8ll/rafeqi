<div dir="rtl" align="center">

<img src="public/icons/icon-192.png" width="96" alt="أيقونة رفيقي">

# رفيقي — نظّم حياتك

**منظّم حياة شخصي عربي (RTL) يعمل كتطبيق ويب PWA على الجوال، يجمع أفكار عدة تطبيقات في تطبيق واحد — بياناتك على جهازك، ومع حساب اختياري تتزامن بين أجهزتك.**

🌐 **جرّبه الآن:** [rafeqi.vercel.app](https://rafeqi.vercel.app) — الإصدار v1.5.0

</div>

<div dir="rtl">

## نبذة

«رفيقي» تطبيق ويب تقدّمي (PWA) قابل للتثبيت على الشاشة الرئيسية، يعمل بدون إنترنت، ومصمَّم للجوال (مُحسَّن لمقاس iPhone XS Max). لا يحتاج حسابًا: يعمل كـ«ضيف» وكل شيء محفوظ محليًا في المتصفح. ومن v1.1 تقدر **تسجّل دخولك (اختياري)** فتتزامن بياناتك — بما فيها الصور والتسجيلات الصوتية — بين جوالك وأجهزتك الثانية عبر Supabase، وكل مستخدم يشوف بياناته فقط. التطبيق مبني على **نظام وحدات (أقسام)**، فكل قسم مستقل ويمكن تفعيله أو تعطيله، وتقدر تضيف أقسامك الخاصة بسهولة.

## الأقسام والمزايا

### 🏠 الرئيسية
- ترحيب مع تاريخ اليوم بالهجري والميلادي.
- «أقسامي»: بطاقة لكل قسم مفعّل.
- «ملخّص يومك»: ملخصات سريعة من الأقسام.
- زر **+** للإضافة السريعة (ملاحظة صوتية، مهمة، موعد، رحلة، وثيقة، مكان…).

### 📍 أماكني · ❤️ أريد زيارته · 🧭 حولي
- خريطة OpenStreetMap لأماكنك المحفوظة.
- حفظ مكان من رابط تيك توك أو إنستقرام أو خرائط Google (استخراج الإحداثيات والاسم من الرابط).
- قوائم جاهزة (مطاعم، كافيهات، حدائق وترفيه، لوكيشنات تصوير) مع قوائم خاصة تضيفها بنفسك.
- حالة «زرته» أو «أريد زيارته»، تقييم بالنجوم، وصورة للمكان.
- «عندي وقت الحين؟ اقترح مكان»: اقتراح حسب الوقت والمسافة.
- «حولي»: الأماكن مرتبة حسب قربها من موقعك.

### 🎙️ أجندتي
- تسجيل ملاحظات صوتية (MediaRecorder) مع تفريغ نصي اختياري (Web Speech API).
- «اسمعني»: قراءة الملاحظة بصوت عالٍ.
- ملاحظات نصية، ومهام بأولوية وتاريخ استحقاق.

### 🍳 المطبخ
- قائمة مشتريات مرتبة تلقائيًا حسب أقسام السوبرماركت.
- المخزن مع تواريخ الانتهاء.
- وصفات بالصور، وإضافة مكوناتها إلى المشتريات.
- خطة وجبات الأسبوع.

### 📅 المواعيد
- مواعيد بتصنيفات (صحة، عمل، سيارة…)، مقسّمة إلى قادمة وسابقة.
- إضافة الموعد لتقويم الجهاز بملف `.ics` مع تذكير.

### ✈️ السفر
- رحلات بتواريخ ومسافرين.
- شنطة لكل مسافر تُجهَّز حسب نوع الطقس الذي تختاره للرحلة.
- قائمة الأوراق المطلوبة، وبرنامج يومًا بيوم.
- مصاريف بعدة عملات (SAR، USD، EUR، AED، TRY، GBP، EGP) مع مجموع لكل عملة.

### 🗂️ وثائقي
- وثائق واشتراكات لكل فرد في العائلة مع عدّاد للأيام المتبقية على الانتهاء.
- إدخال التاريخ بالهجري (أم القرى) أو الميلادي.
- أنواع الإقامة: عادية (بالأشهر الهجرية) / مميزة محددة المدة / مميزة دائمة.
- تجديد سريع، وتكلفة الاشتراكات الشهرية.
- تنبيهات داخل التطبيق وإشعارات المتصفح (Notification API)، وتصدير `.ics` مع تنبيه (VALARM).

### 📄 سيرتي
- معالج من ٥ خطوات لبناء السيرة الذاتية بالعربي والإنجليزي.
- سيرة مفصّلة لكل وظيفة: مطابقة كلمات الإعلان محليًا، وترتيب الأقسام، وإبراز المهارات المطلوبة.
- متابعة التقديمات على الوظائف بحالاتها.
- حفظ PDF عبر الطباعة (A4 مع اتجاه RTL سليم) — أمثلة: [عربي](previews/cv-sample-ar.pdf) · [English](previews/cv-sample-en.pdf).
- إعادة صياغة النبذة بالذكاء الاصطناعي (اختيارية، تحتاج مفتاح API — انظر «حدود معروفة»).

### 🌙 سكينة (جديد في v1.2)
- التاريخ الهجري (أم القرى) ومواقيت الصلاة **محليًا بدون إنترنت** (مكتبة adhan، طريقة أم القرى، موقعك أو مدينتك، والرياض افتراضيًا) مع عدّاد للصلاة القادمة.
- «الآن» + «باقي يومك»، مع احترام وقت النوم والدوام وحد يومي للتنبيهات.
- أذكار الصباح والمساء والنوم والاستيقاظ وبعد الصلاة **بنصها من «حصن المسلم»** وعددها ومصدرها، بعدّاد كبير، وأذكار خاصة تضيفها.
- صيام السنن (الإثنين والخميس، الأيام البيض، عرفة، عاشوراء، ست شوال) بمصادرها + تسجيل الصيام والقضاء + تقويم `.ics`.
- الختمة بخطة يومية، صلة الرحم، الصدقة، حاسبة الزكاة وتذكير الحول، القبلة، عبادات خاصة سرّية، حصاد الأسبوع.

### ⚖️ حقوقي (جديد في v1.2)
- ما لك وما عليك: سلف، أرباح، مستحقات، بيع بالآجل، أمانات، وأغراض مُعارة بصورة عند الإعارة والإرجاع.
- عملات متعددة، دفعات وأقساط شهرية بتذكير، فلاتر وبحث، ميزانية سداد شهرية، وكشف لكل شخص يُرسل بالواتساب.
- المناسبات والهدايا.
- **الوصية** بقفل رمز PIN محلي (ليس حماية قانونية): الإقرار، الوصي، أملاكي، الوصايا (حد الثلث)، ترتيب التنفيذ، طباعة/PDF.
- **حاسبة مواريث إرشادية** (الفروض، العصبة، الحجب، العول، الرد) — ليست فتوى ولا حكمًا شرعيًا أو قانونيًا، والمسائل الخلافية تُحال لأهل العلم.

### 🚗 مركباتي (جديد في v1.2)
- عدة مركبات: **سيارتي**، **دراجتي النارية (دباب)**، **دراجتي الكهربائية (سكوتر)** — لكل نوع بنود صيانة خاصة به (زيت وفلاتر وفرامل وكفرات وبطارية ومكيف للسيارة؛ جنزير وبواجي وصمامات للدباب؛ ضغط الكفرات والبراغي والفيرموير وصحة البطارية للسكوتر).
- تذكير بالكيلو أو المدة أيهما أقرب، عدّاد «باقي على تغيير الزيت»، سجل بالضمانات وعمر الكفرات.
- الوقود (لتر/100كم، التكلفة لكل كم، الصرف الشهري) أو الشحن للسكوتر (دورات، kWh، المدى، Wh/كم).
- الاستمارة والتأمين والفحص بتنبيه وتقويم `.ics`، الرحلات، الملاحظات، وروابط أقرب ورشة/محطة.

#### ✨ جديد في v1.4 (لم يُنشر بعد)
- **سكينة:** وضع رمضان الكامل (السحور/الإفطار، التراويح، العشر الأواخر وليلة القدر، الاعتكاف)، قيام الليل (الثلث الأخير + متابعة + تذكير)، صحتي (النوم/الخطوات/الوزن)، استيراد الأقارب من جهات الاتصال (أو ملف vCard)، وإضافة الأذكار بالإملاء الصوتي أو من ملف.
- **حقوقي:** تحديث أسعار الصرف من مصدر مفتوح بلا مفتاح مع حفظها للعمل دون اتصال.
- **مركباتي:** دليل لمبات الطبلون وفك أكواد أعطال OBD-II.

> الميزات غير المنفّذة لا تظهر في الواجهة؛ خارطة الطريق وتفاصيل كل ميزة (منفّذة / مُكيّفة / غير ممكنة ولماذا) في [PROJECT.md](PROJECT.md).

### 👤 حسابي (جديد في v1.1 — اختياري)
- إنشاء حساب بالإيميل وكلمة المرور، أو الدخول برابط سحري على الإيميل، واستعادة كلمة المرور.
- صفحة «حسابي»: الاسم الظاهر، تغيير كلمة المرور، حالة المزامنة وزر «زامن الحين».
- مزامنة تلقائية offline-first: التطبيق يشتغل بدون إنترنت، والتعديلات ترتفع لما يرجع الاتصال، وعند التعارض يُعتمد **آخر تعديل**.
- أول دخول على جهاز: «ارفع/ادمج بياناتي» أو «استخدم بيانات حسابي فقط».
- الخروج: مسح بيانات الحساب من الجهاز (وترجع بيانات الضيف السابقة) أو إبقاء نسخة على الجهاز.
- زر «دخول» في الرئيسية وبطاقة الحساب في الإعدادات — ومن غير حساب يبقى التطبيق كما هو تمامًا.

### ⚙️ الإعدادات
- تفعيل أو تعطيل الأقسام.
- مسح البيانات التجريبية أو إعادتها.
- **نسخة احتياطية مشفّرة (v1.3):** تصدير كل بياناتك وصورك وتسجيلاتك إلى ملف `.rafeqi` محميّ بكلمة مرور (تشفير AES-256-GCM على جهازك، مع اشتقاق PBKDF2-SHA256 بـ 600,000 دورة وملح عشوائي)، واستعادته بدمج أو استبدال مع تأكيد قبل أي استبدال. إن نسيت كلمة المرور فلا يمكن استرجاع النسخة.
- نسخ احتياطي واستعادة بملف JSON عادي غير مشفّر (يشمل الصور والتسجيلات الصوتية).
- تعليمات التثبيت على الآيفون.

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

## التقنية

| المجال | الأداة |
|---|---|
| الواجهة | React 19 + React Router 7 |
| البناء | Vite 8 (`@vitejs/plugin-react`) |
| التنسيق | Tailwind CSS 4 (`@tailwindcss/vite`) |
| مواقيت الصلاة | adhan (حساب محلي بطريقة أم القرى — v1.2) |
| PWA | `vite-plugin-pwa` (Workbox، تحديث تلقائي، تخزين مؤقت لبلاطات الخريطة) |
| الخرائط | Leaflet + react-leaflet (OpenStreetMap) |
| التخزين | `localStorage` + IndexedDB عبر `idb-keyval` |
| الحسابات والمزامنة (اختياري) | Supabase (Auth + Postgres بـ RLS + Storage) عبر `@supabase/supabase-js` |
| الأيقونات والخط | `lucide-react` + خط Tajawal (`@fontsource/tajawal`، مضمّن محليًا) |
| أدوات التطوير | Playwright (لقطات الشاشة) + sharp (توليد الأيقونات) |

## التشغيل محليًا

يحتاج Node.js و npm.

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

**الحسابات والمزامنة (اختياري):** أنشئ ملف `.env.local` (غير مرفوع للمستودع — انسخ [`.env.example`](.env.example)) فيه:

</div>

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable/anon key>   # المفتاح العام فقط — لا تضع service-role أبدًا
```

<div dir="rtl">

بدون هذين المتغيرين يشتغل التطبيق كضيف فقط (بدون زر دخول). مخطط قاعدة البيانات وقواعد الحماية في [`supabase/migrations/`](supabase/migrations/). وفي إعدادات Supabase ← Authentication أضف رابط موقعك في Site URL و Redirect URLs.

سكربتات إضافية:

</div>

```bash
npm run icons     # توليد أيقونات التطبيق (scripts/make-icons.mjs)
npm run shots     # لقطات شاشة بمقاس iPhone XS Max في previews/ (scripts/screenshots.mjs)
                  # يحتاج أولًا: npm run build && npx vite preview --port 4173
node scripts/auth-sync-test.mjs   # اختبار الحسابات والمزامنة والعزل (يحتاج مستخدمَي اختبار)
node scripts/faraid-test.mjs       # اختبار حاسبة المواريث (20 حالة)
node scripts/v12-modules-test.mjs  # Playwright لأقسام v1.2 (يحتاج npx vite preview --port 4173) + لقطات previews/v1.2-*
npm test                           # اختبارات الوحدة (vitest): مطابقة الأعداد العربية + تشفير/فك النسخة الاحتياطية
OUT=previews node scripts/v14-keyless-test.mjs  # Playwright لميزات v1.4 (جوال، ساعة مزيّفة لرمضان/الثلث الأخير)
OUT=previews node scripts/v13-backup-test.mjs  # Playwright للنسخة المشفّرة (تصدير/استعادة/أخطاء) + ودجة الوثائق عند 320px
```

<div dir="rtl">

## النشر

التطبيق منشور على **Vercel** كملفات ثابتة. ملف [`vercel.json`](vercel.json) يحدد:
- الإطار `vite`، وأمر البناء `npm run build`، ومجلد الناتج `dist`.
- إعادة توجيه كل المسارات إلى `index.html` (تطبيق صفحة واحدة SPA).
- منع تخزين `sw.js` مؤقتًا حتى تصل التحديثات فورًا.

لتفعيل الحسابات في النسخة المنشورة أضف `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY` في متغيرات بيئة مشروع Vercel (Production + Preview) ثم أعد البناء.

للنشر: اربط المستودع بمشروع على Vercel (يُكتشف الإعداد تلقائيًا من `vercel.json`)، أو من سطر الأوامر:

</div>

```bash
npx vercel          # نسخة معاينة
npx vercel --prod   # نسخة الإنتاج
```

<div dir="rtl">

## إضافة قسم جديد

كل قسم وحدة مستقلة داخل `src/modules/<id>/`، وكل الأقسام مسجّلة في ملف واحد: [`src/modules/registry.js`](src/modules/registry.js). باختصار:

1. انسخ القالب الفارغ [`src/modules/_example`](src/modules/_example) إلى مجلد جديد.
2. عدّل تعريف القسم في `index.jsx` عبر `defineModule` (المعرّف، الاسم، الأيقونة، المسارات، مكانه في التنقل، اختصارات زر +).
3. سجّله في `registry.js`.
4. شغّل `npm run dev` — يظهر القسم في «أقسامي» وفي الإعدادات.

📘 الدليل الكامل بالأدوات الجاهزة (التخزين، الصور، الموقع، التقويم، التاريخ الهجري) في **[README.ar.md](README.ar.md)**.

## الخصوصية

**كضيف (بدون حساب):** بياناتك **تبقى على جهازك**: لا يوجد حساب ولا خادم ولا مزامنة سحابية.
- النصوص والقوائم تُحفظ في `localStorage` تحت مفاتيح `rafeqi:<القسم>:<المفتاح>`.
- الصور والتسجيلات الصوتية تُحفظ في IndexedDB (قاعدة `rafeqi-files`).
- النسخ الاحتياطي ملف تنزّله وتحتفظ به بنفسك: `.rafeqi` مشفّر بكلمة مرور (مُوصى به؛ تُقبل أيضًا ملفات `.yawmi` القديمة) أو JSON عادي غير مشفّر، ومسح كل البيانات متاح من الإعدادات.
- الطلبات الخارجية في وضع الضيف تشمل بلاطات خريطة OpenStreetMap، ومصدر أسعار الصرف عند تحديثها يدويًا أو تفعيل التحديث التلقائي، وخدمة الذكاء الاصطناعي إذا فعّلتها بمفتاحك.

**مع حساب (اختياري):** تبقى نسخة على جهازك، وتُرفع نسخة إلى Supabase:
- كل مفتاح `rafeqi:<القسم>:<المفتاح>` يُحفظ صفًا في جدول `records` (JSON)، والصور والصوت في مجلد خاص بالمستخدم في Storage.
- قواعد RLS تضمن أن كل مستخدم يقرأ ويكتب بياناته وملفاته فقط (مختبرة بحسابين).
- إدارة قاعدة البيانات والنسخ الاحتياطي وسياسة الخصوصية للمستخدمين مسؤولية صاحب المشروع.

## حدود معروفة

- **إعادة صياغة السيرة بالذكاء الاصطناعي** تحتاج مفتاح API في [`src/modules/cv/ai.js`](src/modules/cv/ai.js) (أي خدمة متوافقة مع OpenAI). أي مفتاح يوضع هناك يظهر في كود الموقع، لذا يُفضّل وضعه خلف دالة خادم.
- **الإشعارات تعمل فقط والتطبيق مفتوح** (لا يوجد خادم Push). البديل المضمون: تصدير التذكير للتقويم بملف `.ics`.
- **روابط Google المختصرة** (`maps.app.goo.gl`) لا يمكن قراءتها من المتصفح — افتح الرابط وانسخ الرابط الكامل، أو حدّد المكان على الخريطة.
- **تأكيد الإيميل موقوف مؤقتًا**: خدمة الإيميل الافتراضية في Supabase محدودة؛ لإعادته يلزم دومين وخدمة إيميل (مثل Resend). الدخول بـ Google/Apple غير مفعّل بعد.
- **المزامنة على مستوى القائمة**: تعديل نفس القسم من جهازين في نفس الوقت يعتمد آخر تعديل، وحذف الصور لا يُزامن للسحابة، وحذف الحساب من داخل التطبيق غير متوفر.
- **الرابط السحري على الآيفون** يفتح في Safari وليس في التطبيق المثبّت — الأفضل الدخول بكلمة المرور داخل التطبيق.
- **ميزات قيد التطوير:** قراءة الصور بالذكاء الاصطناعي (العداد، الإيصال، الاستمارة)، وفتح الوصية للوصي عن بُعد، والمصحف والتلاوات.
- مواقيت الصلاة حسابية وقد تختلف دقيقة أو دقيقتين عن تقويم أم القرى الرسمي. حاسبة المواريث إرشادية فقط، وقفل الوصية لا يشفّر البيانات المتزامنة.
- **لم يُجرَّب بعد على آيفون حقيقي**؛ الاختبار تم بمحاكاة مقاس iPhone XS Max.

</div>

## أندرويد (TWA / Google Play)

رفيقي يُنشر على أندرويد كـ Trusted Web Activity يغلّف https://rafeqi.vercel.app كما هو،
فتصل تحديثات الموقع التطبيق فورًا دون إعادة بناء. إعداد Bubblewrap في `twa-manifest.json`
(الحزمة `com.threebot.rafeqi` — دائمة بعد أول نشر ولا يمكن تغييرها)، وسياسة الخصوصية
على https://rafeqi.vercel.app/privacy.html، وملف إثبات الملكية
`public/.well-known/assetlinks.json`.

خطوات النشر المتبقية:
1. حساب Google Play Console (25 دولارًا مرة واحدة) والتحقق من الهوية.
   الحساب الشخصي الجديد يحتاج اختبارًا مغلقًا بـ12 مختبرًا لمدة 14 يومًا متصلة قبل النشر العام.
2. مفتاح توقيع التطبيق: يُولَّد مرة واحدة ويُحفظ بأمان مع نسخة احتياطية؛
   ضياعه يعقّد تحديث التطبيق لاحقًا (مع Play App Signing يبقى مفتاح الرفع قابلًا للاستبدال بطلب دعم).
3. بعد أول رفع، استبدل بصمة `REPLACE_WITH_SHA256_FINGERPRINT...` في assetlinks.json
   ببصمة شهادة توقيع التطبيق من Play Console، وأعد النشر، وإلا ظهر شريط عنوان المتصفح داخل التطبيق.
4. استبدل بريد التواصل المؤقت في `public/privacy.html` ببريد حقيقي.
5. بناء الحزمة (.aab) بسير عمل GitHub Actions `android-twa.yml` (تشغيل يدوي) ورفعها للاختبار المغلق.
