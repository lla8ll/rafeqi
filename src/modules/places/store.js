import { useCollection, useStore } from '../../core/storage.js'
import { distanceKm } from '../../core/geo.js'
import { timeOfDay } from '../../core/format.js'

export const NS = 'places'

export const CATEGORIES = [
  { id: 'cafe', label: 'مقهى', emoji: '☕', times: ['morning', 'afternoon', 'evening'] },
  { id: 'restaurant', label: 'مطعم', emoji: '🍽️', times: ['noon', 'evening'] },
  { id: 'park', label: 'منتزه / طبيعة', emoji: '🌳', times: ['afternoon', 'evening'] },
  { id: 'mall', label: 'تسوّق', emoji: '🛍️', times: ['afternoon', 'evening', 'late'] },
  { id: 'culture', label: 'ثقافة / تراث', emoji: '🏛️', times: ['morning', 'noon', 'afternoon'] },
  { id: 'fun', label: 'ترفيه', emoji: '🎡', times: ['afternoon', 'evening', 'late'] },
  { id: 'trip', label: 'طلعة برّية', emoji: '🏜️', times: ['morning', 'afternoon'] },
  { id: 'other', label: 'أخرى', emoji: '📍', times: [] },
]
export const catOf = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES.at(-1)

export const BUILTIN_LISTS = [
  { id: 'restaurants', name: 'مطاعم', emoji: '🍽️', builtin: true },
  { id: 'cafes', name: 'كافيهات', emoji: '☕', builtin: true },
  { id: 'parks', name: 'حدائق وترفيه', emoji: '🌳', builtin: true },
  { id: 'filming', name: 'لوكيشنات تصوير', emoji: '🎬', builtin: true },
]
const CAT_TO_LIST = { restaurant: 'restaurants', cafe: 'cafes', park: 'parks', fun: 'parks' }
/** قوائم المكان: المختارة يدويًا، أو المستنتجة من التصنيف */
export const placeLists = (p) => (p.listIds?.length ? p.listIds : CAT_TO_LIST[p.category] ? [CAT_TO_LIST[p.category]] : [])

export function useLists() {
  const [custom, setCustom] = useStore(NS, 'lists', [])
  const addList = (name, emoji = '📌') => { const l = { id: `l-${Date.now().toString(36)}`, name, emoji }; setCustom((x) => [...x, l]); return l }
  const removeList = (id) => setCustom((x) => x.filter((l) => l.id !== id))
  return { lists: [...BUILTIN_LISTS, ...custom], custom, addList, removeList }
}

/** مصدر الرابط (تيك توك، إنستقرام، خرائط…) */
export function linkSource(url = '') {
  const u = url.toLowerCase()
  if (!u) return null
  if (u.includes('tiktok.com')) return { id: 'tiktok', label: 'تيك توك', emoji: '🎵' }
  if (u.includes('instagram.com')) return { id: 'instagram', label: 'إنستقرام', emoji: '📸' }
  if (u.includes('snapchat.com')) return { id: 'snap', label: 'سناب', emoji: '👻' }
  if (u.includes('youtube.com') || u.includes('youtu.be')) return { id: 'youtube', label: 'يوتيوب', emoji: '▶️' }
  if (u.includes('x.com') || u.includes('twitter.com')) return { id: 'x', label: 'X', emoji: '𝕏' }
  if (u.includes('goo.gl') || u.includes('google.') && u.includes('map')) return { id: 'gmaps', label: 'خرائط Google', emoji: '🗺️' }
  if (u.includes('maps.apple.com')) return { id: 'amaps', label: 'خرائط Apple', emoji: '🗺️' }
  return { id: 'web', label: 'رابط', emoji: '🔗' }
}
export const isShortMapsLink = (url = '') => /maps\.app\.goo\.gl|goo\.gl\/maps/i.test(url)

export function usePlaces() {
  return useCollection(NS, 'items', [])
}

/** يستخرج إحداثيات من رابط خرائط Google/Apple/OSM إن وُجدت */
export function parseMapLink(text = '') {
  const pats = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /[?&](?:q|ll|daddr|query)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /mlat=(-?\d+\.\d+).*mlon=(-?\d+\.\d+)/, /(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/]
  for (const p of pats) {
    const m = text.match(p)
    if (m) {
      const lat = Number(m[1]), lng = Number(m[2])
      return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
    }
  }
  return null
}

/**
 * «اختر لي مكان الآن»: يعطي كل مكان نقاطًا حسب
 * ملاءمة الوقت الحالي + القرب من موقعك + (أريد زيارته) + التقييم + لمسة عشوائية
 */
export function pickPlace(places, here, { maxKm = Infinity, exclude = [], status = 'any', now = new Date() } = {}) {
  const tod = timeOfDay(now)
  const scored = places
    .filter((p) => !exclude.includes(p.id))
    .filter((p) => status === 'any' || p.status === status)
    .map((p) => {
      const km = distanceKm(here, p)
      const times = p.times?.length ? p.times : catOf(p.category).times
      const timeFit = times.includes(tod)
      const reasons = []
      let score = 0
      if (timeFit) { score += 3; reasons.push('مناسب لهذا الوقت') }
      else if (!times.length) score += 1
      if (km != null) {
        score += Math.max(0, 3 - km / 6)
        if (km < 5) reasons.push('قريب منك')
      }
      if (p.status === 'wish') { score += 1.2; reasons.push('في قائمة «أريد زيارته»') }
      if (p.rating >= 4) { score += p.rating * 0.3; reasons.push(`تقييمك ${p.rating}/5`) }
      score += Math.random() * 1.5
      return { place: p, km, score, reasons, timeFit }
    })
    .filter((x) => x.km == null || x.km <= maxKm)
    .sort((a, b) => b.score - a.score)
  return scored[0] || null
}

export function seedPlaces(api) {
  const d = (o) => ({ id: api.uid(), createdAt: new Date().toISOString(), demo: true, photoId: null, link: '', ...o })
  api.set('items', [
    d({ name: 'حي الطريف — الدرعية', category: 'culture', status: 'visited', lat: 24.7336, lng: 46.5725, rating: 5, note: 'أجمل وقت قبل الغروب. (بيانات تجريبية)', times: ['afternoon', 'evening'], listIds: ['filming'], link: 'https://www.google.com/maps/place/@24.7336,46.5725,16z' }),
    d({ name: 'بوليفارد رياض سيتي', category: 'fun', status: 'visited', lat: 24.7686, lng: 46.6046, rating: 4, note: 'زحمة في الويكند. (بيانات تجريبية)', times: [] }),
    d({ name: 'مقهى الحيّ', category: 'cafe', status: 'visited', lat: 24.6953, lng: 46.6852, rating: 4, note: 'قهوة مختصة ممتازة. (بيانات تجريبية)', times: [] }),
    d({ name: 'وادي حنيفة', category: 'park', status: 'wish', lat: 24.6418, lng: 46.6982, rating: 0, note: 'شافه صاحبي على تيك توك. (بيانات تجريبية)', times: [], listIds: ['parks', 'filming'], link: 'https://www.tiktok.com/tag/%D9%88%D8%A7%D8%AF%D9%8A_%D8%AD%D9%86%D9%8A%D9%81%D8%A9' }),
    d({ name: 'حافة العالم', category: 'trip', status: 'wish', lat: 24.9513, lng: 45.9959, rating: 0, note: 'تحتاج سيارة دفع رباعي. (بيانات تجريبية)', times: ['morning'], listIds: ['filming'], link: 'https://www.instagram.com/explore/tags/edgeoftheworld/' }),
    d({ name: 'مطعم شعبي في البطحاء', category: 'restaurant', status: 'wish', lat: 24.6334, lng: 46.7176, rating: 0, note: '(بيانات تجريبية)', times: [] }),
    d({ name: 'برج المملكة — جسر السماء', category: 'fun', status: 'visited', lat: 24.7113, lng: 46.6744, rating: 3, note: '(بيانات تجريبية)', times: ['evening'] }),
  ])
}
