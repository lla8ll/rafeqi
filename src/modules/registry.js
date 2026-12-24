// ============================================================
//  سجل الأقسام (Registry) — المكان الوحيد لتسجيل أي قسم/إضافة
//  لإضافة قسم: أنشئ مجلدًا في src/modules/<id>/ ثم استورده هنا وأضفه للمصفوفة.
//  لإزالته مؤقتًا: علّق السطر، أو عطّله من داخل التطبيق (الإعدادات ← الأقسام).
// ============================================================
import home from './home/index.jsx'
import places from './places/index.jsx'
import agenda from './agenda/index.jsx'
import kitchen from './kitchen/index.jsx'
import appointments from './appointments/index.jsx'
import travel from './travel/index.jsx'
import documents from './documents/index.jsx'
import cv from './cv/index.jsx'
import sakina from './sakina/index.jsx'
import huqooq from './huqooq/index.jsx'
import vehicles from './vehicles/index.jsx'
import finance from './finance/index.jsx'
import habits from './habits/index.jsx'
import occasions from './occasions/index.jsx'
import links from './links/index.jsx'
import readings from './readings/index.jsx'
import tools from './tools/index.jsx'
import invoices from './invoices/index.jsx'
import flashcards from './flashcards/index.jsx'
import prayer from './prayer/index.jsx'
import subscriptions from './subscriptions/index.jsx'
import tasks from './tasks/index.jsx'
import adhkar from './adhkar/index.jsx'
import health from './health/index.jsx'
import focus from './focus/index.jsx'
import debts from './debts/index.jsx'
import zakat from './zakat/index.jsx'
import homecare from './homecare/index.jsx'
import wishlist from './wishlist/index.jsx'
import goals from './goals/index.jsx'
import family from './family/index.jsx'
import packing from './packing/index.jsx'
import watch from './watch/index.jsx'
import settings from './settings/index.jsx'
import account from './account/index.jsx'
import example from './_example/index.jsx'

export default [
  home,
  places,
  agenda,
  kitchen,
  appointments,
  travel,
  documents,
  cv,
  sakina, // سكينة: مواقيت وأذكار وصيام (v1.2)
  huqooq, // حقوقي: الديون والوصية (v1.2)
  vehicles, // مركباتي: سيارة/دباب/سكوتر (v1.2)
  finance, // حساباتي: مصروفات ودخل وميزانية
  habits, // عاداتي: متتبع عادات وسلاسل
  occasions, // مناسباتي: عدّ تنازلي ومناسبات سنوية
  links, // روابطي: روابط ومقالات محفوظة
  readings, // قراءاتي: كتب واقتباسات وهدف سنوي
  tools, // أدواتي: صندوق أدوات محلي 100٪
  invoices, // فواتيري: فواتير وعروض أسعار
  flashcards, // كلماتي: بطاقات تعليمية بتكرار متباعد SM-2
  prayer, // مواقيتي: مواقيت وقبلة وتقويم هجري (فوق حساب سكينة)
  subscriptions, // اشتراكاتي: خدمات مدفوعة وكلفة وتجديد (غير اشتراكات وثائقي العائلية)
  tasks, // مهامي: مشاريع وكانبان وخطوات فرعية (غير مهام أجندتي السريعة)
  adhkar, // أذكاري: أذكار ومسبحة فوق نصوص سكينة (حصن المسلم)
  health, // صحتي: أدويتي تبويبًا + قياساتي وملفي الصحي ومواعيدي الطبية (منظم شخصي)
  focus, // تركيزي: بومودورو وتنفس موقوت وإحصاء جلسات
  debts, // ديوني وأقساطي: سلف وأقساط ودفعات جزئية (سجل شخصي)
  zakat, // صدقاتي وزكاتي: حاسبة إرشادية وسجل صدقات (ليست فتوى)
  homecare, // بيتي وصيانتي: أجهزة وضمانات وصيانة دورية وأرقام خدمة
  wishlist, // أمنياتي: مشتريات مؤجلة بقاعدة انتظار وتحويل لحساباتي
  goals, // أهدافي: خطوات ومهام مرتبطة ومراجعة شهرية
  family, // عائلتي: ملفات أفراد وهدايا بخصوصية مشددة
  packing, // تجهيزاتي: قوالب قوائم تجهيز ونسبة جاهزية
  watch, // مشاهداتي: أفلام ومسلسلات وتتبع حلقات (يدوي بالكامل)
  settings,
  account, // الحساب والمزامنة السحابية (اختياري)
  example, // إضافة مثال (مخفية افتراضيًا)
]
