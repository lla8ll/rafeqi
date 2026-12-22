import { lazy } from 'react'
import { Navigate } from 'react-router-dom'
import { HeartPulse, Pill, Activity, MoonStar } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const HealthPage = lazy(() => import('./ui.jsx'))
const HealthWidget = lazy(() => import('./ui.jsx').then((m) => ({ default: m.HealthWidget })))

// رابط «أدويتي» القديم يحوّل لتبويبها داخل «صحتي» (بياناتها rafeqi:meds:* كما هي)
function MedsRedirect() {
  return <Navigate to="/health?tab=meds" replace />
}

// «صحتي» — قسم رئيسي يجمع: أدويتي (تبويب، بياناتها rafeqi:meds:* كما هي)،
// قياساتي (وزن/ضغط/سكر/نبض برسم اتجاه وحدود تنبيه وصفية يحددها المستخدم)،
// ملفي الصحي (فصيلة دم وحساسيات وجهة طوارئ — على الجهاز فقط ولا يظهر في
// أي ويدجت أو ملخص عام)، ومواعيدي الطبية (مراجعات/تحاليل/تطعيمات بتنبيه
// اقتراب وربط اختياري بأجندتي). منظم شخصي لا بديل عن الطبيب ولا تشخيص،
// والبيانات الصحية محلية rafeqi:health:* وrafeqi:meds:* ويبدأ فارغًا.
export default defineModule({
  id: 'health',
  title: 'صحتي',
  icon: HeartPulse,
  color: '#0e7490',
  description: 'منظم شخصي لصحتك (لا بديل عن الطبيب ولا تشخيص): تبويب «أدويتي» بمواعيد الدواء والتأشير والمخزون وملخص الطبيب، و«قياساتي» وزن/ضغط/سكر/نبض برسم اتجاه وحدود تنبيه وصفية تحددها أنت («خارج النطاق الذي حددته» فقط)، و«ملفي الصحي» فصيلة الدم والحساسيات والأمراض المزمنة وجهة اتصال الطوارئ على جهازك فقط ولا يظهر في أي ملخص، و«مواعيدي الطبية» مراجعات وتحاليل وتطعيمات بتنبيه عند الاقتراب وربط اختياري بأجندتي، و«نومي ومزاجي» تسجيل يومي بثوانٍ لساعات النوم أو وقتي النوم والاستيقاظ وجودته والمزاج والطاقة ووسوم سريعة، برسوم ومتوسطات أسبوعية وشهرية وأعلى/أدنى يوم مزاجًا ومصاحبة وصفية مع «عاداتي» لا تدّعي سببية — دون أحكام طبية ولا تشخيص ولا توصية. البيانات الصحية محلية على جهازك ويبدأ فارغًا.',
  storage: 'health',
  navPlacement: 'home',
  routes: [
    { path: 'health', component: HealthPage },
    { path: 'meds', component: MedsRedirect },
  ],
  homeWidget: HealthWidget,
  widgetOrder: 22,
  quickAdd: [
    { label: 'دواء', icon: Pill, to: '/health?tab=meds&new=1' },
    { label: 'قياس', icon: Activity, to: '/health?tab=measurements&new=1' },
    { label: 'نوم ومزاج', icon: MoonStar, to: '/health?tab=sleep' },
  ],
  defaultEnabled: true,
  order: 82,
})
