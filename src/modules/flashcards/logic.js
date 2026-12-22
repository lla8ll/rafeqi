// منطق «كلماتي» النقي — بلا React ولا تخزين، قابل للاختبار بالوحدة.
// مجموعة: { id, name, description, createdAt, updatedAt }
// بطاقة:  { id, deckId, front, back, example, tags:[], ease, interval, reps,
//           lapses, dueDate:'YYYY-MM-DD', lastReviewedAt?, createdAt, updatedAt }
// سجل:    { id, cardId, deckId, grade, date:'YYYY-MM-DD', interval, ease }
//
// ── خوارزمية SM-2 (مكيّفة بأسلوب Anki، موثقة هنا) ──────────────────────────
// كل بطاقة تحمل: ease (عامل السهولة، يبدأ 2.5 ولا ينزل عن 1.3)،
// interval (الفترة الحالية بالأيام)، reps (مراجعات ناجحة متتالية)،
// lapses (مرات النسيان بعد تعلّمها)، dueDate (موعد المراجعة التالية).
// التقييمات الأربعة وتأثيرها:
//   نسيت (again): reps=0، interval=1 يوم، lapses+1 إن كانت متعلَّمة (reps>0)،
//                  ease -= 0.20 (بحد أدنى 1.3).
//   صعب  (hard):  ease -= 0.15، والفترة: أول مرة 1، ثاني مرة 3،
//                  بعدها interval × 1.2.
//   جيد  (good):  ease ثابت، والفترة الكلاسيكية في SM-2: أول مرة 1،
//                  ثاني مرة 6، بعدها interval × ease.
//   سهل  (easy):  ease += 0.15، والفترة: أول مرة 4، ثاني مرة 8،
//                  بعدها interval × ease × 1.3 (مكافأة سهولة).
// الفترات تُقرَّب لأيام صحيحة ولا تقل عن 1، ومن reps>=2 لا تقل عن الفترة
// السابقة + 1 حتى تتدرج دائمًا. dueDate = اليوم + interval.
// كل ذلك محلي 100٪: لا شبكة في الجلسة ولا في الجدولة.

export const GRADES = [
  { id: 'again', label: 'نسيت' },
  { id: 'hard', label: 'صعب' },
  { id: 'good', label: 'جيد' },
  { id: 'easy', label: 'سهل' },
]
export const gradeLabel = (id) => (GRADES.find((g) => g.id === id) || GRADES[2]).label

export const INITIAL_EASE = 2.5
export const MIN_EASE = 1.3
export const MAX_IMPORT_BYTES = 512 * 1024 // 512KB
export const MAX_IMPORT_ROWS = 2000
export const MAX_LOG_ENTRIES = 10000

const round2 = (n) => Math.round(n * 100) / 100

/** يضيف أيامًا لتاريخ ISO (YYYY-MM-DD) دون انزياح منطقة زمنية */
export function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** حالة جدولة بطاقة جديدة: مستحقة اليوم */
export const newCardSchedule = (today) => ({
  ease: INITIAL_EASE, interval: 0, reps: 0, lapses: 0, dueDate: today,
})

/**
 * يطبّق تقييم مراجعة على بطاقة ويعيد نسخة جديدة بجدولة SM-2 (انظر التوثيق
 * أعلى الملف). لا يعدّل البطاقة الأصلية.
 */
export function reviewCard(card, grade, today) {
  const ease0 = Math.max(MIN_EASE, +card?.ease || INITIAL_EASE)
  const reps0 = Math.max(0, Math.round(+card?.reps || 0))
  const interval0 = Math.max(0, Math.round(+card?.interval || 0))
  const lapses0 = Math.max(0, Math.round(+card?.lapses || 0))
  let ease = ease0
  let reps
  let interval
  let lapses = lapses0
  if (grade === 'again') {
    ease = Math.max(MIN_EASE, round2(ease0 - 0.2))
    reps = 0
    interval = 1
    if (reps0 > 0) lapses = lapses0 + 1
  } else if (grade === 'hard' || grade === 'good' || grade === 'easy') {
    if (grade === 'hard') ease = Math.max(MIN_EASE, round2(ease0 - 0.15))
    if (grade === 'easy') ease = round2(ease0 + 0.15)
    reps = reps0 + 1
    if (reps0 === 0) interval = grade === 'easy' ? 4 : 1
    else if (reps0 === 1) interval = grade === 'hard' ? 3 : grade === 'easy' ? 8 : 6
    else {
      const factor = grade === 'hard' ? 1.2 : grade === 'easy' ? ease * 1.3 : ease
      interval = Math.max(interval0 + 1, Math.round(interval0 * factor))
    }
  } else {
    throw new Error(`تقييم غير معروف: ${grade}`)
  }
  interval = Math.max(1, Math.round(interval))
  return {
    ...card, ease, interval, reps, lapses,
    dueDate: addDays(today, interval), lastReviewedAt: today,
  }
}

/** معاينة الفترة (بالأيام) لكل تقييم قبل اختياره — تُعرض على الأزرار */
export function previewIntervals(card, today) {
  return Object.fromEntries(GRADES.map((g) => [g.id, reviewCard(card, g.id, today).interval]))
}

/** نص الفترة بالعربي: «غدًا» / «بعد 6 أيام» / «بعد 15 يومًا» */
export function intervalLabel(days) {
  const n = Math.max(1, Math.round(+days || 1))
  if (n === 1) return 'غدًا'
  if (n === 2) return 'بعد يومين'
  if (n <= 10) return `بعد ${n} أيام`
  return `بعد ${n} يومًا`
}

/** البطاقات المستحقة (dueDate <= اليوم) مرتبة بالأقدم استحقاقًا ثم الإنشاء */
export function dueCards(cards, today, deckId = null) {
  return (cards || [])
    .filter((c) => (!deckId || c.deckId === deckId) && (c.dueDate || today) <= today)
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate))
      || String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
}

export const isDue = (card, today) => (card?.dueDate || today) <= today

/** إحصاءات مجموعة/الكل: العدد، المستحق، الجديد (لم يُراجَع)، المتعلَّم */
export function deckStats(cards, today, deckId = null) {
  const list = (cards || []).filter((c) => !deckId || c.deckId === deckId)
  return {
    total: list.length,
    due: list.filter((c) => isDue(c, today)).length,
    fresh: list.filter((c) => !c.reps && !c.lastReviewedAt).length,
    learned: list.filter((c) => (c.reps || 0) > 0).length,
  }
}

/**
 * نسبة الاحتفاظ من سجل المراجعات: التقييمات غير «نسيت» ÷ الكل.
 * يعيد { total, passed, rate } وrate=null إن لا مراجعات بعد.
 */
export function retention(reviewLog) {
  const log = Array.isArray(reviewLog) ? reviewLog : []
  const passed = log.filter((r) => r.grade && r.grade !== 'again').length
  return { total: log.length, passed, rate: log.length ? Math.round((passed / log.length) * 100) : null }
}

/**
 * سلسلة أيام المراجعة: أيام متتالية فيها مراجعة واحدة على الأقل،
 * تنتهي اليوم أو أمس (حتى لا تنكسر السلسلة قبل مراجعة اليوم).
 */
export function reviewStreak(reviewLog, today) {
  const days = new Set((reviewLog || []).map((r) => r.date).filter(Boolean))
  let cursor = days.has(today) ? today : addDays(today, -1)
  if (!days.has(cursor)) return 0
  let streak = 0
  while (days.has(cursor)) { streak += 1; cursor = addDays(cursor, -1) }
  return streak
}

/** وسوم من نص مفصول بفواصل/مسافات: تنظيف وتكرار محذوف */
export function parseTags(text) {
  if (Array.isArray(text)) text = text.join(',')
  const seen = new Set()
  const out = []
  for (const t of String(text || '').split(/[,،;؛\s]+/)) {
    const tag = t.trim().replace(/^#+/, '')
    if (tag && !seen.has(tag.toLowerCase())) { seen.add(tag.toLowerCase()); out.push(tag) }
  }
  return out.slice(0, 12)
}

/** تطبيع نص لمقارنة التكرار: قصّ، توحيد مسافات، حروف صغيرة */
export const normalizeText = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase()
export const cardKey = (front, back) => `${normalizeText(front)}\u0000${normalizeText(back)}`

/** بحث في البطاقات: الوجه/الظهر/المثال/الوسوم (+ اسم المجموعة إن مُرّر) */
export function searchCards(cards, query, deckId = null, deckNameOf = null) {
  const q = normalizeText(query)
  return (cards || []).filter((c) => {
    if (deckId && c.deckId !== deckId) return false
    if (!q) return true
    const hay = [c.front, c.back, c.example, ...(c.tags || []), deckNameOf ? deckNameOf(c.deckId) : '']
      .map(normalizeText).join(' ')
    return q.split(' ').every((w) => hay.includes(w))
  })
}

// ── استيراد CSV/TSV ─────────────────────────────────────────────────────────
// الأعمدة: الوجه، الظهر، مثال (اختياري)، وسوم (اختياري، مفصولة بمسافة/؛).
// يُكتشف الفاصل تلقائيًا (Tab إن وُجد في أول سطر، وإلا فاصلة، وإلا ؛).
// سطر عناوين اختياري (front/back/example/tags أو وجه/ظهر/مثال/وسوم) يُتخطى
// وتُرتَّب الأعمدة بحسبه. يدعم الحقول المقتبسة بـ " مع "" داخلية وفواصل
// وأسطر داخل الاقتباس. حدود: MAX_IMPORT_BYTES وMAX_IMPORT_ROWS.

const HEADER_ALIASES = {
  front: ['front', 'word', 'question', 'وجه', 'الوجه', 'كلمة', 'الكلمة', 'سؤال'],
  back: ['back', 'meaning', 'answer', 'translation', 'ظهر', 'الظهر', 'معنى', 'المعنى', 'جواب', 'ترجمة'],
  example: ['example', 'sentence', 'مثال', 'المثال', 'جملة'],
  tags: ['tags', 'tag', 'وسوم', 'الوسوم', 'وسم'],
}

function splitRows(text, delim) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++ } else quoted = false
      } else field += ch
    } else if (ch === '"' && field === '') quoted = true
    else if (ch === delim) { row.push(field); field = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++
      row.push(field); field = ''
      rows.push(row); row = []
    } else field += ch
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row) }
  return rows
}

/**
 * يحلّل نص CSV/TSV ويعيد { rows:[{front,back,example,tags}], invalid, total }
 * حيث invalid عدد الصفوف الناقصة (بلا وجه أو ظهر) وtotal كل الصفوف غير
 * الفارغة بعد العناوين. يرمي خطأ عربيًا عند تجاوز الحدود.
 */
export function parseImport(text) {
  const raw = String(text || '')
  if (new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES) {
    throw new Error(`الملف أكبر من ${Math.round(MAX_IMPORT_BYTES / 1024)}KB — قسّمه لملفات أصغر`)
  }
  const firstLine = raw.replace(/^\uFEFF/, '').split(/\r?\n/).find((l) => l.trim()) || ''
  const delim = firstLine.includes('\t') ? '\t' : firstLine.includes(',') ? ',' : ';'
  let rows = splitRows(raw, delim).filter((r) => r.some((c) => c.trim()))
  if (rows.length > MAX_IMPORT_ROWS + 1) {
    throw new Error(`عدد الصفوف أكبر من ${MAX_IMPORT_ROWS} — قسّم الملف`)
  }
  // سطر العناوين: إن طابقت خليتان على الأقل أسماء أعمدة معروفة
  let col = { front: 0, back: 1, example: 2, tags: 3 }
  if (rows.length) {
    const head = rows[0].map((c) => normalizeText(c))
    const found = {}
    for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
      const idx = head.findIndex((h) => aliases.includes(h))
      if (idx >= 0) found[key] = idx
    }
    if (Object.keys(found).length >= 2 && found.front != null && found.back != null) {
      col = { front: found.front, back: found.back, example: found.example ?? -1, tags: found.tags ?? -1 }
      rows = rows.slice(1)
    }
  }
  if (rows.length > MAX_IMPORT_ROWS) throw new Error(`عدد الصفوف أكبر من ${MAX_IMPORT_ROWS} — قسّم الملف`)
  const out = []
  let invalid = 0
  for (const r of rows) {
    const front = String(r[col.front] || '').trim()
    const back = String(r[col.back] || '').trim()
    if (!front || !back) { invalid++; continue }
    out.push({
      front: front.slice(0, 500),
      back: back.slice(0, 1000),
      example: col.example >= 0 ? String(r[col.example] || '').trim().slice(0, 1000) : '',
      tags: col.tags >= 0 ? parseTags(r[col.tags]) : [],
    })
  }
  return { rows: out, invalid, total: rows.length }
}

/**
 * يدمج صفوفًا مستوردة في مجموعة دون تكرار: يُتخطى أي صف يطابق بطاقة قائمة
 * في المجموعة نفسها (نفس الوجه+الظهر بعد التطبيع) أو صفًا سابقًا في الملف.
 * يعيد { toAdd:[صفوف جديدة], duplicates } — إنشاء البطاقات على المستدعي.
 */
export function planImport(existingCards, parsedRows, deckId) {
  const seen = new Set((existingCards || [])
    .filter((c) => c.deckId === deckId)
    .map((c) => cardKey(c.front, c.back)))
  const toAdd = []
  let duplicates = 0
  for (const r of parsedRows || []) {
    const k = cardKey(r.front, r.back)
    if (seen.has(k)) { duplicates++; continue }
    seen.add(k)
    toAdd.push(r)
  }
  return { toAdd, duplicates }
}

// ── المجموعة الجاهزة: مفردات إنجليزية أساسية (تُثبَّت بطلب المستخدم فقط) ──
export const STARTER_DECK_NAME = 'مفردات إنجليزية أساسية'
export const STARTER_CARDS = [
  ['hello', 'مرحبًا', 'Hello, how are you?'],
  ['thank you', 'شكرًا لك', 'Thank you very much.'],
  ['please', 'من فضلك', 'Please sit down.'],
  ['yes', 'نعم', 'Yes, I agree.'],
  ['no', 'لا', 'No, thanks.'],
  ['water', 'ماء', 'I need some water.'],
  ['food', 'طعام', 'The food is delicious.'],
  ['house', 'بيت / منزل', 'Their house is big.'],
  ['car', 'سيارة', 'She drives a small car.'],
  ['book', 'كتاب', 'This book is interesting.'],
  ['school', 'مدرسة', 'The school opens at seven.'],
  ['work', 'عمل / يعمل', 'I go to work by bus.'],
  ['time', 'وقت', 'What time is it?'],
  ['day', 'يوم', 'Have a nice day!'],
  ['night', 'ليل', 'Good night, sleep well.'],
  ['morning', 'صباح', 'Good morning, everyone.'],
  ['friend', 'صديق', 'He is my best friend.'],
  ['family', 'عائلة', 'My family lives in Riyadh.'],
  ['money', 'مال / نقود', 'How much money do you need?'],
  ['price', 'سعر', 'The price is too high.'],
  ['big', 'كبير', 'It is a big city.'],
  ['small', 'صغير', 'A small cup of coffee, please.'],
  ['good', 'جيد', 'That is a good idea.'],
  ['bad', 'سيئ', 'The weather is bad today.'],
  ['happy', 'سعيد', 'I am happy to see you.'],
  ['tired', 'متعب', 'I feel tired after work.'],
  ['go', 'يذهب', 'Let us go home.'],
  ['come', 'يأتي', 'Come here, please.'],
  ['eat', 'يأكل', 'We eat lunch at one.'],
  ['drink', 'يشرب', 'Drink more water.'],
].map(([front, back, example]) => ({ front, back, example, tags: ['إنجليزية', 'أساسيات'] }))
