-- منع رفع الصلاحية عند إنشاء سجل ملف شخصي مفقود؛ لا تعديل أو حذف لصفوف المستخدمين.
-- لا يحتاج العميل سوى id و display_name، بينما ينشئ trigger التسجيل الملف بالقيم الافتراضية.
revoke insert on table public.profiles from public, anon, authenticated;
revoke insert (is_admin, created_at, updated_at) on table public.profiles from public, anon, authenticated;
grant insert (id, display_name) on table public.profiles to authenticated;

-- حماية إضافية حتى إذا تغيّرت منح الأعمدة مستقبلاً. أدمن جديد يُمنح من RPC محمي فقط.
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id and not is_admin);

-- دالة trigger داخلية وليست RPC؛ استدعاء trigger الحالي لا يتطلب هذا المنح للمستخدم.
revoke execute on function public.guard_is_admin() from public, anon, authenticated;
