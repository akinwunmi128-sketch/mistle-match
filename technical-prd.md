# Technical Product Requirements Document (Technical PRD)

## Automated Secret Santa & Wishlist Matcher

**Version:** 1.0 (Technical)  
**Date:** 2026-12-04  
**Source:** `secret-santa-prd.md` (Product PRD v1.0)  
**Status:** Draft for implementation planning

---

## 1. Purpose

This document translates the product PRD into an implementation-ready technical specification. It defines system architecture, data model, access control, API contracts, matching behavior, security controls, and delivery milestones for a free Secret Santa web application.

### 1.1 Technical Goals

- Deliver a secure, mobile-first web app for organizing Secret Santa exchanges.
- Support organizer-authenticated management and zero-login participant flows.
- Guarantee correct, private, constraint-aware matching.
- Operate sustainably on low-cost/free-tier infrastructure.
- Keep all features free to end users (no payments, no paywalls).

### 1.2 Non-Goals (v1)

- Payments, subscriptions, or premium gating.
- Native mobile apps.
- Automated WhatsApp/SMS messaging.
- Image uploads/media storage.
- Marketplace/gift purchasing integrations.
- Real-time collaborative editing beyond standard data refresh.

---

## 2. System Overview

### 2.1 Architecture

**Pattern:** Monolithic web application (Next.js App Router) + managed Postgres (Supabase).

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui | Landing, dashboard, join/match UI, forms |
| Backend | Next.js Route Handlers / Server Actions (Node runtime) | Validation, authz, business logic, matching, token handling |
| Database | Supabase PostgreSQL | Persistent data, constraints, RLS, transactions |
| Auth (organizers only) | Supabase Auth (Google OAuth + Email OTP) | Organizer identity/session |
| Hosting | Vercel | App hosting, serverless execution, env management |
| Email (optional) | Resend | Optional fallback notifications only |

### 2.2 Key Architectural Decisions

1. **Organizers are authenticated; participants are not.** Participants access data only via validated invitation slugs and match tokens through server-side endpoints.
2. **Service-role Supabase key is server-only.** Used only in trusted server code for privileged operations that cannot be safely exposed to anon clients (e.g., token-based participant reads/writes, draw transaction orchestration).
3. **Assignments are private by design.** Blind mode is enforced by server authorization and RLS/policy boundaries, not UI hiding.
4. **No automatic message delivery claims.** WhatsApp actions generate prefilled links; delivery is manual by the organizer/participant.
5. **Text-only wishlists.** No file storage; only URLs/text/numeric estimates.

### 2.3 Runtime/Environment

- Node.js LTS (Vercel-supported).
- Next.js App Router with TypeScript strict mode.
- Server-only secrets in Vercel/Supabase env vars.
- Single production environment + optional preview environments (preview uses separate Supabase project or isolated schema).

---

## 3. Application Modules and Routes

### 3.1 Public (Tier 1)

| Route | Purpose | Rendering |
|---|---|---|
| `/` | Landing page + CTA | Static/ISR |
| `/how-it-works` (optional anchor/section) | Product explanation | Static |
| `/privacy` | Privacy/retention notice | Static |
| `/terms` (optional) | Basic terms | Static |

### 3.2 Organizer Portal (Tier 2, authenticated)

| Route | Purpose |
|---|---|
| `/login` | Organizer sign-in (Google OAuth / Email OTP) |
| `/auth/callback` | Supabase auth callback |
| `/dashboard` | Overview metrics |
| `/dashboard/rooms` | Room list |
| `/dashboard/rooms/new` | Create room |
| `/dashboard/rooms/[roomId]` | Room detail/status |
| `/dashboard/rooms/[roomId]/participants` | Participant tracker, reminders, CSV import/export |
| `/dashboard/rooms/[roomId]/exclusions` | Exclusion management |
| `/dashboard/rooms/[roomId]/settings` | Room settings, draw/redraw controls |

### 3.3 Participant Experience (Tier 3, token/slug-based)

| Route | Purpose |
|---|---|
| `/join/[slug]` | Public room info + registration form |
| `/join/[slug]/success` (or inline state) | Registration confirmation |
| `/match/[token]` | Private assignment view (recipient + wishlist) |
| `/match/[token]/questions` | Anonymous Q&A (v1.1 or included if ready) |

---

## 4. Data Model (Supabase PostgreSQL)

### 4.1 Conventions

- Primary keys: `uuid` (`gen_random_uuid()`).
- Timestamps: `timestamptz` default `now()`.
- Use enums (or constrained text/checks) for statuses.
- Store phone numbers normalized to E.164-like format (e.g., `+234...`).
- Store only hashes for secrets (`match_tokens.token_hash`, optional invitation code hash).
- Soft-revocation via `revoked_at`/status where needed; hard-delete only for explicit room deletion/retention jobs.

### 4.2 Tables

#### `profiles`
- `id uuid PK` (references `auth.users.id`)
- `full_name text`
- `email text`
- `created_at timestamptz not null default now()`

#### `rooms`
- `id uuid PK`
- `organiser_id uuid not null FK -> profiles.id`
- `name text not null`
- `slug text not null unique`
- `group_name text not null`
- `budget numeric(12,2) not null check (budget >= 0)`
- `currency text not null default 'NGN'` (allowed: NGN, USD, GBP, EUR, CAD, GHS, ZAR)
- `exchange_date date not null`
- `join_deadline date not null`
- `rules text`
- `organiser_participates boolean not null default false`
- `blind_mode boolean not null default true`
- `status text not null default 'DRAFT'` (`DRAFT|OPEN|LOCKED|DRAWN|COMPLETED|CANCELLED`)
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`
- Constraint: `join_deadline <= exchange_date`

#### `participants`
- `id uuid PK`
- `room_id uuid not null FK -> rooms.id on delete cascade`
- `full_name text not null`
- `phone text not null` (normalized)
- `email text`
- `department text`
- `shirt_size text`
- `shoe_size text`
- `favourite_colours text[] not null default '{}'`
- `favourite_scents text[] not null default '{}'`
- `restrictions text`
- `onboarding_status text not null default 'JOINED_MISSING_WISHLIST'` (`PENDING|JOINED_MISSING_WISHLIST|JOINED_READY`)
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`
- Unique: `(room_id, phone)`

#### `wishlists`
- `id uuid PK`
- `participant_id uuid not null FK -> participants.id on delete cascade`
- `item_name text not null`
- `item_url text`
- `store_hint text`
- `estimated_price numeric(12,2) check (estimated_price is null or estimated_price >= 0)`
- `slot_number int not null check (slot_number between 1 and 3)`
- Unique: `(participant_id, slot_number)`

#### `exclusions`
- `id uuid PK`
- `room_id uuid not null FK -> rooms.id on delete cascade`
- `participant_a uuid not null FK -> participants.id on delete cascade`
- `participant_b uuid not null FK -> participants.id on delete cascade`
- `created_at timestamptz not null default now()`
- Constraints:
  - `participant_a <> participant_b`
  - Unique normalized pair per room (enforce via canonical ordering trigger or check: store least UUID as `participant_a`)
  - both participants must belong to same room (enforced in server logic; optionally via trigger)

#### `assignments`
- `id uuid PK`
- `room_id uuid not null FK -> rooms.id on delete cascade`
- `giver_id uuid not null FK -> participants.id on delete cascade`
- `receiver_id uuid not null FK -> participants.id on delete cascade`
- `created_at timestamptz not null default now()`
- Constraints:
  - `giver_id <> receiver_id`
  - Unique `(room_id, giver_id)`
  - Unique `(room_id, receiver_id)`

#### `match_tokens`
- `id uuid PK`
- `participant_id uuid not null FK -> participants.id on delete cascade`
- `token_hash text not null unique`
- `expires_at timestamptz` (nullable; policy-defined)
- `revoked_at timestamptz`
- `created_at timestamptz not null default now()`
- Index/lookup by `token_hash`; only non-revoked, non-expired tokens valid.

#### `questions` (v1.1, schema can exist early)
- `id uuid PK`
- `assignment_id uuid not null FK -> assignments.id on delete cascade`
- `sender_participant_id uuid not null FK -> participants.id` (internal only; never exposed to recipient)
- `question_text text not null`
- `answer_text text`
- `answered_at timestamptz`
- `created_at timestamptz not null default now()`

#### `invitations` (optional/lightweight)
- `id uuid PK`
- `room_id uuid not null FK -> rooms.id on delete cascade`
- `invitation_code_hash text` (optional if slug-only access used)
- `created_at timestamptz not null default now()`
- `expires_at timestamptz`

#### `audit_logs`
- `id uuid PK`
- `room_id uuid not null FK -> rooms.id on delete cascade`
- `actor_id uuid` (FK -> profiles.id, nullable for system actions)
- `action text not null` (e.g., `ROOM_CREATED`, `DRAW_EXECUTED`, `DRAW_FAILED`, `TOKEN_REGENERATED`, `ROOM_CANCELLED`)
- `metadata jsonb not null default '{}'::jsonb` (no secrets, no assignment mappings, no raw tokens)
- `created_at timestamptz not null default now()`

### 4.3 Indexes

- `rooms(organiser_id)`
- `rooms(slug)` unique
- `participants(room_id)`
- `participants(room_id, phone)` unique
- `wishlists(participant_id)`
- `exclusions(room_id)`
- `assignments(room_id)`
- `assignments(giver_id)` / unique composite as above
- `match_tokens(token_hash)` unique
- `match_tokens(participant_id, revoked_at)`
- `questions(assignment_id)`
- `audit_logs(room_id, created_at desc)`

### 4.4 Data Integrity Rules

- Draw generation and persistence run in a single DB transaction.
- On successful draw: insert assignments, generate token hashes, set room status to `DRAWN`, write audit log.
- On any failure: rollback all changes.
- Exclusion pair canonicalization prevents A-B/B-A duplicates.
- Room state machine guards:
  - Join allowed only when room is `OPEN` (or `DRAFT` if product chooses to auto-open; pick one) and before deadline.
  - Draw allowed only when room is `OPEN/LOCKED` and not already `DRAWN`.
  - Redraw only via explicit admin action; revokes prior tokens.

---

## 5. Access Control and Security

### 5.1 Identity & Session Model

- **Organizers:** Supabase Auth session (cookie-based via SSR helpers). Access to `/dashboard/*`.
- **Participants:** no Supabase auth. Access granted by:
  - Room slug for join page/registration endpoint (public but validated and rate-limited).
  - Match token for assignment endpoints (high-entropy secret, validated server-side).

### 5.2 Authorization Rules

#### Organizer
- Can CRUD only rooms they own (`rooms.organiser_id = auth.uid()`).
- Can view/manage participants/exclusions for own rooms.
- Can execute draw/redraw for own rooms.
- Cannot read assignment mappings for own room when `blind_mode = true` and organizer participates (enforced server-side; also avoid exposing via RLS/selects).

#### Participant (via server endpoints)
- Can register only for target room by slug when room accepts joins.
- Can read only their own assignment/wishlist bundle resolved from valid match token.
- Can submit/answer questions only for assignment linked to valid token and role (giver asks, receiver answers).

### 5.3 RLS Strategy

RLS enabled on all tables. Principle: **deny by default**.

- `profiles`: user can select/update own row.
- `rooms`: organizer can select/insert/update/delete own rooms.
- `participants`, `wishlists`, `exclusions`: organizer can manage rows for rooms they own.
- `assignments`: **no direct organizer select in blind mode**. Only service-role/server-controlled access for draw creation and token-resolved participant views. (Implementation option: no client-facing select policy; all reads via server route using service role after explicit checks.)
- `match_tokens`: no client access; server-only (service role).
- `questions`: no direct client access; server-only via token-validated endpoints.
- `audit_logs`: organizer can select logs for own rooms (metadata sanitized).

**Note:** Because participants are unauthenticated, participant-facing operations should use server handlers with service-role client after validating slug/token and room state. Do not rely on anon RLS for secret-bearing reads.

### 5.4 Token Design

- **Match token:** 32 bytes (256-bit) cryptographically random, base64url-encoded. Sent once in URL.
- **Storage:** store only `SHA-256(token)` (or HMAC-SHA-256 with server secret) as `token_hash`.
- **Validation:** hash incoming token, lookup active token, confirm not revoked/expired, load participant/room/assignment.
- **Revocation/regeneration:** on redraw or lost-link recovery, revoke old token (`revoked_at=now()`), issue new token.
- **No sequential IDs in URLs.** No assignment IDs exposed.

### 5.5 Input Validation & Abuse Controls

- Schema validation with Zod on all server inputs.
- Phone normalization/validation (Nigerian-first; accept international E.164).
- URL validation for wishlist links (`https` only).
- Payload size limits; trim/max lengths for text fields.
- Rate limiting (middleware/route-level; e.g., Upstash Redis or Vercel KV if available, otherwise in-memory best-effort + Supabase-backed counters for critical paths):
  - Room creation: 10/organizer/hour
  - Join attempts: 10/IP/10 min
  - Registration: 5/IP/10 min
  - Match token access: 30/IP/min
  - Question submissions: 5/participant/hour
  - Draw attempts: 3/room/10 min
- Honeypot field on join form; progressive CAPTCHA only on abuse signals.
- Basic audit logging for security-relevant events.

### 5.6 Privacy & Retention

- Collect minimum PII (name, phone, optional email/department/preferences).
- No secrets/tokens/assignment mappings in logs.
- Room deletion removes associated data (cascade).
- Retention job (scheduled/manual) to delete/anonymize completed rooms after configured period (default proposal: 180 days, configurable).
- Public privacy notice describing data use and retention.

---

## 6. Matching Engine

### 6.1 Requirements

- No self-assignments.
- Respect all exclusion pairs.
- Every participant gives exactly one and receives exactly one.
- Complete assignment across all eligible participants.
- Deterministic validation; randomized fair selection.
- Server-side only; transactional persistence.

### 6.2 Algorithm

**Recommended:** constrained perfect matching on bipartite graph.

1. Load participants for room (locked scope) and exclusions.
2. Validate preconditions:
   - participant count >= 2
   - room in drawable state
   - no duplicate/invalid participant records
3. Build allowed options for each giver: all participants except self and excluded.
4. Fail fast if any giver has zero options.
5. Randomize option order using `crypto.getRandomValues`/`crypto.randomInt`.
6. Find perfect matching:
   - Primary: Hopcroft-Karp / augmenting-path bipartite matching implementation (or backtracking with MRV heuristic for small n; typical n is small).
   - For expected sizes (<200), backtracking with forward-checking is acceptable and simpler; must include timeout/guard.
7. Validate result (self, exclusions, uniqueness, completeness).
8. Persist atomically:
   - create assignments
   - create match token hashes (return raw tokens to server response for organizer distribution)
   - update room status to `DRAWN` (and/or `LOCKED` before)
   - write audit log
9. Return success payload (no assignment mapping if blind organizer-participant mode; provide per-participant delivery links through secure organizer-only channel).

### 6.3 Failure Handling

- If no perfect matching: return 409 with code `NO_VALID_MATCH` and human-readable message.
- If room already drawn: 409 `ALREADY_DRAWN`.
- If insufficient participants: 400 `INSUFFICIENT_PARTICIPANTS`.
- On DB/transaction error: rollback, 500 `DRAW_FAILED` (no partial writes).

### 6.4 Redraw (v1.1/admin action)

- Explicit confirmation required (`confirmRoomName` or typed confirmation).
- Transaction:
  - revoke active match tokens for room participants
  - delete/archive previous assignments (archive table optional; or delete with audit summary)
  - generate new assignments/tokens
  - audit `DRAW_REDRAWN`
- Previous links immediately invalid.

---

## 7. API / Server Interface

Use Next.js Route Handlers (`app/api/...`) for externalizable endpoints; server actions acceptable for internal form mutations. All responses JSON. Validate auth/token/rate limits per request.

### 7.1 Endpoints (proposed)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/rooms` | Organizer session | Create room |
| GET | `/api/rooms` | Organizer session | List owned rooms |
| GET | `/api/rooms/:id` | Organizer session | Room details |
| PATCH | `/api/rooms/:id` | Organizer session | Update settings (state-limited) |
| GET | `/api/rooms/:id/participants` | Organizer session | List participants/status |
| POST | `/api/rooms/:id/exclusions` | Organizer session | Add exclusion |
| DELETE | `/api/rooms/:id/exclusions/:exclusionId` | Organizer session | Remove exclusion |
| POST | `/api/rooms/:id/draw` | Organizer session | Execute draw |
| POST | `/api/rooms/:id/redraw` | Organizer session | Authorized redraw |
| POST | `/api/rooms/:id/recover-link` | Organizer session | Regenerate participant match token |
| GET | `/api/rooms/:id/export` | Organizer session | CSV export (no assignments) |
| POST | `/api/rooms/:id/import` | Organizer session | CSV import preview/commit |
| GET | `/api/join/:slug` | Public | Public room info |
| POST | `/api/join/:slug` | Public (rate-limited) | Register participant + wishlist |
| GET | `/api/match/:token` | Match token | Get assignment view |
| POST | `/api/match/:token/questions` | Match token | Ask anonymous question |
| POST | `/api/match/:token/answers` | Match token | Answer question |

### 7.2 Response/Error Conventions

- Success: `{ data: ..., meta?: ... }`
- Error: `{ error: { code: string, message: string, details?: any } }`
- Never return: raw tokens (except initial generation to authorized organizer response over HTTPS), token hashes, service keys, other participants' assignments.

### 7.3 Example: Draw Response (blind organizer-participant)

```json
{
  "data": {
    "roomId": "uuid",
    "status": "DRAWN",
    "participantLinks": [
      { "participantId": "uuid", "name": "Ada", "matchUrl": "https://.../match/<token>" }
    ]
  }
}
```

If organizer is a participant in blind mode, the UI shows distribution links but does not show giver->receiver mapping. (Link handling must still avoid exposing mapping in organizer-facing pages; organizer distributes individual links.)

---

## 8. Core User Flows (Technical)

### 8.1 Organizer Auth
1. User signs in with Google OAuth or Email OTP code (Supabase Auth).
2. Callback exchanges code for session.
3. Upsert `profiles` row.
4. Redirect to `/dashboard`.

### 8.2 Room Creation
1. Authenticated POST with validated payload.
2. Generate unique slug (slugify name + short random suffix; ensure uniqueness).
3. Insert room (`status=OPEN` or `DRAFT` then open).
4. Return room + invite URL.

### 8.3 Participant Join
1. GET join page by slug (public room fields only).
2. POST registration: validate, normalize phone, upsert participant rules (reject duplicate phone in room), save wishlist slots.
3. Compute onboarding status (`JOINED_READY` if >=1 valid wishlist item and required fields present).
4. Return confirmation.

### 8.4 Draw & Distribution
1. Organizer triggers draw.
2. Server validates permissions/state.
3. Matching engine computes assignment.
4. Transaction persists assignments + tokens + status.
5. Organizer sees per-participant private links to copy/share via WhatsApp.
6. Participant opens `/match/[token]` to view recipient details.

### 8.5 Lost Link Recovery
1. Participant contacts organizer out-of-band.
2. Organizer selects participant and clicks "Regenerate link".
3. Server revokes old tokens for participant and creates new token.
4. New link shown to organizer for sharing. No assignment revealed.

---

## 9. Frontend Technical Requirements

- Next.js App Router, server components by default; client components for interactive forms/tables.
- Form handling: React Hook Form + Zod resolver (or equivalent).
- Data fetching/mutations: server actions or fetch to route handlers; optimistic UI only for non-critical states.
- Mobile-first layouts; sticky primary actions on small screens.
- Accessible components via shadcn/ui/Radix primitives.
- Loading/empty/error states for all major views.
- Copy-to-clipboard and WhatsApp deep-link utilities:
  - `https://wa.me/<e164WithoutPlus>?text=<encoded>`
  - Fallback: copy link button.

---

## 10. Observability, Logging, and Operations

- Structured server logs (request id, room id, action, outcome, latency). No PII/secrets.
- Audit log table for business-critical actions.
- Error tracking (Sentry optional/free tier) for server/client exceptions.
- Basic health checks: DB connectivity and auth callback smoke test.
- Monitor Supabase/Vercel usage quotas.

---

## 11. Testing Strategy

### 11.1 Automated Tests

- **Unit tests (Vitest):**
  - phone normalization
  - slug generation
  - exclusion canonicalization
  - matching engine (valid, impossible, odd counts, exclusions, self-match prevention)
  - token generation/hashing/validation
- **Integration tests:**
  - draw transaction atomicity (simulate failure)
  - join flow duplicate phone/deadline enforcement
  - token revocation/recovery
- **E2E tests (Playwright):**
  - organizer sign-in -> create room -> share link
  - participant join -> wishlist submit
  - draw -> participant opens match link
  - invalid/expired token denied

### 11.2 Security Tests

- RLS policy tests (organizer cannot read other rooms; blind mode blocks assignment reads).
- Authorization tests for every sensitive endpoint.
- IDOR tests on room/participant/token resources.
- Rate-limit behavior tests.
- XSS/input sanitization checks for user-provided text.

### 11.3 Release Checklist (MVP)

- All acceptance criteria in source PRD section 14 pass.
- Draw correctness verified on randomized test suites.
- No secret leakage in network responses, logs, or client bundles.
- Production env vars configured; service role not exposed.

---

## 12. Deployment & Configuration

### 12.1 Environment Variables

```env
# Public
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_APP_URL=

# Server-only
SUPABASE_SERVICE_ROLE_KEY=
MATCH_TOKEN_SECRET=            # used if HMAC token hashing chosen
RESEND_API_KEY=                # optional
RATE_LIMIT_REDIS_URL=          # optional
RATE_LIMIT_REDIS_TOKEN=        # optional
```

### 12.2 Deployment Steps

1. Create Supabase project; apply migrations.
2. Configure Supabase Auth providers (Google OAuth, Email OTP) and redirect URLs.
3. Deploy Next.js app to Vercel.
4. Set env vars in Vercel (server-only secrets not prefixed with `NEXT_PUBLIC`).
5. Run smoke tests: auth, room create, join, draw, match token access.
6. Enable error monitoring and log review.

### 12.3 Migrations

- Use Supabase SQL migrations (versioned in repo).
- Include constraints/indexes/RLS policies in migrations.
- Separate seed script for local/dev only (no real PII).

---

## 13. Delivery Plan

### Phase 1: 48-Hour Core MVP (engineering-critical path)

1. **Foundation:** Next.js + TS + Tailwind + shadcn + Supabase client setup.
2. **DB/Auth:** profiles/rooms/participants/wishlists migrations + organizer auth.
3. **Room flow:** create/list room, slug generation, invitation page.
4. **Join flow:** registration + wishlist + validation.
5. **Matching:** exclusions + draw engine + transactional persistence + match tokens.
6. **Match page:** token-validated recipient view + WhatsApp copy/share.
7. **Hardening:** RLS/authz checks, basic rate limits, tests, deploy.

### Phase 2: v1.1

- Live onboarding tracker refinements and reminders.
- Advanced exclusion UX and diagnostics.
- Anonymous Q&A.
- CSV import/export.
- Redraw + token recovery workflows.
- Audit/history and QR invites.

---

## 14. Risks and Open Decisions

| Risk/Decision | Impact | Recommendation |
|---|---|---|
| Blind-mode organizer distribution reveals links they could open | Privacy perception | Default to non-participating admin for full visibility; if organizer participates in blind mode, generate links but clearly warn organizer not to open others' links. Strongest option: send links via participant-owned recovery channel later (v1.1) or require organizer non-participation for self-serve distribution. |
| Free-tier rate limiting infrastructure | Abuse control | Start with lightweight in-app limits + Vercel/Supabase safeguards; add Upstash/Vercel KV when available. |
| Token in URL leakage (browser history/referrers) | Secret exposure | Use high-entropy tokens, noindex pages, `Referrer-Policy: no-referrer`, short/optional expiry, revocation on recovery. |
| Draw correctness under complex exclusions | Broken exchange | Use tested matching algorithm + exhaustive unit/property tests. |
| Phone normalization edge cases | Duplicate/missed matches | Use libphonenumber-based validation; store E.164; display local format. |
| Email dependency | Cost/complexity | Keep email optional; WhatsApp/copy-link as primary. |

---

## 15. Technical Acceptance Criteria

- Organizer can authenticate and manage only owned rooms.
- Participant can join via slug without account and submit wishlist.
- Draw produces valid complete assignment respecting exclusions and no-self rule.
- Match token reveals only authorized recipient data.
- Blind mode prevents assignment-map exposure through API/DB access patterns.
- Draw/redraw/token regeneration are atomic and auditable.
- Rate limits and input validation active on public endpoints.
- No secrets/service-role keys in client bundle.
- Mobile-responsive UI for landing, dashboard, join, and match pages.

---

## 16. Implementation Notes (Recommended Repo Structure)

```text
app/
  (public)/page.tsx
  join/[slug]/page.tsx
  match/[token]/page.tsx
  dashboard/...
  api/...
components/
lib/
  supabase/{server,client,admin}.ts
  auth/
  matching/
  tokens/
  validation/
  rate-limit/
  whatsapp/
supabase/
  migrations/
tests/
  unit/
  integration/
  e2e/
```

This structure keeps security-sensitive logic (`matching`, `tokens`, `admin` Supabase client) isolated and testable.