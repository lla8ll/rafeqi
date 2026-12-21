// دالة خادم لإعادة صياغة نبذة السيرة — مفتاح AI على الخادم فقط (AI_API_KEY في Vercel)،
// لا يصل إلى كود العميل أبدًا. بدون المفتاح تعيد 501 برسالة واضحة.
// SEC-01: تتطلب جلسة Supabase صالحة (Bearer JWT يُتحقق منه لدى Supabase Auth)،
// مع حد معدل لكل مستخدم/IP، وحد لطول الرد، ومهلة للطلب الصادر، وفحص Origin.
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 5
const hits = new Map()

export function rateLimited(key, now = Date.now()) {
  const list = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS)
  if (list.length >= MAX_PER_WINDOW) { hits.set(key, list); return true }
  list.push(now); hits.set(key, list)
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k)
  return false
}
export function _resetRateLimit() { hits.clear() }

function originOk(req) {
  const origin = req.headers?.origin
  if (!origin) return true
  try {
    const host = req.headers?.['x-forwarded-host'] || req.headers?.host
    return new URL(origin).host === host
  } catch { return false }
}

async function verifyUser(req) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !anon) return { configMissing: true }
  const auth = req.headers?.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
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
    return { user: user?.id ? user : null }
  } catch { return { user: null } } finally { clearTimeout(timer) }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  if (!originOk(req)) return res.status(403).json({ error: 'origin not allowed' })
  const key = process.env.AI_API_KEY
  if (!key) return res.status(501).json({ error: 'ميزة الذكاء الاصطناعي غير مفعّلة على الخادم بعد' })
  const { user, configMissing } = await verifyUser(req)
  if (configMissing) return res.status(501).json({ error: 'ميزة الذكاء الاصطناعي غير مفعّلة على الخادم بعد' })
  if (!user) return res.status(401).json({ error: 'سجّل الدخول أولًا لاستخدام إعادة الصياغة بالذكاء الاصطناعي' })
  const ip = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'
  if (rateLimited(`u:${user.id}`) || rateLimited(`ip:${ip}`)) {
    return res.status(429).json({ error: 'طلبات كثيرة في وقت قصير — انتظر دقيقة ثم حاول مجددًا' })
  }
  const { about = '', jobAd = '', lang = 'ar' } = req.body || {}
  if (typeof about !== 'string' || typeof jobAd !== 'string' || about.length > 4000 || jobAd.length > 8000) {
    return res.status(400).json({ error: 'نص طويل جدًا' })
  }
  const endpoint = process.env.AI_ENDPOINT || 'https://api.openai.com/v1/chat/completions'
  const model = process.env.AI_MODEL || 'gpt-4o-mini'
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20_000)
  let upstream
  try {
    upstream = await fetch(endpoint, {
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
  } catch {
    return res.status(502).json({ error: 'تعذّر الاتصال بخدمة الذكاء الاصطناعي' })
  } finally { clearTimeout(timer) }
  if (!upstream.ok) return res.status(502).json({ error: 'تعذّر الاتصال بخدمة الذكاء الاصطناعي' })
  const data = await upstream.json().catch(() => ({}))
  return res.status(200).json({ text: data.choices?.[0]?.message?.content?.trim() || about })
}
