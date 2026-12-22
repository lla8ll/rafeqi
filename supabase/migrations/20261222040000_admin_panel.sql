-- لوحة إدارة آمنة: إدارة حسابات وإحصاءات وإعلان عام، دون أي وصول لمحتوى بيانات المستخدمين.
-- كل دوال admin_* تتحقق خادميًا من is_admin، ولا تُرجع payload السجلات إطلاقًا.

alter table public.profiles add column if not exists is_admin boolean not null default false;

-- منع تصعيد الصلاحية: العميل يحدّث display_name فقط، ولا يلمس is_admin.
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

create or replace function public.guard_is_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_admin is distinct from old.is_admin
     and (select auth.uid()) is not null
     and not exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin) then
    raise exception 'is_admin can only be changed by an admin';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_guard_is_admin on public.profiles;
create trigger profiles_guard_is_admin before update on public.profiles
  for each row execute function public.guard_is_admin();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = (select auth.uid())), false)
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- إعدادات عامة للتطبيق (الإعلان) — قراءة للجميع، كتابة للأدمن فقط
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
drop policy if exists "app_settings_select_all" on public.app_settings;
create policy "app_settings_select_all" on public.app_settings for select to anon, authenticated using (true);
drop policy if exists "app_settings_write_admin" on public.app_settings;
create policy "app_settings_write_admin" on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.app_settings to anon, authenticated;
grant insert, update, delete on public.app_settings to authenticated;

-- سجل تدقيق إجراءات الأدمن
create table if not exists public.admin_audit (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  target uuid,
  detail text,
  created_at timestamptz not null default now()
);
alter table public.admin_audit enable row level security;
revoke all on public.admin_audit from anon, authenticated;

create or replace function public.require_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
end; $$;
revoke execute on function public.require_admin() from public, anon, authenticated;

create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform public.require_admin();
  select jsonb_build_object(
    'users', (select count(*) from auth.users),
    'admins', (select count(*) from public.profiles where is_admin),
    'new_users_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'records', (select count(*) from public.records where not deleted),
    'files', (select count(*) from storage.objects where bucket_id = 'files'),
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'files')
  ) into result;
  return result;
end; $$;

-- قائمة المستخدمين: بيانات وصفية فقط، بلا محتوى
create or replace function public.admin_list_users()
returns table (id uuid, email text, display_name text, created_at timestamptz,
               last_sign_in_at timestamptz, banned boolean, is_admin boolean,
               records_count bigint, storage_bytes bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query
    select u.id, u.email::text, p.display_name, u.created_at, u.last_sign_in_at,
           (u.banned_until is not null and u.banned_until > now()),
           coalesce(p.is_admin, false),
           (select count(*) from public.records r where r.user_id = u.id and not r.deleted),
           (select coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint from storage.objects o
             where o.bucket_id = 'files' and (storage.foldername(o.name))[1] = u.id::text)
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at desc
    limit 500;
end; $$;

create or replace function public.admin_set_banned(target uuid, banned boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if target = (select auth.uid()) then raise exception 'cannot ban yourself'; end if;
  update auth.users set banned_until = case when banned then now() + interval '100 years' else null end
   where id = target;
  insert into public.admin_audit (actor, action, target) values ((select auth.uid()), case when banned then 'ban' else 'unban' end, target);
end; $$;

create or replace function public.admin_set_admin(target uuid, make_admin boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if target = (select auth.uid()) and not make_admin then raise exception 'cannot demote yourself'; end if;
  update public.profiles set is_admin = make_admin where id = target;
  insert into public.admin_audit (actor, action, target) values ((select auth.uid()), case when make_admin then 'grant_admin' else 'revoke_admin' end, target);
end; $$;

create or replace function public.admin_delete_user(target uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if target = (select auth.uid()) then raise exception 'cannot delete yourself'; end if;
  insert into public.admin_audit (actor, action, target, detail)
    values ((select auth.uid()), 'delete_user', target, (select email from auth.users where id = target));
  delete from storage.objects where bucket_id = 'files' and (storage.foldername(name))[1] = target::text;
  delete from auth.users where id = target;
end; $$;

create or replace function public.admin_audit_list()
returns table (action text, target uuid, detail text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query select a.action, a.target, a.detail, a.created_at
    from public.admin_audit a order by a.created_at desc limit 50;
end; $$;

revoke execute on function public.admin_stats(), public.admin_list_users(),
  public.admin_set_banned(uuid, boolean), public.admin_set_admin(uuid, boolean),
  public.admin_delete_user(uuid), public.admin_audit_list() from public, anon;
grant execute on function public.admin_stats(), public.admin_list_users(),
  public.admin_set_banned(uuid, boolean), public.admin_set_admin(uuid, boolean),
  public.admin_delete_user(uuid), public.admin_audit_list() to authenticated;

-- مالك التطبيق أدمن
update public.profiles set is_admin = true
 where id = (select id from auth.users where email = 'a.8@mail.com');
