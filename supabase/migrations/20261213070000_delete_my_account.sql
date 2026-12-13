-- حذف الحساب من داخل التطبيق: العميل يحذف ملفاته وصفوفه أولًا (RLS)،
-- ثم هذه الدالة تحذف مستخدم Auth نفسه (cascade لبقية الصفوف).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
