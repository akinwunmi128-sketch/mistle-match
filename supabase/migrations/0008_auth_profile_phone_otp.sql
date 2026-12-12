-- 0008_auth_profile_phone_otp.sql
-- Profile compatibility update (safe to keep).
-- Adds optional phone column on profiles (harmless legacy/compatibility field).
-- Run after 0007 in Supabase SQL Editor.

alter table public.profiles
  add column if not exists phone text;

-- Optional index for lookups by phone (not required by auth, but harmless)
create index if not exists profiles_phone_idx on public.profiles (phone);

-- Keep existing RLS policies (owner-only). No policy changes required.
-- NOTE: Organizer sign-in uses Google OAuth only.
-- Enable the Google provider in Supabase Auth and configure redirect URLs.
