// صلاحية UPDATE محصورة في display_name؛ upsert يطلب أيضًا تعديل id في PostgREST.
export async function saveProfileName(client, id, displayName) {
  const update = () => client.from('profiles').update({ display_name: displayName }).eq('id', id).select('id').maybeSingle()
  const result = await update()
  if (result.error || result.data) return { error: result.error }
  // قد يغيب الملف الشخصي القديم؛ RLS يسمح بإدخال صف المستخدم نفسه فقط.
  const inserted = await client.from('profiles').insert({ id, display_name: displayName })
  if (inserted.error?.code !== '23505') return { error: inserted.error }
  // أُنشئ الصف بالتزامن: نعيد محاولة التعديل مرة واحدة دون توسيع الصلاحيات.
  const retry = await update()
  return { error: retry.error || (retry.data ? null : new Error('تعذّر العثور على الملف الشخصي')) }
}
