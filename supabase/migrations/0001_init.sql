-- MistleMatch initial schema (v1)
-- Apply in Supabase SQL editor or via Supabase migrations.

create extension if not exists pgcrypto;

-- Profiles (organizers)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);

-- Rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  slug text not null unique,
  group_name text not null,
  budget numeric(12,2) not null check (budget >= 0),
  currency text not null default 'NGN' check (currency in ('NGN','USD','GBP','EUR','CAD','GHS','ZAR')),
  exchange_date date not null,
  join_deadline date not null,
  rules text,
  organiser_participates boolean not null default false,
  blind_mode boolean not null default true,
  status text not null default 'OPEN' check (status in ('DRAFT','OPEN','LOCKED','DRAWN','COMPLETED','CANCELLED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rooms_deadline_before_exchange check (join_deadline <= exchange_date)
);

create index if not exists rooms_organiser_id_idx on public.rooms (organiser_id);

-- Participants
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text,
  department text,
  shirt_size text,
  shoe_size text,
  favourite_colours text[] not null default '{}',
  favourite_scents text[] not null default '{}',
  restrictions text,
  onboarding_status text not null default 'JOINED_MISSING_WISHLIST'
    check (onboarding_status in ('PENDING','JOINED_MISSING_WISHLIST','JOINED_READY')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, phone)
);

create index if not exists participants_room_id_idx on public.participants (room_id);

-- Wishlists
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  item_name text not null,
  item_url text,
  store_hint text,
  estimated_price numeric(12,2) check (estimated_price is null or estimated_price >= 0),
  slot_number int not null check (slot_number between 1 and 3),
  unique (participant_id, slot_number)
);

create index if not exists wishlists_participant_id_idx on public.wishlists (participant_id);

-- Exclusions (store canonical ordered pair to prevent duplicates A-B / B-A)
create table if not exists public.exclusions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  participant_a uuid not null references public.participants(id) on delete cascade,
  participant_b uuid not null references public.participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint exclusions_distinct check (participant_a <> participant_b),
  constraint exclusions_ordered check (participant_a < participant_b),
  unique (room_id, participant_a, participant_b)
);

create index if not exists exclusions_room_id_idx on public.exclusions (room_id);

-- Assignments (secret mapping)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  giver_id uuid not null references public.participants(id) on delete cascade,
  receiver_id uuid not null references public.participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint assignments_no_self check (giver_id <> receiver_id),
  unique (room_id, giver_id),
  unique (room_id, receiver_id)
);

create index if not exists assignments_room_id_idx on public.assignments (room_id);

-- Match tokens (store hash only)
create table if not exists public.match_tokens (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists match_tokens_participant_id_idx on public.match_tokens (participant_id);

-- Anonymous Q&A (v1.1)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  sender_participant_id uuid not null references public.participants(id) on delete cascade,
  question_text text not null,
  answer_text text,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists questions_assignment_id_idx on public.questions (assignment_id);

-- Audit logs (no secrets)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_room_id_created_at_idx on public.audit_logs (room_id, created_at desc);

-- RLS (baseline). Tighten in application-specific policies.
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.participants enable row level security;
alter table public.wishlists enable row level security;
alter table public.exclusions enable row level security;
alter table public.assignments enable row level security;
alter table public.match_tokens enable row level security;
alter table public.questions enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: owner only
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

-- Rooms: organiser owns room
create policy "rooms_select_own" on public.rooms for select using (auth.uid() = organiser_id);
create policy "rooms_insert_own" on public.rooms for insert with check (auth.uid() = organiser_id);
create policy "rooms_update_own" on public.rooms for update using (auth.uid() = organiser_id);
create policy "rooms_delete_own" on public.rooms for delete using (auth.uid() = organiser_id);

-- Participants/wishlists/exclusions: organiser of parent room
create policy "participants_select_room_owner" on public.participants for select
  using (exists (select 1 from public.rooms r where r.id = room_id and r.organiser_id = auth.uid()));
create policy "participants_insert_room_owner" on public.participants for insert
  with check (exists (select 1 from public.rooms r where r.id = room_id and r.organiser_id = auth.uid()));
create policy "participants_update_room_owner" on public.participants for update
  using (exists (select 1 from public.rooms r where r.id = room_id and r.organiser_id = auth.uid()));
create policy "participants_delete_room_owner" on public.participants for delete
  using (exists (select 1 from public.rooms r where r.id = room_id and r.organiser_id = auth.uid()));

create policy "wishlists_select_room_owner" on public.wishlists for select
  using (exists (
    select 1 from public.participants p join public.rooms r on r.id = p.room_id
    where p.id = participant_id and r.organiser_id = auth.uid()
  ));
create policy "wishlists_write_room_owner" on public.wishlists for all
  using (exists (
    select 1 from public.participants p join public.rooms r on r.id = p.room_id
    where p.id = participant_id and r.organiser_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.participants p join public.rooms r on r.id = p.room_id
    where p.id = participant_id and r.organiser_id = auth.uid()
  ));

create policy "exclusions_select_room_owner" on public.exclusions for select
  using (exists (select 1 from public.rooms r where r.id = room_id and r.organiser_id = auth.uid()));
create policy "exclusions_write_room_owner" on public.exclusions for all
  using (exists (select 1 from public.rooms r where r.id = room_id and r.organiser_id = auth.uid()))
  with check (exists (select 1 from public.rooms r where r.id = room_id and r.organiser_id = auth.uid()));

-- Assignments/match_tokens/questions: NO client policies (service role / server-only access).
-- This prevents blind-mode leaks. All participant reads go through token-validated server endpoints.

-- Audit logs: organiser can read own room logs
create policy "audit_logs_select_room_owner" on public.audit_logs for select
  using (exists (select 1 from public.rooms r where r.id = room_id and r.organiser_id = auth.uid()));
