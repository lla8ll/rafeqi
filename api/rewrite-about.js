// دالة خادم لإعادة صياغة نبذة السيرة — مفتاح AI على الخادم فقط (AI_API_KEY في Vercel)،
// لا يصل إلى كود العميل أبدًا. بدون المفتاح تعيد 501 برسالة واضحة.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  const key = process.env.AI_API_KEY
  if (!key) return res.status(501).json({ error: 'ميزة الذكاء الاصطناعي غير مفعّلة على الخادم بعد' })
  const { about = '', jobAd = '', lang = 'ar' } = req.body || {}
  if (typeof about !== 'string' || typeof jobAd !== 'string' || about.length > 4000 || jobAd.length > 8000) {
    return res.status(400).json({ error: 'نص طويل جدًا' })
  }
  const endpoint = process.env.AI_ENDPOINT || 'https://api.openai.com/v1/chat/completions'
  const model = process.env.AI_MODEL || 'gpt-4o-mini'
  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: `Rewrite the CV summary to fit the job ad. Reply in ${lang === 'ar' ? 'Arabic' : 'English'}, max 4 sentences, no invented facts.` },
        { role: 'user', content: `Summary:\n${about}\n\nJob ad:\n${jobAd}` },
      ],
    }),
  })
  if (!upstream.ok) return res.status(502).json({ error: 'تعذّر الاتصال بخدمة الذكاء الاصطناعي' })
  const data = await upstream.json()
  return res.status(200).json({ text: data.choices?.[0]?.message?.content?.trim() || about })
}
