// Do not clear local records when Supabase sign-out fails or the account changed.
// The expected owner comes from the authenticated UI before the sign-out request.
export async function signOutOwnedSession(client, expectedId, cleanup, { keep = false } = {}) {
  const { data, error } = await client.auth.getSession()
  if (error || !expectedId || data?.session?.user?.id !== expectedId) {
    throw new Error('تغيّر الحساب أو تعذّر التحقق منه؛ لم تُمس بيانات الجهاز.')
  }
  const result = await client.auth.signOut({ scope: 'local' })
  if (result?.error !== null) throw new Error('تعذّر تسجيل الخروج؛ لم تُمس بيانات الجهاز.')
  await cleanup({ keep, ownerId: expectedId })
}
