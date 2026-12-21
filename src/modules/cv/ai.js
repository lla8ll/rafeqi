// إعادة الصياغة بالذكاء الاصطناعي عبر دالة خادم (/api/rewrite-about).
// لا مفتاح API في كود العميل؛ التفعيل من متغير AI_API_KEY على Vercel.
export const aiEnabled = () => true

export async function rewriteAbout(about, jobAd, lang = 'ar') {
  const { supabase } = await import('../../core/supabase.js')
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null
  if (!token) throw new Error('سجّل الدخول أولًا لاستخدام إعادة الصياغة بالذكاء الاصطناعي')
  const res = await fetch('/api/rewrite-about', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ about, jobAd, lang }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'تعذّرت إعادة الصياغة')
  return data.text || about
}
