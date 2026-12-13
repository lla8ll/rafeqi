// قوالب الشنطة والأوراق — منفصلة عن الصفحة حتى لا تُحمَّل مع الرئيسية.
import { uid } from '../../core/storage.js'

export const CLIMATES = [
  { id: 'hot', label: 'حار', emoji: '☀️' }, { id: 'mild', label: 'معتدل', emoji: '⛅' },
  { id: 'cold', label: 'بارد', emoji: '❄️' }, { id: 'beach', label: 'بحر', emoji: '🏖️' },
]
const BASE = ['جواز السفر والهوية', 'شاحن الجوال', 'سماعات', 'أدوية شخصية', 'فرشاة ومعجون أسنان', 'ملابس داخلية', 'ملابس نوم', 'محفظة وبطاقات']
const BY_CLIMATE = {
  hot: ['نظارة شمسية', 'واقي شمس', 'قبعة', 'ملابس قطنية خفيفة', 'قارورة ماء'],
  mild: ['جاكيت خفيف', 'حذاء مشي مريح', 'مظلة صغيرة'],
  cold: ['جاكيت شتوي', 'قفازات', 'شال وطاقية', 'ملابس حرارية', 'مرطب للبشرة'],
  beach: ['ملابس سباحة', 'واقي شمس', 'نعال', 'منشفة بحر', 'نظارة شمسية'],
}
const DOCS = ['جواز السفر (صلاحية ٦ أشهر)', 'التأشيرة', 'تذاكر الطيران', 'حجز الفندق', 'التأمين الصحي للسفر', 'رخصة القيادة الدولية']
export const packingTemplate = (climate, traveler) => [...BASE, ...(BY_CLIMATE[climate] || [])].map((name) => ({ id: uid(), traveler, name, done: false }))
export const docsTemplate = () => DOCS.map((name) => ({ id: uid(), name, done: false }))
