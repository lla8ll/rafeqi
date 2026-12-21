import { it, expect } from 'vitest'
import { arError } from './authErrors.js'

it('لا تعرض الواجهة نص الخطأ الداخلي أو تأكيد وجود بريد مسجّل', () => {
  expect(arError({ message: 'technical detail' })).not.toContain('technical')
  for (const code of ['user_already_exists', 'email_exists']) {
    expect(arError({ code })).not.toContain('مسجّل')
  }
  expect(arError({ code: 'invalid_credentials' })).toContain('غير صحيحة')
})
