// دالة خادم لإعادة صياغة نبذة السيرة — مفتاح AI على الخادم فقط (AI_API_KEY في Vercel)،
// لا يصل إلى كود العميل أبدًا. بدون المفتاح تعيد 501 برسالة واضحة.
// تتطلب جلسة Supabase صالحة (Bearer JWT يُتحقق منه لدى Supabase Auth)،
// وحد معدل محلي لكل مستخدم/IP، ومدخلات ومخرجات محدودة، ومهلة تشمل قراءة الرد.
// الحد في الذاكرة خاص بنسخة الخادم وليس موزعًا بين جميع نسخ Vercel.
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 5
const MAX_RATE_KEYS = 5000
const MAX_REQUEST_BYTES = 100 * 1024
const MAX_REPLY_BYTES = 64 * 1024
const MAX_REPLY_CHARS = 4000
const hits = new Map()

export function rateLimited(key, now = Date.now()) {
  if (!hits.has(key) && hits.size >= MAX_RATE_KEYS) {
    for (const [k, v] of hits) if (!v.some(t => now - t < WINDOW_MS)) hits.delete(k)
    if (hits.size >= MAX_RATE_KEYS) return true
  }
  const list = (hits.get(key) || []).filter(t => now - t < WINDOW_MS)
  if (list.length >= MAX_PER_WINDOW) { hits.set(key, list); return true }
  list.push(now); hits.set(key, list)
  return false
}
export function _resetRateLimit() { hits.clear() }

function originOk(req) {
  const origin = req.headers?.origin
  // A non-browser client still requires a valid bearer; Origin is not authentication.
  if (!origin) return true
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host
  if (typeof origin !== 'string' || typeof host !== 'string') return false
  try {
    const url = new URL(origin)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    return origin === url.origin && url.host === host.toLowerCase() &&
      (url.protocol === 'https:' || local && url.protocol === 'http:')
  } catch { return false }
}

async function verifyUser(req) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !anon) return { configMissing: true }
  const auth = req.headers?.authorization || ''
  const token = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) return { user: null }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: `Bearer ${token}` },
      signal: ctrl.signal,
    })
    if (!r.ok) return { user: null }
    const user = await r.json().catch(() => null)
    return { user: typeof user?.id === 'string' && user.id ? user : null }
  } catch { return { user: null } } finally { clearTimeout(timer) }
}

async function readChunk(reader, signal) {
  if (signal.aborted) throw new Error('upstream timeout')
  let onAbort
  const abort = new Promise((_, reject) => {
    onAbort = () => reject(new Error('upstream timeout'))
    signal.addEventListener('abort', onAbort, { once: true })
  })
  try { return await Promise.race([reader.read(), abort]) }
  finally { signal.removeEventListener('abort', onAbort) }
}

async function limitedJson(response, signal) {
  const declared = response.headers?.get('content-length')
  if (declared && Number(declared) > MAX_REPLY_BYTES) {
    response.body?.cancel().catch(() => {})
    throw new Error('upstream response too large')
  }
  if (!response.body?.getReader) throw new Error('upstream response missing body')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0, text = '', complete = false
  try {
    for (;;) {
      const { done, value } = await readChunk(reader, signal)
      if (done) { complete = true; break }
      bytes += value.byteLength
      if (bytes > MAX_REPLY_BYTES) throw new Error('upstream response too large')
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
    return JSON.parse(text)
  } finally {
    if (!complete) reader.cancel().catch(() => {})
    try { reader.releaseLock() } catch { /* a cancelled read may still be settling */ }
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method not allowed' }) }
  if (!originOk(req)) return res.status(403).json({ error: 'origin not allowed' })
  const type = req.headers?.['content-type']
  if (typeof type !== 'string' || type.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return res.status(415).json({ error: 'صيغة الطلب غير مدعومة' })
  }
  const declared = req.headers?.['content-length']
  if (declared !== undefined && (typeof declared !== 'string' || !/^\d+$/.test(declared))) {
    return res.status(400).json({ error: 'طلب غير صالح' })
  }
  if (Number(declared) > MAX_REQUEST_BYTES) return res.status(413).json({ error: 'نص طويل جدًا' })
  const key = process.env.AI_API_KEY
  if (!key) return res.status(501).json({ error: 'ميزة الذكاء الاصطناعي غير مفعّلة على الخادم بعد' })
  const { user, configMissing } = await verifyUser(req)
  if (configMissing) return res.status(501).json({ error: 'ميزة الذكاء الاصطناعي غير مفعّلة على الخادم بعد' })
  if (!user) return res.status(401).json({ error: 'سجّل الدخول أولًا لاستخدام إعادة الصياغة بالذكاء الاصطناعي' })
  const ip = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim().slice(0, 128) || 'unknown'
  if (rateLimited(`u:${user.id}`) || rateLimited(`ip:${ip}`)) {
    return res.status(429).json({ error: 'طلبات كثيرة في وقت قصير — انتظر دقيقة ثم حاول مجددًا' })
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ error: 'طلب غير صالح' })
  const { about = '', jobAd = '', lang = 'ar' } = req.body
  if (typeof about !== 'string' || typeof jobAd !== 'string' || about.length > 4000 || jobAd.length > 8000 || !['ar','en'].includes(lang)) {
    return res.status(400).json({ error: 'نص أو لغة غير صالحة' })
  }
  const endpoint = process.env.AI_ENDPOINT || 'https://api.openai.com/v1/chat/completions'
  const model = process.env.AI_MODEL || 'gpt-4o-mini'
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20_000)
  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      signal: ctrl.signal,
      body: JSON.stringify({
        model,
        max_tokens: 400,
        messages: [
          { role: 'system', content: `Rewrite the CV summary to fit the job ad. Reply in ${lang === 'ar' ? 'Arabic' : 'English'}, max 4 sentences, no invented facts.` },
          { role: 'user', content: `Summary:\n${about}\n\nJob ad:\n${jobAd}` },
        ],
      }),
    })
    if (!upstream.ok) {
      upstream.body?.cancel().catch(() => {})
      throw new Error('upstream rejected request')
    }
    const data = await limitedJson(upstream, ctrl.signal)
    const text = data?.choices?.[0]?.message?.content
    if (typeof text !== 'string' || text.length > MAX_REPLY_CHARS) throw new Error('invalid upstream response')
    return res.status(200).json({ text: text.trim() || about })
  } catch {
    return res.status(502).json({ error: 'تعذّر الاتصال بخدمة الذكاء الاصطناعي' })
  } finally { clearTimeout(timer) }
}
