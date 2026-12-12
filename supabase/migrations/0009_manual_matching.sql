-- 0009_manual_matching.sql
-- Manual Secret Santa draw persistence (organizer-defined pairings).
-- Apply after 0008.
-- Validates room ownership/state, participant membership/readiness, exclusion rules,
-- and a complete 1-to-1 assignment permutation. Generates/stores match token hashes
-- and locks the room atomically (same token/assignment model as auto draw).

create or replace function public.save_manual_draw_room(
  p_room_id uuid,
  p_organiser_id uuid,
  p_assignments jsonb, -- [{"giver_id":"...","receiver_id":"..."}, ...]
  p_match_tokens jsonb -- [{"participant_id":"...","token_hash":"..."}, ...]
)
returns table(room_id uuid, room_status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_participant_count int;
  v_assignment_count int;
  v_token_count int;
  v_distinct_givers int;
  v_distinct_receivers int;
  v_invalid_member_count int;
  v_self_count int;
  v_exclusion_violation_count int;
begin
  if p_assignments is null or jsonb_typeof(p_assignments) <> 'array' then
    raise exception 'INVALID_ASSIGNMENTS';
  end if;
  if p_match_tokens is null or jsonb_typeof(p_match_tokens) <> 'array' then
    raise exception 'INVALID_TOKENS';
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
    raise exception 'ALREADY_DRAWN';
  end if;

  if v_room.status not in ('OPEN', 'DRAFT') then
    raise exception 'ROOM_NOT_OPEN';
  end if;

  select count(*) into v_participant_count
  from public.participants p
  where p.room_id = p_room_id;

  if v_participant_count < 2 then
    raise exception 'INSUFFICIENT_PARTICIPANTS';
  end if;

  if exists (
    select 1
    from public.participants p
    where p.room_id = p_room_id
      and p.onboarding_status <> 'JOINED_READY'
  ) then
    raise exception 'INCOMPLETE_PARTICIPANTS';
  end if;

  create temporary table tmp_manual_draw_assignments (
    giver_id uuid not null,
    receiver_id uuid not null
  ) on commit drop;

  insert into tmp_manual_draw_assignments (giver_id, receiver_id)
  select
    (a->>'giver_id')::uuid,
    (a->>'receiver_id')::uuid
  from jsonb_array_elements(p_assignments) a;

  select count(*) into v_assignment_count from tmp_manual_draw_assignments;
  select count(distinct giver_id) into v_distinct_givers from tmp_manual_draw_assignments;
  select count(distinct receiver_id) into v_distinct_receivers from tmp_manual_draw_assignments;

  if v_assignment_count <> v_participant_count
     or v_distinct_givers <> v_participant_count
     or v_distinct_receivers <> v_participant_count then
    raise exception 'ASSIGNMENT_INCOMPLETE';
  end if;

  select count(*) into v_self_count
  from tmp_manual_draw_assignments
  where giver_id = receiver_id;
  if v_self_count > 0 then
    raise exception 'SELF_ASSIGNMENT';
  end if;

  -- All givers/receivers must be participants in this room.
  select count(*) into v_invalid_member_count
  from tmp_manual_draw_assignments t
  left join public.participants pg on pg.id = t.giver_id and pg.room_id = p_room_id
  left join public.participants pr on pr.id = t.receiver_id and pr.room_id = p_room_id
  where pg.id is null or pr.id is null;
  if v_invalid_member_count > 0 then
    raise exception 'ASSIGNMENT_MEMBER_INVALID';
  end if;

  -- No exclusion violations.
  select count(*) into v_exclusion_violation_count
  from tmp_manual_draw_assignments t
  join public.exclusions e
    on e.room_id = p_room_id
   and (
      (e.participant_a = t.giver_id and e.participant_b = t.receiver_id)
      or (e.participant_a = t.receiver_id and e.participant_b = t.giver_id)
   );
  if v_exclusion_violation_count > 0 then
    raise exception 'EXCLUSION_VIOLATION';
  end if;

  -- Validate tokens cover exactly room participants.
  create temporary table tmp_manual_draw_tokens (
    participant_id uuid not null,
    token_hash text not null
  ) on commit drop;

  insert into tmp_manual_draw_tokens (participant_id, token_hash)
  select
    (t->>'participant_id')::uuid,
    (t->>'token_hash')::text
  from jsonb_array_elements(p_match_tokens) t;

  select count(*) into v_token_count from tmp_manual_draw_tokens;
  if v_token_count <> v_participant_count
     or exists (select 1 from tmp_manual_draw_tokens where token_hash is null or trim(token_hash) = '')
     or exists (
        select 1 from tmp_manual_draw_tokens dt
        left join public.participants p on p.id = dt.participant_id and p.room_id = p_room_id
        where p.id is null
     )
     or (select count(distinct participant_id) from tmp_manual_draw_tokens) <> v_participant_count then
    raise exception 'INVALID_TOKENS';
  end if;

  insert into public.assignments (room_id, giver_id, receiver_id)
  select p_room_id, giver_id, receiver_id
  from tmp_manual_draw_assignments;

  insert into public.match_tokens (participant_id, token_hash)
  select participant_id, token_hash
  from tmp_manual_draw_tokens;

  update public.rooms
  set status = 'DRAWN', updated_at = now()
  where id = p_room_id;

  insert into public.audit_logs (room_id, actor_id, action, metadata)
  values (
    p_room_id,
    p_organiser_id,
    'MANUAL_DRAW_EXECUTED',
    jsonb_build_object('participant_count', v_participant_count, 'mode', 'manual')
  );

  return query select p_room_id, 'DRAWN'::text;
end;
$$;

revoke all on function public.save_manual_draw_room(uuid,uuid,jsonb,jsonb) from public;
revoke all on function public.save_manual_draw_room(uuid,uuid,jsonb,jsonb) from anon;
revoke all on function public.save_manual_draw_room(uuid,uuid,jsonb,jsonb) from authenticated;
grant execute on function public.save_manual_draw_room(uuid,uuid,jsonb,jsonb) to service_role;

