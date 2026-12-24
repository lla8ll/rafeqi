-- Run ONLY against a new disposable PostgreSQL database. All rows/identities are synthetic.
BEGIN;
DO $$ BEGIN
  IF to_regclass('public.profiles') IS NOT NULL OR to_regnamespace('auth') IS NOT NULL
     OR to_regnamespace('storage') IS NOT NULL OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('anon','authenticated')) THEN
    RAISE EXCEPTION 'Use a new disposable PostgreSQL database; never execute this fixture on Supabase';
  END IF;
END $$;
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb, created_at timestamptz DEFAULT now(), last_sign_in_at timestamptz, banned_until timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth,storage TO anon,authenticated;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint);
CREATE TABLE storage.objects (bucket_id text, name text, metadata jsonb, PRIMARY KEY(bucket_id,name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated;
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name, '/') $$;
\ir ../migrations/20261201042200_init_yawmi_sync.sql
\ir ../migrations/20261213070000_delete_my_account.sql
\ir ../migrations/20261221090000_records_size_limits.sql
\ir ../migrations/20261222040000_admin_panel.sql
\ir ../migrations/20261224184000_profiles_insert_hardening.sql
-- Reproduce actual deployed default-grant surplus, observed from read-only catalog.
GRANT TRUNCATE, REFERENCES, TRIGGER ON public.profiles,public.records,public.app_settings TO authenticated;
GRANT DELETE ON public.profiles TO authenticated;
GRANT INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.app_settings TO anon;
GRANT EXECUTE ON FUNCTION public.records_lww(),public.touch_updated_at() TO PUBLIC,anon,authenticated;
DO $$ BEGIN IF current_setting('server_version_num')::integer >= 170000 THEN
  EXECUTE 'GRANT MAINTAIN ON public.profiles,public.records,public.app_settings TO authenticated';
  EXECUTE 'GRANT MAINTAIN ON public.app_settings TO anon';
END IF; END $$;
\ir ../migrations/20261224211119_least_privilege_public_grants.sql
-- No unused table-level or direct trigger rights. Required grants remain unchanged.
DO $$ DECLARE tbl text; privilege text; BEGIN
  FOREACH tbl IN ARRAY array['profiles','records','app_settings'] LOOP
    FOREACH privilege IN ARRAY array['TRUNCATE','REFERENCES','TRIGGER'] LOOP
      IF has_table_privilege('authenticated','public.'||tbl,privilege) THEN RAISE EXCEPTION 'excess authenticated % %',tbl,privilege; END IF;
    END LOOP;
    IF current_setting('server_version_num')::integer >= 170000 AND has_table_privilege('authenticated','public.'||tbl,'MAINTAIN') THEN
      RAISE EXCEPTION 'excess authenticated MAINTAIN'; END IF;
  END LOOP;
  FOREACH privilege IN ARRAY array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
    IF has_table_privilege('anon','public.app_settings',privilege) THEN RAISE EXCEPTION 'excess anon app_settings %',privilege; END IF;
  END LOOP;
  IF current_setting('server_version_num')::integer >= 170000 AND has_table_privilege('anon','public.app_settings','MAINTAIN') THEN RAISE EXCEPTION 'excess anon MAINTAIN'; END IF;
  IF has_table_privilege('authenticated','public.profiles','DELETE')
     OR has_function_privilege('anon','public.records_lww()','EXECUTE')
     OR has_function_privilege('authenticated','public.records_lww()','EXECUTE')
     OR has_function_privilege('anon','public.touch_updated_at()','EXECUTE')
     OR has_function_privilege('authenticated','public.touch_updated_at()','EXECUTE')
     OR NOT has_table_privilege('anon','public.app_settings','SELECT')
     OR NOT has_column_privilege('authenticated','public.profiles','display_name','UPDATE')
     OR NOT has_column_privilege('authenticated','public.profiles','id','INSERT')
     OR has_column_privilege('authenticated','public.profiles','is_admin','INSERT') THEN RAISE EXCEPTION 'Unexpected privilege change'; END IF;
END $$;
INSERT INTO auth.users(id,email) VALUES ('00000000-0000-0000-0000-000000000001','fixture-one@example.invalid'),('00000000-0000-0000-0000-000000000002','fixture-two@example.invalid'),('00000000-0000-0000-0000-000000000003','fixture-admin@example.invalid');
UPDATE public.profiles SET is_admin=true WHERE id='00000000-0000-0000-0000-000000000003';
INSERT INTO public.app_settings(key,value) VALUES ('announcement','{"active":false}');
INSERT INTO public.records(user_id,module,key,payload) VALUES ('00000000-0000-0000-0000-000000000002','fixture','private','{"synthetic":true}');
INSERT INTO storage.objects(bucket_id,name,metadata) VALUES ('files','00000000-0000-0000-0000-000000000002/synthetic.txt','{"size":1}');
SET ROLE anon;
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.app_settings WHERE key='announcement') THEN RAISE EXCEPTION 'anon announcement read broken'; END IF;
  BEGIN UPDATE public.app_settings SET value='{}'; RAISE EXCEPTION 'anon write allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE authenticated;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
UPDATE public.profiles SET display_name='fixture one' WHERE id=auth.uid();
INSERT INTO public.records(module,key,payload) VALUES('fixture','same','{"n":1}')
  ON CONFLICT(user_id,module,key) DO UPDATE SET payload=excluded.payload;
INSERT INTO public.records(module,key,payload) VALUES('fixture','same','{"n":2}')
  ON CONFLICT(user_id,module,key) DO UPDATE SET payload=excluded.payload, updated_at=clock_timestamp();
INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('files','00000000-0000-0000-0000-000000000001/synthetic.txt','{"size":1}')
  ON CONFLICT(bucket_id,name) DO UPDATE SET metadata=excluded.metadata;
UPDATE storage.objects SET metadata='{"size":2}' WHERE name='00000000-0000-0000-0000-000000000001/synthetic.txt';
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE display_name='fixture one') OR
     NOT EXISTS(SELECT 1 FROM public.records WHERE key='same' AND payload->>'n'='2') OR
     NOT EXISTS(SELECT 1 FROM storage.objects WHERE metadata->>'size'='2') THEN RAISE EXCEPTION 'authorized trigger or CRUD failed'; END IF;
  IF EXISTS(SELECT 1 FROM public.records WHERE key='private') OR EXISTS(SELECT 1 FROM storage.objects WHERE name LIKE '00000000-0000-0000-0000-000000000002/%') THEN RAISE EXCEPTION 'cross owner read'; END IF;
  BEGIN UPDATE storage.objects SET name='00000000-0000-0000-0000-000000000002/other.txt' WHERE name='00000000-0000-0000-0000-000000000001/synthetic.txt'; RAISE EXCEPTION 'cross owner path rewrite'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.records(user_id,module,key,payload) VALUES('00000000-0000-0000-0000-000000000002','fixture','other','{}'); RAISE EXCEPTION 'cross owner record write'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN TRUNCATE PUBLIC.records CASCADE; RAISE EXCEPTION 'TRUNCATE allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.admin_list_users(); RAISE EXCEPTION 'Nonadmin RPC allowed'; EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'admin only' THEN RAISE; END IF; END;
END $$;
DELETE FROM storage.objects WHERE name='00000000-0000-0000-0000-000000000001/synthetic.txt';
DELETE FROM public.records WHERE key='same';
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
INSERT INTO public.app_settings(key,value) VALUES('announcement','{"active":true}') ON CONFLICT(key) DO UPDATE SET value=excluded.value;
DO $$ BEGIN IF NOT public.is_admin() OR NOT EXISTS(SELECT 1 FROM public.app_settings WHERE value->>'active'='true') THEN RAISE EXCEPTION 'admin publication failed'; END IF; END $$;
SELECT public.admin_stats();
RESET ROLE;
ROLLBACK;
