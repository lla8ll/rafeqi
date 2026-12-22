// منطق «وصفاتي» داخل المطبخ — دوال نقية قابلة للاختبار.
// توافق البيانات: الوصفات القديمة محفوظة في rafeqi:kitchen:recipes بحقول
// { title, time, servings, ingredients: نص أسطر, steps: نص أسطر, photoId }.
// الحقول الجديدة تُضاف بجانبها (prepTime, cookTime, ingredientsList, stepsList,
// tags, favorite) وتُكتب الحقول القديمة معها عند الحفظ، فلا تفقد أي وصفة قائمة
// ولا ينكسر عميل/نسخة احتياطية تقرأ الصيغة القديمة.

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
export const toLatinDigits = (s) => String(s ?? '')
  .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
  .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/٫/g, '.')
export const toArabicDigits = (s) => String(s ?? '').replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)])

/** تطبيع اسم للمقارنة (بحث/منع تكرار): همزات وتاء مربوطة وتشكيل ومسافات */
export function normalizeName(s) {
  return toLatinDigits(s)
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[إأآا]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const WORD_QTY = [
  ['ثلاثة أرباع', 3 / 4], ['ثلاثة ارباع', 3 / 4], ['ثلاث أرباع', 3 / 4],
  ['نصف', 1 / 2], ['ربع', 1 / 4], ['ثلثان', 2 / 3], ['ثلثين', 2 / 3],
  ['ثلث', 1 / 3], ['ثمن', 1 / 8],
]
const UNICODE_FRAC = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8 }

/**
 * قراءة كمية: رقم، كسر (1/2 أو ١/٢)، عدد مختلط (1 1/2)، عشري (0.5 / ١٫٥)،
 * كسر يونيكود (½)، أو كلمة عربية (نصف/ربع/ثلاثة أرباع…). يعيد null إن تعذّر.
 */
export function parseQuantity(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : null
  let s = toLatinDigits(v).trim()
  if (!s) return null
  for (const [ch, val] of Object.entries(UNICODE_FRAC)) {
    if (s === ch) return val
    const m = s.match(new RegExp(`^(\\d+)\\s*${ch}$`))
    if (m) return Number(m[1]) + val
  }
  const norm = normalizeName(s)
  for (const [w, val] of WORD_QTY) if (norm === normalizeName(w)) return val
  // «١ ونصف» / «2 وربع»
  const mixedWord = norm.match(/^(\d+(?:\.\d+)?)\s*و\s*(.+)$/)
  if (mixedWord) {
    const rest = WORD_QTY.find(([w]) => normalizeName(w) === mixedWord[2].trim())
    if (rest) return Number(mixedWord[1]) + rest[1]
  }
  s = s.replace(',', '.')
  let m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/)
  if (m) return Number(m[3]) ? Number(m[1]) + Number(m[2]) / Number(m[3]) : null
  m = s.match(/^(\d+)\s*\/\s*(\d+)$/)
  if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : null
  m = s.match(/^\d+(?:\.\d+)?$/)
  if (m) { const n = Number(s); return n > 0 ? n : null }
  return null
}

const FRAC_WORDS = [
  [1 / 8, 'ثمن'], [1 / 4, 'ربع'], [1 / 3, 'ثلث'], [1 / 2, 'نصف'],
  [2 / 3, 'ثلثان'], [3 / 4, 'ثلاثة أرباع'],
]

/** صياغة كمية بالعربية: نصف، ربع، ثلاثة أرباع، ١ ونصف… وإلا رقم عربي مقرب */
export function formatQuantity(n) {
  if (n == null || !Number.isFinite(n) || n <= 0) return ''
  const whole = Math.floor(n + 1e-9)
  const frac = n - whole
  if (frac < 0.02) return toArabicDigits(whole)
  if (frac > 0.98) return toArabicDigits(whole + 1)
  const hit = FRAC_WORDS.find(([v]) => Math.abs(frac - v) < 0.03)
  if (hit) return whole ? `${toArabicDigits(whole)} و${hit[1]}` : hit[1]
  const rounded = Math.round(n * 100) / 100
  return toArabicDigits(String(rounded).replace('.', '٫'))
}

/** مضاعفة كمية بتغيير الحصص */
export function scaleQuantity(qty, baseServings, targetServings) {
  const q = parseQuantity(qty)
  const base = parseQuantity(baseServings)
  const target = parseQuantity(targetServings)
  if (q == null) return null
  if (!base || !target || base === target) return q
  return (q * target) / base
}

export const UNITS = ['كوب', 'ملعقة كبيرة', 'ملعقة صغيرة', 'غرام', 'كيلو', 'مل', 'لتر', 'حبة', 'علبة', 'رشة', 'فص', 'شريحة', 'حزمة']
const UNIT_ALIASES = { 'أكواب': 'كوب', 'اكواب': 'كوب', 'ملاعق كبيرة': 'ملعقة كبيرة', 'ملاعق صغيرة': 'ملعقة صغيرة', 'جم': 'غرام', 'غ': 'غرام', 'كجم': 'كيلو', 'حبات': 'حبة', 'علب': 'علبة', 'فصوص': 'فص', 'شرائح': 'شريحة' }

/** تحليل سطر مكوّن قديم: «٢ كوب دقيق» / «نصف كوب سكر» / «دجاج» */
export function parseIngredientLine(line) {
  const raw = String(line ?? '').trim()
  if (!raw) return null
  const tokens = raw.split(/\s+/)
  // كمية من كلمة/كلمتين في البداية
  for (const take of [3, 2, 1]) {
    if (tokens.length <= take) continue
    const q = parseQuantity(tokens.slice(0, take).join(' '))
    if (q == null) continue
    let rest = tokens.slice(take).join(' ')
    let unit = ''
    for (const u of [...UNITS, ...Object.keys(UNIT_ALIASES)].sort((a, b) => b.length - a.length)) {
      if (rest === u || rest.startsWith(u + ' ')) { unit = UNIT_ALIASES[u] || u; rest = rest.slice(u.length).trim(); break }
    }
    if (rest) return { qty: q, unit, name: rest }
  }
  return { qty: null, unit: '', name: raw }
}

const lines = (s) => String(s ?? '').split('\n').map((x) => x.trim()).filter(Boolean)

/** مقادير الوصفة منظمة، من الحقل الجديد أو بتحليل النص القديم */
export function recipeIngredients(r) {
  if (Array.isArray(r?.ingredientsList) && r.ingredientsList.length) {
    return r.ingredientsList
      .map((i) => ({ qty: parseQuantity(i?.qty), unit: String(i?.unit || '').trim(), name: String(i?.name || '').trim() }))
      .filter((i) => i.name)
  }
  return lines(r?.ingredients).map(parseIngredientLine).filter(Boolean)
}

export function recipeSteps(r) {
  if (Array.isArray(r?.stepsList) && r.stepsList.length) return r.stepsList.map((s) => String(s).trim()).filter(Boolean)
  return lines(r?.steps)
}

export function recipeTags(r) {
  if (Array.isArray(r?.tags)) return r.tags.map((t) => String(t).trim()).filter(Boolean)
  return lines(String(r?.tags || '').replace(/[،,]/g, '\n'))
}

export const recipeServings = (r) => parseQuantity(r?.servings) || 1
export const recipePrep = (r) => parseQuantity(r?.prepTime)
export const recipeCook = (r) => parseQuantity(r?.cookTime)
/** الوقت الكلي: تحضير+طبخ، أو حقل time القديم */
export function recipeTotalTime(r) {
  const p = recipePrep(r); const c = recipeCook(r)
  if (p || c) return (p || 0) + (c || 0)
  return parseQuantity(r?.time)
}

/** سطر مكوّن معروض بعد المضاعفة: «نصف كوب سكر» */
export function formatIngredient(ing, baseServings = 1, targetServings = null) {
  const q = targetServings == null ? parseQuantity(ing?.qty) : scaleQuantity(ing?.qty, baseServings, targetServings)
  return [q != null ? formatQuantity(q) : '', ing?.unit || '', ing?.name || ''].filter(Boolean).join(' ')
}

/**
 * بناء حقول الحفظ: الجديدة المنظمة + القديمة النصية معًا (توافق كامل).
 * input: { title, prepTime, cookTime, servings, photoId, emoji, tags, favorite, ingredientsList, stepsList }
 */
export function buildRecipeFields(input) {
  const ingredientsList = (input.ingredientsList || [])
    .map((i) => ({ qty: parseQuantity(i?.qty), unit: String(i?.unit || '').trim(), name: String(i?.name || '').trim() }))
    .filter((i) => i.name)
  const stepsList = (input.stepsList || []).map((s) => String(s).trim()).filter(Boolean)
  const prep = parseQuantity(input.prepTime)
  const cook = parseQuantity(input.cookTime)
  return {
    title: String(input.title || '').trim(),
    prepTime: prep ? String(prep) : '',
    cookTime: cook ? String(cook) : '',
    time: prep || cook ? String((prep || 0) + (cook || 0)) : String(input.time || ''),
    servings: String(parseQuantity(input.servings) || ''),
    photoId: input.photoId || null,
    emoji: input.emoji || '',
    tags: recipeTags(input),
    favorite: !!input.favorite,
    ingredientsList,
    stepsList,
    ingredients: ingredientsList.map((i) => formatIngredient(i)).join('\n'),
    steps: stepsList.join('\n'),
  }
}

/** بحث بالمكوّن أو الوسم أو العنوان + تصفية وسم/مفضلة */
export function searchRecipes(recipes, { query = '', tag = '', favoritesOnly = false } = {}) {
  const q = normalizeName(query)
  return (recipes || []).filter((r) => {
    if (favoritesOnly && !r.favorite) return false
    if (tag && !recipeTags(r).some((t) => normalizeName(t) === normalizeName(tag))) return false
    if (!q) return true
    const hay = normalizeName([r.title, ...recipeTags(r), ...recipeIngredients(r).map((i) => i.name)].join(' '))
    return q.split(' ').every((w) => hay.includes(w))
  })
}

export function allTags(recipes) {
  const seen = new Map()
  for (const r of recipes || []) for (const t of recipeTags(r)) if (!seen.has(normalizeName(t))) seen.set(normalizeName(t), t)
  return [...seen.values()]
}

/**
 * ما يُضاف لقائمة التسوق من مقادير (مضاعفة) دون تكرار:
 * يُتخطى مكوّن موجود أصلًا في القائمة ولم يُشترَ بعد، ويُدمج التكرار داخل الوصفة.
 * يعيد { additions: [{name, qty}], skipped: [name] } — qty نص الكمية والوحدة.
 */
export function shoppingAdditions(ingredients, existingShopping, baseServings = 1, targetServings = null) {
  const existing = new Set((existingShopping || []).filter((i) => !i.done).map((i) => normalizeName(i.name)))
  const additions = []
  const skipped = []
  const seen = new Set()
  for (const ing of ingredients || []) {
    const name = String(ing?.name || '').trim()
    if (!name) continue
    const key = normalizeName(name)
    if (seen.has(key)) continue
    seen.add(key)
    if (existing.has(key)) { skipped.push(name); continue }
    const q = targetServings == null ? parseQuantity(ing.qty) : scaleQuantity(ing.qty, baseServings, targetServings)
    additions.push({ name, qty: [q != null ? formatQuantity(q) : '', ing.unit || ''].filter(Boolean).join(' ') })
  }
  return { additions, skipped }
}

/** استخراج مؤقّتات من نص خطوة: «١٠ دقائق»، «نصف ساعة»، «30 ثانية»، «ساعة وربع» */
export function extractTimers(step) {
  const s = toLatinDigits(step)
  const out = []
  const push = (seconds, label) => {
    if (seconds > 0 && !out.some((t) => t.seconds === seconds)) out.push({ seconds: Math.round(seconds), label })
  }
  // «ساعة وربع» / «ساعة ونصف»
  if (/ساعه?\s+و\s*(ربع|نصف)/.test(normalizeName(s)) || /ساعة\s+و\s*(ربع|نصف)/.test(s)) {
    const quarter = /ربع/.test(s)
    push(3600 + (quarter ? 900 : 1800), quarter ? 'ساعة وربع' : 'ساعة ونصف')
  }
  const re = /(\d+(?:\.\d+)?(?:\s*\/\s*\d+)?|نصف|ربع|ثلاثة أرباع|ثلث)\s*(دقائق|دقيقة|دقيقه|دقايق|دق|ساعات|ساعة|ساعه|ثوانٍ|ثواني|ثانية|ثانيه)/g
  let m
  while ((m = re.exec(s))) {
    const n = parseQuantity(m[1])
    if (n == null) continue
    const unit = m[2]
    const mult = unit.startsWith('ساع') ? 3600 : unit.startsWith('ثوان') || unit.startsWith('ثاني') ? 1 : 60
    push(n * mult, `${formatQuantity(n)} ${unit}`)
  }
  // «ساعة» وحدها دون عدد
  if (!out.length && /(^|\s)ساعة(\s|$|[.،])/.test(s)) push(3600, 'ساعة')
  return out
}

export const formatTimer = (sec) => {
  const s = Math.max(0, Math.ceil(sec))
  const h = Math.floor(s / 3600); const mi = Math.floor((s % 3600) / 60); const ss = s % 60
  const mm = h ? String(mi).padStart(2, '0') : String(mi)
  return `${h ? h + ':' : ''}${mm}:${String(ss).padStart(2, '0')}`
}

/** نص مشاركة منسّق للوصفة (بالمقادير المضاعفة إن حُددت حصص) */
export function formatRecipeText(r, targetServings = null) {
  const base = recipeServings(r)
  const servings = targetServings || base
  const head = [`🍲 ${r.title}`]
  const meta = []
  if (recipePrep(r)) meta.push(`التحضير: ${toArabicDigits(recipePrep(r))} دقيقة`)
  if (recipeCook(r)) meta.push(`الطبخ: ${toArabicDigits(recipeCook(r))} دقيقة`)
  if (!recipePrep(r) && !recipeCook(r) && recipeTotalTime(r)) meta.push(`الوقت: ${toArabicDigits(recipeTotalTime(r))} دقيقة`)
  meta.push(`الحصص: ${toArabicDigits(servings)}`)
  if (recipeTags(r).length) meta.push(recipeTags(r).map((t) => `#${t.replace(/\s+/g, '_')}`).join(' '))
  head.push(meta.join(' · '))
  const ings = recipeIngredients(r)
  if (ings.length) head.push('', 'المقادير:', ...ings.map((i) => `- ${formatIngredient(i, base, servings)}`))
  const steps = recipeSteps(r)
  if (steps.length) head.push('', 'الخطوات:', ...steps.map((s, i) => `${toArabicDigits(i + 1)}. ${s}`))
  return head.join('\n')
}
