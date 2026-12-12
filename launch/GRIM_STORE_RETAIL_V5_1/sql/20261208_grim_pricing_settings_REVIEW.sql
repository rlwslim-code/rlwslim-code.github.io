-- GRIM PRICEBOOK — OPTIONAL, ADDITIVE SCHEMA PREFLIGHT
-- Review manually in the appropriate Supabase project BEFORE enabling the admin pricebook.
-- Use an ISOLATED Preview Supabase project for initial tests.
-- Existing grim_settings data and existing products/orders are NOT modified.
create table if not exists public.grim_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
-- Keep wholesale/admin-only settings inaccessible to browser database roles.
alter table public.grim_settings enable row level security;
revoke all on public.grim_settings from anon, authenticated;
grant select, insert, update on public.grim_settings to service_role;
-- Review existing policies/grants before applying to an existing table.
-- Do not run this file against a production project without reviewing the current schema.
