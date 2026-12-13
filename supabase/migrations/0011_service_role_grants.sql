-- 0011_service_role_grants.sql
-- Apply after 0001-0010.
--
-- Root cause of "permission denied for table match_tokens" (SQLSTATE 42501):
-- the public tables were created without privileges for the service_role, so
-- server-only admin lookups (match_tokens, assignments, rooms, participants,
-- wishlists, questions, ...) failed even though the request used the service
-- role key. service_role bypasses RLS, but it still needs table privileges.
--
-- service_role is used only by trusted server code (never the browser), so it
-- is safe to grant it full DML on app tables. Apply this once in the Supabase
-- SQL editor (or via Supabase CLI migrations).

grant usage on schema public to service_role;

-- Existing tables (covers all current app tables).
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Future tables/sequences/functions created by the migration owner.
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to service_role;
alter default privileges in schema public
  grant execute on functions to service_role;

-- Security tightening: match token hashes are server-only. 0010 granted SELECT
-- to anon/authenticated unnecessarily — token validation and recovery use
-- SECURITY DEFINER RPCs or the service-role client, never direct client reads.
revoke select on table public.match_tokens from anon, authenticated;

-- Make PostgREST pick up the privilege changes immediately.
notify pgrst, 'reload schema';
