# MistleMatch

Free Secret Santa & Wishlist Matcher (Next.js + Supabase).

This repo is scaffolded from:
- `secret-santa-prd.md` (product PRD)
- `technical-prd.md` (technical PRD)

## Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Supabase (Postgres, Auth, RLS)
- Vercel (hosting target)

## What is scaffolded

- Landing page and core routes (`/login`, `/dashboard`, `/dashboard/rooms/new`, `/join/[slug]`, `/match/[token]`)
- API route stubs for rooms, join, match, and draw
- Supabase client helpers (`lib/supabase/*`)
- Zod validation schemas
- Match token generation/hashing utility
- WhatsApp deep-link helpers
- Constrained Secret Santa matching engine (`lib/matching/draw.ts`)
- Initial Supabase SQL migration (`supabase/migrations/0001_init.sql`)
- Basic unit tests for matching

## Setup

1. **Install Node.js (LTS)** if not already installed.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy env file and fill values:

   ```bash
   copy .env.example .env.local
   ```

4. Create a Supabase project and apply SQL migrations **in order**:
   - `supabase/migrations/0001_init.sql`
   - `supabase/migrations/0002_register_participant_rpc.sql`
   - `supabase/migrations/0003_draw_room_rpc.sql`
   - `supabase/migrations/0004_exclusion_mutation_rpcs.sql`
   - `supabase/migrations/0005_recover_match_link_rpc.sql`
   - `supabase/migrations/0006_questions_allow_multiple.sql` (Q&A constraints/indexes)
   - `supabase/migrations/0007_participant_claim_tokens.sql` (CSV import claim tokens + atomic claim-completion RPC)
   - `supabase/migrations/0008_auth_profile_phone_otp.sql` (adds `profiles.phone` column; safe to apply)
   - `supabase/migrations/0009_manual_matching.sql` (manual draw persistence RPC)
   - `supabase/migrations/0010_public_join_access.sql` (public invite/join privileges + safe room RPC)
   - `supabase/migrations/0011_service_role_grants.sql` (grants `service_role` table privileges; required for server-side match/token lookups)
   - Run them in the Supabase SQL Editor (or via Supabase CLI migrations). These create tables (`profiles`, `rooms`, `participants`, `wishlists`, `exclusions`, `assignments`, `match_tokens`, `questions`, `audit_logs`, `participant_claim_tokens`), constraints/indexes, RLS, and server-only RPCs.
5. Configure Supabase Auth (v1.0):
   - Enable **Google** provider in Supabase Auth and configure Google OAuth credentials.
   - Enable **Email OTP** (email code) in Supabase Auth.
   - Set redirect URLs to include:
     - `http://localhost:3000/auth/callback` (local)
     - `https://<your-domain>/auth/callback` (production)
6. Set environment variables (see `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public)
   - `NEXT_PUBLIC_APP_URL` (used to generate absolute invite links)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; **never** expose to browser/client bundles)
   - `MATCH_TOKEN_SECRET` (server-only; used when hashing match tokens)
7. Run dev server:

   ```bash
   npm run dev
   ```

## Implemented so far

- **Organizer authentication (v1.0):** Email OTP + Google OAuth via Supabase Auth (`/login`, `/auth/callback`), session refresh in `middleware.ts`, protected `/dashboard/*` routes.
- **Room creation (real):** Authenticated API (`POST /api/rooms`) validates input, ensures organizer profile, generates a unique slug, and persists the room to Supabase. `GET /api/rooms` lists the organizer's rooms.
- **Dashboard (real data):** Shows owned rooms and links to room detail.
- **Room detail:** Shows room settings, copyable invite link (`/join/[slug]`), participant counts/statuses, exclusion management, and draw controls.
- **Participant onboarding (real):** Public `/join/[slug]` page loads exchange details and a mobile-friendly registration form. `GET /api/join/[slug]` returns public room details only; `POST /api/join/[slug]` validates input, normalizes phone numbers (E.164-style, Nigerian defaults), rejects closed/deadline-passed rooms, prevents duplicate phone registrations per room, and saves participant + wishlist atomically via a Supabase RPC.
- **Exclusions (real):** Organizer-only APIs to list/create/delete bidirectional exclusions for a room (`/api/rooms/[id]/exclusions`). UI supports adding/removing exclusions; exclusions are locked after draw. Create/delete mutations run through atomic Postgres RPCs that lock the room row and verify ownership + `OPEN` status in the same transaction (prevents race with draw).
- **Draw execution (real):** `POST /api/rooms/[id]/draw` requires authenticated room owner, verifies room is `OPEN`, requires >=2 participants, requires all participants `JOINED_READY` (wishlist complete), loads exclusions, runs the constrained matching engine, generates cryptographically secure match tokens server-side, stores only token hashes, and persists assignments + token hashes + room `DRAWN` transition atomically via RPC. Returns private per-participant match links for distribution only when safe (no recipient mapping exposed).
- **Private match experience (real):** `GET /api/match/[token]` hashes the token server-side, looks up an active non-revoked (and non-expired) match token, resolves the participant's assignment, and returns only the assigned recipient's safe details (name, wishlist, preferences/restrictions, room budget/date/rules). `/match/[token]` is a mobile-friendly page with clear invalid/revoked/expired states.
- **Match-link recovery (real):** Organizer-only `POST /api/rooms/[id]/participants/[participantId]/recover-link` regenerates a match link for a selected participant in a drawn room. It verifies room ownership + participant belongs to room + draw completed, revokes that participant's previous active token(s), stores only the new token hash (atomic RPC), and shows the raw replacement link once for manual sharing. No assignment/recipient mapping is exposed.
- **Anonymous Q&A (real):** Match-token holders can load question history and (as givers) submit anonymous questions to their assigned recipient (`GET/POST /api/match/[token]/questions`). Recipients can answer questions addressed to them through their own match link (`POST /api/match/[token]/questions/[questionId]`). Server-side token validation enforces access; sender identity is never returned.
- **Blind-mode limitation (explicit):** The app has no private participant delivery channel and does not send WhatsApp/email messages automatically. If the organizer is also a participant in blind mode, draw/recovery link distribution is blocked/withheld because showing participant-identified links would break blind mode. A product decision is required for strict blind-mode self-participation.
- **Ownership/security enforcement:** Dashboard/room pages query by authenticated organizer; organizer APIs require auth and scope to the organizer. Public join/match flows use server-only code paths and the admin client only on the server after validation. Draw/exclusion/recovery mutations are server-only; assignments/match tokens/questions are not exposed via client policies. Service-role key never reaches client code.

## Not implemented yet (intentional)

- Participant self-edit after submission
- Q&A moderation UI, redraw workflow, CSV import/export, WhatsApp auto-sending

## Environment variables

See `.env.example`. Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.

## Tests

```bash
npm run test
```

> Note: Node.js/npm are required to install dependencies and run tests. Type checking can be run with `npm run typecheck` after `npm install`.

## Important implementation notes

- Organizers authenticate via Supabase; participants use private links/tokens (no account).
- Match tokens must be validated server-side and stored as hashes only.
- Draw execution must be transactional and server-side.
- Blind mode must be enforced by backend/RLS, not UI.
- WhatsApp integration is link-based (no automatic sending).




