// ترجمة رسائل Supabase Auth الشائعة للعربي
export function arError(e) {
  const code = e?.code || e?.error_code || ''
  const msg = (e?.message || String(e || '')).toLowerCase()
  const map = {
    invalid_credentials: 'الإيميل أو كلمة المرور غير صحيحة',
    email_not_confirmed: 'لازم تأكد إيميلك أول — افتح الرابط اللي وصلك',
    user_already_exists: 'تعذّر إكمال التسجيل. جرّب تسجيل الدخول أو استعادة كلمة المرور.',
    email_exists: 'تعذّر إكمال التسجيل. جرّب تسجيل الدخول أو استعادة كلمة المرور.',
    weak_password: 'كلمة المرور ضعيفة — خلّها ٨ أحرف أو أكثر',
    compromised_password: 'كلمة المرور هذه ظهرت في تسريبات معروفة — اختر كلمة فريدة ومختلفة.',
    password_check_unavailable: 'تعذّر فحص تسرب كلمة المرور الآن. لم تُحفظ كلمة مرور جديدة؛ أعد المحاولة لاحقًا.',
    email_address_invalid: 'الإيميل غير صالح',
    over_email_send_rate_limit: 'أرسلنا رسائل كثيرة — حاول بعد شوي',
    over_request_rate_limit: 'محاولات كثيرة — حاول بعد شوي',
    same_password: 'كلمة المرور الجديدة نفس القديمة',
    signup_disabled: 'التسجيل مقفل حاليًا',
    otp_expired: 'انتهت صلاحية الرابط — اطلب رابط جديد',
  }
  if (map[code]) return map[code]
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'ما فيه اتصال بالإنترنت'
  if (msg.includes('invalid login')) return map.invalid_credentials
  if (msg.includes('password should be')) return map.weak_password
  if (msg.includes('sending') && msg.includes('email')) return 'تعذّر إرسال الإيميل — جرّب بعد شوي'
  return 'تعذّر إكمال العملية الآن. حاول مرة أخرى.'
}
