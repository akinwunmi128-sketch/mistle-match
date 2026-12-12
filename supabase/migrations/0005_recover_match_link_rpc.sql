-- Atomic match-link recovery.
-- Revokes a participant's active match tokens and inserts a replacement token hash.
-- Caller must generate token and hash server-side; only hash is stored.

create or replace function public.recover_match_link(
  p_room_id uuid,
  p_organiser_id uuid,
  p_participant_id uuid,
  p_token_hash text
)
returns table(participant_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_participant public.participants%rowtype;
begin
  if p_token_hash is null or length(trim(p_token_hash)) = 0 then
    raise exception 'INVALID_TOKEN_HASH';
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
  if v_room.status <> 'DRAWN' then
    raise exception 'DRAW_NOT_COMPLETED';
  end if;

  select * into v_participant
  from public.participants
  where id = p_participant_id
    and room_id = p_room_id
  for update;

  if not found then
    raise exception 'PARTICIPANT_NOT_IN_ROOM';
  end if;

  -- Ensure an assignment exists for this participant (draw completed for them).
  if not exists (
    select 1 from public.assignments a
    where a.room_id = p_room_id and a.giver_id = p_participant_id
  ) then
    raise exception 'ASSIGNMENT_NOT_FOUND';
  end if;

  -- Revoke previous active tokens for this participant only.
  update public.match_tokens
  set revoked_at = now()
  where match_tokens.participant_id = p_participant_id
    and revoked_at is null;

  insert into public.match_tokens (participant_id, token_hash)
  values (p_participant_id, p_token_hash);

  insert into public.audit_logs (room_id, actor_id, action, metadata)
  values (
    p_room_id,
    p_organiser_id,
    'MATCH_LINK_RECOVERED',
    jsonb_build_object('participant_id', p_participant_id)
  );

  return query select p_participant_id;
end;
$$;

revoke all on function public.recover_match_link(uuid,uuid,uuid,text) from public;
revoke all on function public.recover_match_link(uuid,uuid,uuid,text) from anon;
revoke all on function public.recover_match_link(uuid,uuid,uuid,text) from authenticated;
grant execute on function public.recover_match_link(uuid,uuid,uuid,text) to service_role;
