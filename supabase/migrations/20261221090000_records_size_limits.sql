-- SEC-04: حدود حجم لصفوف المزامنة (تُطبق يدويًا على Supabase؛ لا تُغيّر البيانات الحالية)
alter table public.records
  add constraint records_module_len check (char_length(module) <= 64),
  add constraint records_key_len check (char_length(key) <= 256),
  add constraint records_payload_size check (payload is null or pg_column_size(payload) <= 1048576);
alter table public.profiles
  add constraint profiles_display_name_len check (display_name is null or char_length(display_name) <= 200);
