-- 0010_public_join_access.sql
-- Permanent public join access for invite links (/join/[slug]) and participant claim/register flows.
-- Fixes "permission denied for table rooms" / RLS failures for unauthenticated visitors by:
-- 1) granting required schema/table/function privileges to anon/authenticated
-- 2) adding an idempotent public rooms SELECT policy for invite-slug lookups
-- 3) providing a SECURITY DEFINER helper that returns only safe public room fields
-- Safe to run after 0001-0009.

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

-- Public invite page needs to read room slug/status/deadline and show safe metadata.
-- (RLS still applies for anon/authenticated; service_role bypasses RLS.)
grant select on table public.rooms to anon, authenticated;

-- Registration/claim flows insert/read via RPCs (SECURITY DEFINER), but grant execute explicitly.
grant select, insert, update on table public.participants to anon, authenticated;
grant select, insert, update, delete on table public.wishlists to anon, authenticated;
grant select, insert, update on table public.participant_claim_tokens to anon, authenticated;

-- Match recovery uses hashed tokens; function is SECURITY DEFINER but grant execute explicitly.
grant select on table public.match_tokens to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public room lookup policy (idempotent)
-- Allows anon/authenticated to SELECT room rows by invite slug (rooms.slug).
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'rooms'
      and policyname = 'rooms_public_select_by_invite_slug'
  ) then
    create policy "rooms_public_select_by_invite_slug"
      on public.rooms
      for select
      to anon, authenticated
      using (slug is not null and length(trim(slug)) > 0);
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Safe public room lookup helper (SECURITY DEFINER)
-- Returns only fields needed by /join/[slug]. No secrets.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_room_by_slug(p_slug text)
returns table (
  id uuid,
  name text,
  group_name text,
  slug text,
  currency text,
  budget numeric(12,2),
  exchange_date date,
  join_deadline date,
  rules text,
  status text,
  organiser_participates boolean,
  blind_mode boolean
)
language sql
security definer
set search_path = public
as $$
  select
    r.id,
    r.name,
    r.group_name,
    r.slug,
    r.currency,
    r.budget,
    r.exchange_date,
    r.join_deadline,
    r.rules,
    r.status,
    r.organiser_participates,
    r.blind_mode
  from public.rooms r
  where r.slug = trim(p_slug)
  limit 1;
$$;

revoke all on function public.get_public_room_by_slug(text) from public;
grant execute on function public.get_public_room_by_slug(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Ensure join/claim/recovery RPCs are executable by public invite visitors.
-- (Functions are defined in earlier migrations; these grants are idempotent.)
-- ---------------------------------------------------------------------------
grant execute on function public.register_participant_for_room(text,text,text,text,text,text,text,text,text[],text[],text,jsonb) to anon, authenticated, service_role;
grant execute on function public.claim_participant_for_room(text,text,text,text,text,text,text,text,text[],text[],text,jsonb) to anon, authenticated, service_role;

do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'recover_match_link'
      and pg_get_function_identity_arguments(p.oid) = 'text, text, text'
  ) then
    execute 'grant execute on function public.recover_match_link(text,text,text) to anon, authenticated, service_role';
  end if;
end
$$;

-- Make PostgREST see the new function/policy/grants immediately.
notify pgrst, 'reload schema';
