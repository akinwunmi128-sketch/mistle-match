-- Atomic participant onboarding: inserts participant + wishlist items in one transaction.
-- Called from server-only API route (service-role client) after input validation.

create or replace function public.register_participant_for_room(
  p_room_slug text,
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
  v_room public.rooms%rowtype;
  v_participant_id uuid;
  v_item jsonb;
  v_index int := 0;
  v_has_item boolean := false;
  v_item_name text;
  v_item_url text;
  v_store_hint text;
  v_estimated_price numeric;
begin
  if p_wishlist is null or jsonb_typeof(p_wishlist) <> 'array' or jsonb_array_length(p_wishlist) = 0 then
    raise exception 'WISHLIST_REQUIRED';
  end if;

  select * into v_room
  from public.rooms
  where slug = p_room_slug
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.status <> 'OPEN' then
    raise exception 'ROOM_CLOSED';
  end if;

  if v_room.join_deadline < current_date then
    raise exception 'DEADLINE_PASSED';
  end if;

  insert into public.participants (
    room_id,
    full_name,
    phone,
    email,
    department,
    shirt_size,
    shoe_size,
    favourite_colours,
    favourite_scents,
    restrictions,
    onboarding_status
  ) values (
    v_room.id,
    p_full_name,
    p_phone,
    nullif(trim(coalesce(p_email, '')), ''),
    nullif(trim(coalesce(p_department, '')), ''),
    nullif(trim(coalesce(p_shirt_size, '')), ''),
    nullif(trim(coalesce(p_shoe_size, '')), ''),
    coalesce(p_favourite_colours, '{}'),
    coalesce(p_favourite_scents, '{}'),
    nullif(trim(coalesce(p_restrictions, '')), ''),
    'JOINED_READY'
  )
  returning id into v_participant_id;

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

    insert into public.wishlists (
      participant_id,
      item_name,
      item_url,
      store_hint,
      estimated_price,
      slot_number
    ) values (
      v_participant_id,
      v_item_name,
      v_item_url,
      v_store_hint,
      v_estimated_price,
      v_index
    );
  end loop;

  if not v_has_item then
    raise exception 'WISHLIST_REQUIRED';
  end if;

  return query select v_participant_id, v_room.name;
end;
$$;

revoke all on function public.register_participant_for_room(text,text,text,text,text,text,text,text[],text[],text,jsonb) from public;
revoke all on function public.register_participant_for_room(text,text,text,text,text,text,text,text[],text[],text,jsonb) from anon;
revoke all on function public.register_participant_for_room(text,text,text,text,text,text,text,text[],text[],text,jsonb) from authenticated;
grant execute on function public.register_participant_for_room(text,text,text,text,text,text,text,text[],text[],text,jsonb) to service_role;
