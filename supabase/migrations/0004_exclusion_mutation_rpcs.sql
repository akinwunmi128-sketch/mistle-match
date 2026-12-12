-- Atomic exclusion mutations with room-state/ownership checks.
-- Prevents race between exclusion edits and draw by locking the room row in the same transaction.

create or replace function public.create_room_exclusion(
  p_room_id uuid,
  p_organiser_id uuid,
  p_participant_a uuid,
  p_participant_b uuid
)
returns table(id uuid, participant_a uuid, participant_b uuid, created_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_a uuid;
  v_b uuid;
  v_count int;
begin
  if p_participant_a is null or p_participant_b is null or p_participant_a = p_participant_b then
    raise exception 'INVALID_PARTICIPANTS';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;
  if v_room.organiser_id <> p_organiser_id then
    raise exception 'FORBIDDEN';
  end if;
  if v_room.status = 'DRAWN' then
    raise exception 'ROOM_DRAWN';
  end if;
  if v_room.status <> 'OPEN' then
    raise exception 'ROOM_NOT_OPEN';
  end if;

  select count(*) into v_count
  from public.participants p
  where p.room_id = p_room_id
    and p.id in (p_participant_a, p_participant_b);

  if v_count <> 2 then
    raise exception 'PARTICIPANTS_NOT_IN_ROOM';
  end if;

  if p_participant_a < p_participant_b then
    v_a := p_participant_a;
    v_b := p_participant_b;
  else
    v_a := p_participant_b;
    v_b := p_participant_a;
  end if;

  return query
  insert into public.exclusions (room_id, participant_a, participant_b)
  values (p_room_id, v_a, v_b)
  returning exclusions.id, exclusions.participant_a, exclusions.participant_b, exclusions.created_at;
end;
$$;

create or replace function public.delete_room_exclusion(
  p_room_id uuid,
  p_organiser_id uuid,
  p_exclusion_id uuid
)
returns table(id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;
  if v_room.organiser_id <> p_organiser_id then
    raise exception 'FORBIDDEN';
  end if;
  if v_room.status = 'DRAWN' then
    raise exception 'ROOM_DRAWN';
  end if;
  if v_room.status <> 'OPEN' then
    raise exception 'ROOM_NOT_OPEN';
  end if;

  return query
  delete from public.exclusions e
  where e.id = p_exclusion_id
    and e.room_id = p_room_id
  returning e.id;
end;
$$;

revoke all on function public.create_room_exclusion(uuid,uuid,uuid,uuid) from public;
revoke all on function public.create_room_exclusion(uuid,uuid,uuid,uuid) from anon;
revoke all on function public.create_room_exclusion(uuid,uuid,uuid,uuid) from authenticated;
grant execute on function public.create_room_exclusion(uuid,uuid,uuid,uuid) to service_role;

revoke all on function public.delete_room_exclusion(uuid,uuid,uuid) from public;
revoke all on function public.delete_room_exclusion(uuid,uuid,uuid) from anon;
revoke all on function public.delete_room_exclusion(uuid,uuid,uuid) from authenticated;
grant execute on function public.delete_room_exclusion(uuid,uuid,uuid) to service_role;
