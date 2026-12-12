-- CSV import + participant-claim support
-- Apply after 0001-0006.
-- Security model:
-- - Imported rows create participants with onboarding_status='PENDING' and no wishlist.
-- - PENDING participants are not draw-eligible (draw_room already requires JOINED_READY).
-- - Organizers generate a one-time claim link for a specific pending participant.
-- - The raw claim token is shown once; only SHA-256/HMAC hash is stored (like match tokens).
-- - Claim completion requires possession of the unguessable token (NOT phone knowledge alone).
-- - Claim tokens expire, are revocable, and are consumed on successful claim.

create table if not exists public.participant_claim_tokens (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists participant_claim_tokens_participant_id_idx on public.participant_claim_tokens (participant_id);
create index if not exists participant_claim_tokens_active_idx on public.participant_claim_tokens (participant_id, expires_at) where used_at is null and revoked_at is null;

alter table public.participant_claim_tokens enable row level security;
-- No client policies: server-only access.

-- Atomic claim completion for an imported/pending participant.
-- Validates token + room state, updates only the targeted participant row, replaces wishlist, marks JOINED_READY.
create or replace function public.claim_participant_for_room(
  p_room_slug text,
  p_claim_token_hash text,
  p_full_name text,
  p_phone text,
  p_email text,
  p_department text,
  p_shirt_size text,
  p_shoe_size text,
  p_favourite_colours text[],
  p_favourite_scents text[],
  p_restrictions text,
  p_wishlist jsonb
)
returns table(participant_id uuid, room_name text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token public.participant_claim_tokens%rowtype;
  v_participant public.participants%rowtype;
  v_room public.rooms%rowtype;
  v_item jsonb;
  v_index int := 0;
  v_has_item boolean := false;
  v_item_name text;
  v_item_url text;
  v_store_hint text;
  v_estimated_price numeric;
  v_phone_owner uuid;
begin
  if p_claim_token_hash is null or length(trim(p_claim_token_hash)) = 0 then
    raise exception 'INVALID_CLAIM_TOKEN';
  end if;
  if p_wishlist is null or jsonb_typeof(p_wishlist) <> 'array' or jsonb_array_length(p_wishlist) = 0 then
    raise exception 'WISHLIST_REQUIRED';
  end if;

  select * into v_token
  from public.participant_claim_tokens
  where token_hash = p_claim_token_hash
  for update;

  if not found then
    raise exception 'CLAIM_TOKEN_NOT_FOUND';
  end if;
  if v_token.revoked_at is not null then
    raise exception 'CLAIM_TOKEN_REVOKED';
  end if;
  if v_token.used_at is not null then
    raise exception 'CLAIM_TOKEN_USED';
  end if;
  if v_token.expires_at <= now() then
    raise exception 'CLAIM_TOKEN_EXPIRED';
  end if;

  select * into v_participant
  from public.participants
  where id = v_token.participant_id
  for update;

  if not found then
    raise exception 'PARTICIPANT_NOT_FOUND';
  end if;

  select * into v_room
  from public.rooms
  where id = v_participant.room_id
  for update;

  if not found or v_room.slug <> p_room_slug then
    -- Do not leak existence across rooms; token is scoped to participant/room.
    raise exception 'CLAIM_TOKEN_NOT_FOUND';
  end if;
  if v_room.status <> 'OPEN' then
    raise exception 'ROOM_CLOSED';
  end if;
  if v_room.join_deadline < current_date then
    raise exception 'DEADLINE_PASSED';
  end if;
  if v_participant.onboarding_status = 'JOINED_READY' then
    raise exception 'ALREADY_CLAIMED';
  end if;

  -- Ensure phone uniqueness within room. Allow keeping same phone; block taking another participant's phone.
  select id into v_phone_owner
  from public.participants
  where room_id = v_room.id and phone = p_phone and id <> v_participant.id
  limit 1;
  if v_phone_owner is not null then
    raise exception 'DUPLICATE_PHONE';
  end if;

  update public.participants
  set
    full_name = p_full_name,
    phone = p_phone,
    email = nullif(trim(coalesce(p_email, '')), ''),
    department = nullif(trim(coalesce(p_department, '')), ''),
    shirt_size = nullif(trim(coalesce(p_shirt_size, '')), ''),
    shoe_size = nullif(trim(coalesce(p_shoe_size, '')), ''),
    favourite_colours = coalesce(p_favourite_colours, '{}'),
    favourite_scents = coalesce(p_favourite_scents, '{}'),
    restrictions = nullif(trim(coalesce(p_restrictions, '')), ''),
    onboarding_status = 'JOINED_READY',
    updated_at = now()
  where id = v_participant.id;

  delete from public.wishlists where participant_id = v_participant.id;

  for v_item in select * from jsonb_array_elements(p_wishlist)
  loop
    v_index := v_index + 1;
    exit when v_index > 3;
    v_item_name := trim(coalesce(v_item->>'item_name', ''));
    if v_item_name = '' then
      continue;
    end if;
    v_has_item := true;
    v_item_url := nullif(trim(coalesce(v_item->>'item_url', '')), '');
    v_store_hint := nullif(trim(coalesce(v_item->>'store_hint', '')), '');
    v_estimated_price := null;
    if v_item ? 'estimated_price' and trim(coalesce(v_item->>'estimated_price', '')) <> '' then
      v_estimated_price := (v_item->>'estimated_price')::numeric;
    end if;
    insert into public.wishlists (participant_id, item_name, item_url, store_hint, estimated_price, slot_number)
    values (v_participant.id, v_item_name, v_item_url, v_store_hint, v_estimated_price, v_index);
  end loop;

  if not v_has_item then
    raise exception 'WISHLIST_REQUIRED';
  end if;

  update public.participant_claim_tokens
  set used_at = now()
  where id = v_token.id;

  -- Revoke any other outstanding tokens for this participant.
  update public.participant_claim_tokens
  set revoked_at = now()
  where participant_id = v_participant.id
    and id <> v_token.id
    and used_at is null
    and revoked_at is null;

  insert into public.audit_logs (room_id, actor_id, action, metadata)
  values (
    v_room.id,
    null,
    'PARTICIPANT_CLAIMED',
    jsonb_build_object('participant_id', v_participant.id)
  );

  return query select v_participant.id, v_room.name;
end;
$$;

revoke all on function public.claim_participant_for_room(text,text,text,text,text,text,text,text,text[],text[],text,jsonb) from public;
revoke all on function public.claim_participant_for_room(text,text,text,text,text,text,text,text,text[],text[],text,jsonb) from anon;
revoke all on function public.claim_participant_for_room(text,text,text,text,text,text,text,text,text[],text[],text,jsonb) from authenticated;
grant execute on function public.claim_participant_for_room(text,text,text,text,text,text,text,text,text[],text[],text,jsonb) to service_role;

-- Atomic CSV import: locks room, verifies owner + OPEN status, inserts pending participants.
create or replace function public.import_pending_participants(
  p_room_id uuid,
  p_organiser_id uuid,
  p_rows jsonb -- [{"full_name":"...","phone":"...","email":null,"department":null}, ...]
)
returns table(participant_id uuid, full_name text, onboarding_status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_row jsonb;
  v_name text;
  v_phone text;
  v_email text;
  v_dept text;
  v_id uuid;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'NO_ROWS';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if v_room.organiser_id <> p_organiser_id then raise exception 'FORBIDDEN'; end if;
  if v_room.status = 'DRAWN' then raise exception 'ROOM_DRAWN'; end if;
  if v_room.status <> 'OPEN' then raise exception 'ROOM_NOT_OPEN'; end if;
  if v_room.blind_mode and v_room.organiser_participates then raise exception 'BLIND_MODE_UNSUPPORTED'; end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_name := trim(coalesce(v_row->>'full_name',''));
    v_phone := trim(coalesce(v_row->>'phone',''));
    v_email := nullif(trim(coalesce(v_row->>'email','')), '');
    v_dept := nullif(trim(coalesce(v_row->>'department','')), '');
    if v_name = '' or v_phone = '' then
      raise exception 'INVALID_ROW';
    end if;

    insert into public.participants (room_id, full_name, phone, email, department, onboarding_status, favourite_colours, favourite_scents)
    values (p_room_id, v_name, v_phone, v_email, v_dept, 'PENDING', '{}', '{}')
    returning id into v_id;

    participant_id := v_id;
    full_name := v_name;
    onboarding_status := 'PENDING';
    return next;
  end loop;

  insert into public.audit_logs (room_id, actor_id, action, metadata)
  values (p_room_id, p_organiser_id, 'PARTICIPANTS_IMPORTED_CSV', jsonb_build_object('imported_count', jsonb_array_length(p_rows)));

  return;
end;
$$;

revoke all on function public.import_pending_participants(uuid,uuid,jsonb) from public;
revoke all on function public.import_pending_participants(uuid,uuid,jsonb) from anon;
revoke all on function public.import_pending_participants(uuid,uuid,jsonb) from authenticated;
grant execute on function public.import_pending_participants(uuid,uuid,jsonb) to service_role;



