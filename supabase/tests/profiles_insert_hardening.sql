-- Run ONLY against a new disposable PostgreSQL database without Supabase schemas/roles:
-- psql -X --set ON_ERROR_STOP=1 --dbname <disposable-local-db> -f supabase/tests/profiles_insert_hardening.sql
-- Every profile UUID/email here is synthetic. The transaction is rolled back.
BEGIN;
DO $$ BEGIN
  IF to_regclass('public.profiles') IS NOT NULL OR to_regnamespace('auth') IS NOT NULL
     OR to_regnamespace('storage') IS NOT NULL OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('anon','authenticated')) THEN
    RAISE EXCEPTION 'Use a new disposable PostgreSQL database; never execute this test on Supabase';
  END IF;
END $$;
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb, created_at timestamptz DEFAULT now(), last_sign_in_at timestamptz, banned_until timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint);
CREATE TABLE storage.objects (bucket_id text, name text, metadata jsonb);
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name, '/') $$;
\ir ../migrations/20261201042242_init_yawmi_sync.sql
\ir ../migrations/20261222040000_admin_panel.sql

-- Regression tests deliberately run against the actual migration under review.
\ir ../migrations/20261224184321_profiles_insert_hardening.sql

INSERT INTO auth.users (id,email) VALUES
  ('00000000-0000-0000-0000-000000000001','fixture-one@example.invalid'),
  ('00000000-0000-0000-0000-000000000002','fixture-two@example.invalid'),
  ('00000000-0000-0000-0000-000000000003','fixture-admin@example.invalid');
DELETE FROM public.profiles WHERE id IN ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
UPDATE public.profiles SET is_admin = true WHERE id = '00000000-0000-0000-0000-000000000003';
DO $$ BEGIN
  IF has_table_privilege('anon','public.profiles','INSERT')
     OR has_table_privilege('authenticated','public.profiles','INSERT')
     OR has_column_privilege('authenticated','public.profiles','is_admin','INSERT')
     OR NOT has_column_privilege('authenticated','public.profiles','id','INSERT')
     OR NOT has_column_privilege('authenticated','public.profiles','display_name','INSERT')
     OR has_column_privilege('authenticated','public.profiles','is_admin','UPDATE')
     OR has_function_privilege('anon','public.guard_is_admin()','EXECUTE')
     OR has_function_privilege('authenticated','public.guard_is_admin()','EXECUTE') THEN
    RAISE EXCEPTION 'Unsafe profile or guard function grants';
  END IF;
END $$;
SET ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$ BEGIN
  BEGIN
    INSERT INTO public.profiles(id,display_name,is_admin) VALUES ('00000000-0000-0000-0000-000000000001','not admin',true);
    RAISE EXCEPTION 'Authenticated profile could self-assign is_admin';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.profiles(id,display_name) VALUES ('00000000-0000-0000-0000-000000000002','not owner');
    RAISE EXCEPTION 'Authenticated profile could insert another user';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
-- Independently verify the RLS barrier even if a future change accidentally grants the admin column.
RESET ROLE;
GRANT INSERT (is_admin) ON public.profiles TO authenticated;
SET ROLE authenticated;
DO $$ BEGIN
  BEGIN
    INSERT INTO public.profiles(id,display_name,is_admin) VALUES ('00000000-0000-0000-0000-000000000001','not admin',true);
    RAISE EXCEPTION 'RLS allowed is_admin=true after simulated grant drift';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
REVOKE INSERT (is_admin) ON public.profiles FROM authenticated;
SET ROLE authenticated;
INSERT INTO public.profiles(id,display_name) VALUES ('00000000-0000-0000-0000-000000000001','fixture');
UPDATE public.profiles SET display_name = 'fixture updated' WHERE id = '00000000-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF public.is_admin() OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = '00000000-0000-0000-0000-000000000001' AND display_name = 'fixture updated' AND NOT is_admin) THEN
    RAISE EXCEPTION 'Normal profile insert/update or is_admin default failed';
  END IF;
  BEGIN
    UPDATE public.profiles SET is_admin = true WHERE id = '00000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'Authenticated profile could update is_admin';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.admin_set_admin('00000000-0000-0000-0000-000000000001',true);
    RAISE EXCEPTION 'Non-admin could invoke privileged admin RPC';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'admin only' THEN RAISE; END IF;
  END;
END $$;
-- Existing legitimate admin RPC and trigger must keep working.
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
SELECT public.admin_set_admin('00000000-0000-0000-0000-000000000001',true);
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$ BEGIN IF NOT public.is_admin() THEN RAISE EXCEPTION 'Authorized admin RPC failed'; END IF; END $$;
RESET ROLE;
ROLLBACK;
