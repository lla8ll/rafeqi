create schema suite_sync;
revoke all on schema suite_sync from public,anon,authenticated;
create table suite_sync.docs(
 owner_id uuid references auth.users(id) on delete cascade,
 app text check(app in ('notes','salary')), rev bigint not null default 0,
 doc jsonb, primary key(owner_id,app));
create table suite_sync.devices(
 hash bytea primary key, owner_id uuid not null references auth.users(id) on delete cascade,
 app text not null check(app in ('notes','salary')),pending boolean not null, expires timestamptz not null);
create index on suite_sync.devices(owner_id,app);
alter table suite_sync.docs enable row level security;
alter table suite_sync.devices enable row level security;
revoke all on all tables in schema suite_sync from public,anon,authenticated;

create function public.suite_v1(app_name text,op text,credential text default null,
 expected bigint default null,body jsonb default null,account_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid(); secret text; item suite_sync.docs%rowtype;
begin
 if app_name is null or app_name not in ('notes','salary') or op is null then raise exception 'invalid'; end if;
 if account_id is not null and account_id is distinct from u then raise exception 'denied' using errcode='42501'; end if;
 if op='claim' then
   delete from suite_sync.devices where hash=extensions.digest(credential,'sha256')
     and pending and app=app_name and expires>now() returning owner_id into u;
   if u is null then raise exception 'denied' using errcode='42501'; end if;
   secret:=encode(extensions.gen_random_bytes(32),'hex');
   insert into suite_sync.devices values(extensions.digest(secret,'sha256'),u,app_name,false,now()+interval '90 days');
   return jsonb_build_object('token',secret,'owner',u,'email',(select email from auth.users where id=u));
 end if;
 if credential is not null then
   select owner_id into u from suite_sync.devices where hash=extensions.digest(credential,'sha256')
     and not pending and expires>now() and app=app_name for share;
   if op not in ('read','write','unlink') then raise exception 'denied' using errcode='42501'; end if;
 end if;
 if u is null then raise exception 'denied' using errcode='42501'; end if;
 if op='unlink' then
   delete from suite_sync.devices where hash=extensions.digest(credential,'sha256') and owner_id=u;
   return '{"ok":true}';
 elsif op='revoke' then
   delete from suite_sync.devices where owner_id=u and app=app_name;
   return '{"ok":true}';
 elsif op='pair' then
   delete from suite_sync.devices where owner_id=u and app=app_name and (pending or expires<=now());
   if (select count(*) from suite_sync.devices where owner_id=u and app=app_name)>=30 then raise exception 'device limit'; end if;
   secret:=encode(extensions.gen_random_bytes(16),'hex');
   insert into suite_sync.devices values(extensions.digest(secret,'sha256'),u,app_name,true,now()+interval '10 minutes');
   return jsonb_build_object('code',secret);
 elsif op='write' then
   if body is null or jsonb_typeof(body) is distinct from 'object' or octet_length(body::text)>9000000
     or (app_name='notes' and jsonb_typeof(body->'notes') is distinct from 'array')
     or (app_name='salary' and (jsonb_typeof(body->'settings') is distinct from 'object'
       or jsonb_typeof(body->'expenses') is distinct from 'array' or jsonb_typeof(body->'debts') is distinct from 'array'
       or jsonb_typeof(body->'commitments') is distinct from 'array')) then raise exception 'invalid payload'; end if;
   insert into suite_sync.docs(owner_id,app) values(u,app_name) on conflict do nothing;
   update suite_sync.docs set doc=body,rev=rev+1 where owner_id=u and app=app_name and rev=expected returning * into item;
   if not found then raise exception 'version conflict' using errcode='40001'; end if;
 elsif op='read' then
   select * into item from suite_sync.docs where owner_id=u and app=app_name;
 else raise exception 'invalid'; end if;
 return jsonb_build_object('rev',coalesce(item.rev,0),'doc',item.doc);
end $$;
revoke all on function public.suite_v1(text,text,text,bigint,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.suite_v1(text,text,text,bigint,jsonb,uuid) to anon,authenticated;
