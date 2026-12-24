-- Restrict unnecessary default table grants; preserve every grant used by the web app.
-- No data changes, no Auth/Storage deletion, and no changes to admin RPC contracts.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.profiles, public.records, public.app_settings FROM PUBLIC, anon, authenticated;
REVOKE DELETE ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.app_settings FROM PUBLIC, anon;
-- MAINTAIN is available from PostgreSQL 17. Keep this migration portable to older local versions.
DO $$ BEGIN
  IF current_setting('server_version_num')::integer >= 170000 THEN
    EXECUTE 'REVOKE MAINTAIN ON TABLE public.profiles, public.records, public.app_settings FROM PUBLIC, anon, authenticated';
  END IF;
END $$;
-- These are trigger-only functions; existing triggers do not use caller EXECUTE grants.
REVOKE EXECUTE ON FUNCTION public.records_lww(), public.touch_updated_at() FROM PUBLIC, anon, authenticated;
-- Omitted UPDATE WITH CHECK already defaults to USING in PostgreSQL; spell it out
-- so path ownership is explicit and remains visible to reviewers.
ALTER POLICY files_update_own ON storage.objects
  USING (bucket_id = 'files' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'files' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
