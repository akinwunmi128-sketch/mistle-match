# PRODUCT REQUIREMENTS DOCUMENT (PRD)

## Automated Secret Santa & Wishlist Matcher

**Product Version:** 1.0  
**Document Status:** Development Ready  
**Product Category:** Seasonal SaaS / Social Coordination Platform  
**Primary Markets:** Nigeria and Global Markets  
**Business Model:** 100% Free to Use  
**Proposed Stack:** Next.js, TypeScript, Tailwind CSS, shadcn/ui, Supabase, Vercel

---

# 1. EXECUTIVE SUMMARY

## 1.1 Product Overview

The Automated Secret Santa & Wishlist Matcher is a free, web-based application designed to simplify the organisation and management of Secret Santa gift exchanges.

The platform eliminates the traditional manual process of collecting participant details, assigning gift recipients, managing exclusions, sharing wishlists, and notifying participants of their assignments.

It provides organisers with a centralised dashboard to create gift exchange rooms, invite participants, monitor onboarding, configure matching rules, and initiate automated Secret Santa draws.

Participants can join an exchange through a unique invitation link without creating an account or remembering a password.

Once the draw is completed, each participant receives a private link through which they can view their assigned recipient, access their wishlist, and communicate anonymously with them.

The product is designed primarily for:

- Nigerian workplaces and corporate teams.
- Churches and religious organisations.
- University departments and student associations.
- Families and friend groups.
- Online communities and international groups.

## 1.2 Product Vision

To become the simplest, most accessible, and most reliable free platform for organising Secret Santa exchanges anywhere in the world.

## 1.3 Core Value Proposition

**Organise a complete Secret Santa exchange without spreadsheets, manual assignments, complicated registrations, or unnecessary costs.**

The platform should make it possible to:

1. Create an exchange room in minutes.
2. Invite participants through WhatsApp.
3. Collect participant information and wishlists.
4. Monitor participation.
5. Automatically assign recipients without violating exclusion rules.
6. Deliver private assignments.
7. Allow anonymous communication between participants.

## 1.4 Product Philosophy

The product will operate under five principles:

**1. Free Forever**

Every organiser and participant receives access to the complete feature set.

There will be:
- No subscription plans.
- No premium features.
- No participant limits imposed by pricing.
- No payment gateway.
- No credit card requirements.
- No paid organiser accounts.

**2. Frictionless Participation**

Participants should never need to create an account to join an exchange or view their assignments.

**3. Privacy by Default**

Secret Santa assignments must remain confidential. An organiser participating in an exchange must not automatically have access to other participants' assignments.

**4. WhatsApp-First Communication**

The platform should prioritise private links and WhatsApp sharing rather than relying on expensive or high-volume email notifications.

**5. Sustainable Infrastructure**

The application must be designed to operate efficiently within free-tier infrastructure allowances, with minimal database overhead and no unnecessary media storage.

## 1.5 Success Metrics and KPIs

The following metrics will be used to evaluate adoption and product performance.

| Metric | Target |
|---|---|
| Room creation completion | 90% |
| Participant onboarding completion | 80% |
| Successful draw execution | 99.9% |
| Average room creation time | Under 3 minutes |
| Participant registration time | Under 2 minutes |
| Successful match-link delivery | 99% |
| Matching constraint violations | 0 |
| Mobile usability | Fully responsive |
| Cost to participants | ₦0 |
| Cost to organisers | ₦0 |

These are initial product targets, not guaranteed performance measurements.

---

# 2. USER PERSONAS AND END-TO-END JOURNEYS

## 2.1 Primary User Personas

### Persona A: The Organiser

**Examples:** HR manager, church administrator, student association executive, event coordinator.

**Needs:**
- Create and manage multiple gift exchanges.
- Invite participants easily.
- Monitor registration progress.
- Configure exchange rules.
- Manage exclusions.
- Execute the draw.
- Resolve participant issues without compromising secrecy.

**Pain Points:**
- Manually assigning participants.
- Collecting wishlists through WhatsApp.
- Tracking participants in spreadsheets.
- Accidentally assigning people who should not be paired.
- Managing late registrations.

### Persona B: The Participant

**Examples:** Employee, church member, student, friend, family member.

**Needs:**
- Join quickly.
- Submit personal information.
- Provide gift preferences.
- View assigned recipient.
- Access the recipient's wishlist.
- Ask anonymous questions.

**Pain Points:**
- Creating accounts for temporary activities.
- Forgetting assigned recipients.
- Receiving unsuitable gifts.
- Discovering their Secret Santa's identity prematurely.

---

## 2.2 Organiser Journey

### Step 1: Discover the Platform

The organiser visits the landing page.

The landing page communicates:
- What the application does.
- How it works.
- That it is 100% free.
- A prominent Create a Gift Exchange CTA.

### Step 2: Authentication

The organiser selects Create a Gift Exchange.

If unauthenticated, they are redirected to authentication.

Supported methods:
- Google OAuth.
- Supabase Email OTP (email code) authentication.

After successful authentication, the organiser is redirected to the dashboard.

### Step 3: Create a Room

The organiser creates a new exchange.

Required information:

| Field | Type | Required |
|---|---|---|
| Exchange name | Text | Yes |
| Group name | Text | Yes |
| Budget | Number | Yes |
| Currency | Select | Yes |
| Exchange date | Date | Yes |
| Joining deadline | Date | Yes |
| Group rules | Textarea | No |
| Organiser participates | Boolean | Yes |

Default currency: NGN (₦).

Supported initial currencies:
- NGN
- USD
- GBP
- EUR
- CAD
- GHS
- ZAR

The currency represents the exchange's agreed budget. Currency conversion is outside Version 1 scope.

### Step 4: Generate Invitation

The system generates a unique room invitation URL.

Example:

`https://domain.com/join/church-christmas-2026`

The organiser can:
- Copy the invitation link.
- Share through WhatsApp.
- Download a QR code (v1.1).

### Step 5: Monitor Participants

The organiser accesses a live onboarding dashboard.

Participants are grouped into:

- Joined & Ready.
- Joined – Missing Wishlist.
- Pending.

The dashboard includes:
- Participant name.
- Department/group (if provided).
- Contact information.
- Wishlist completion.
- Joining status.
- WhatsApp reminder action.

### Step 6: Configure Matching Rules

The organiser can create exclusions.

Examples:
- Spouses cannot exchange gifts with each other.
- Roommates cannot be matched.
- Managers cannot be matched with direct reports.
- Certain participants should not be paired.

### Step 7: Execute Draw

The organiser initiates the draw.

The backend validates all constraints and runs the matching algorithm.

If a valid matching exists:
- Assignments are generated.
- Assignments are securely stored.
- Match tokens are generated.
- The room is locked against further participant additions.

If no valid matching exists, the organiser receives an explanation and must adjust the exclusions or participant list.

### Step 8: Distribute Matches

The organiser receives private participant match links for distribution.

Each participant receives their own unique link.

The organiser must not be able to inspect pairings when participating in blind mode.

---

## 2.3 Participant Journey

### Step 1: Receive Invitation

The participant receives an invitation through WhatsApp or another channel.

### Step 2: Join Room

The participant opens:

`/join/[room-slug]`

The page displays:
- Exchange name.
- Group name.
- Budget.
- Exchange date.
- Joining deadline.
- Group rules.

### Step 3: Submit Information

The participant completes the onboarding form.

**Personal information:**
- Full name.
- WhatsApp phone number.
- Optional email.
- Department or group (optional).

**Wishlist:**

Three structured wishlist slots:

| Field | Description |
|---|---|
| Item name | Desired gift |
| Link | Optional product or reference URL |
| Store hint | Optional preferred shop |
| Price estimate | Optional estimated price |

**Preferences:**
- Shirt size.
- Shoe size.
- Favourite colours.
- Favourite scents.
- Other relevant preferences.

**Restrictions:**
- Allergies.
- Items to avoid.
- Personal preferences.

The participant submits the form.

### Step 4: Receive Confirmation

The participant sees a successful registration message.

The system confirms that their registration has been saved.

### Step 5: Receive Assignment

After the organiser executes the draw, the participant receives a private match URL.

Example:

`/match/550e8400-e29b-41d4-a716-446655440000`

### Step 6: View Recipient

The match page displays:

- Recipient's name.
- Recipient's wishlist.
- Recipient's preferences.
- Recipient's restrictions.
- Exchange budget.
- Exchange date.

The participant must not see who has been assigned to them.

### Step 7: Anonymous Q&A

The participant can submit an anonymous question to their recipient.

The recipient receives the question without seeing the sender's identity.

---

# 3. PRODUCT ARCHITECTURE AND FUNCTIONAL SPECIFICATIONS

## 3.1 Three-Tier Application Architecture

The application must follow a strict three-tier product architecture.

### Tier 1: Public Landing Page

**Route:** `/`

Purpose: Introduce the product and convert visitors into organisers.

Required sections:

1. Hero section.
2. Value proposition.
3. How it works.
4. Key features.
5. Why the platform is free.
6. Frequently asked questions.
7. Final CTA.
8. Footer.

Primary CTA:

**Create a Gift Exchange**

Secondary CTA:

**How It Works**

### Tier 2: Authenticated Organiser Portal

**Routes:**
- `/dashboard`
- `/dashboard/rooms`
- `/dashboard/rooms/new`
- `/dashboard/rooms/[room-id]`
- `/dashboard/rooms/[room-id]/participants`
- `/dashboard/rooms/[room-id]/settings`

Purpose: Provide organisers with complete control over their gift exchanges.

Required features:

- Authentication.
- Dashboard overview.
- Multiple room management.
- Room creation.
- Participant monitoring.
- Exclusion management.
- Draw execution.
- CSV import/export.
- Room settings.
- Match distribution.

### Tier 3: Zero-Login Participant Experience

**Routes:**
- `/join/[room-slug]`
- `/match/[uuid-token]`
- `/match/[uuid-token]/questions`

Purpose: Enable participants to join, submit information, view assignments, and communicate without creating accounts.

Participants must not be required to authenticate using Supabase.

Instead, unique invitation and match tokens will identify their access permissions.

---

## 3.2 Functional Requirements

### FR-001: Organiser Authentication

The system must support:
- Google OAuth.
- Supabase Email OTP (email code).

Acceptance criteria:
- Unauthenticated organisers cannot access the dashboard.
- Authenticated organisers can manage their own rooms.
- One organiser can create multiple rooms.
- Organisers cannot access another organiser's private rooms without explicit authorisation.

### FR-002: Room Creation

The system must allow organisers to configure:
- Room name.
- Group name.
- Budget.
- Currency.
- Exchange date.
- Joining deadline.
- Custom rules.
- Organiser participation preference.

Acceptance criteria:
- All mandatory fields must be validated.
- Joining deadline cannot be later than the exchange date.
- Currency defaults to NGN.
- A unique room slug is generated.
- Room status defaults to DRAFT.

### FR-003: Participant Onboarding

Participants must join through a public invitation link.

Required fields:
- Full name.
- WhatsApp number.
- At least one wishlist item.

Email remains optional.

Acceptance criteria:
- Duplicate phone registrations within the same room are prevented.
- Invalid phone numbers are rejected.
- Nigerian numbers are normalised to international format.
- Participants can update their wishlist before the draw.
- Participants receive a confirmation message.

### FR-004: Structured Wishlist

Each participant receives three wishlist slots.

Each slot supports:
- Item name.
- Optional URL.
- Optional store information.
- Optional price estimate.

Additional fields:
- Clothing size.
- Shoe size.
- Favourite colours.
- Favourite scents.
- Allergies and restrictions.

The wishlist must remain text/link-based.

Image uploads are excluded from Version 1.

### FR-005: Live Onboarding Tracker

The organiser dashboard must display:

| Status | Meaning |
|---|---|
| Pending | Invited but not registered |
| Joined – Missing Wishlist | Registered but incomplete |
| Joined & Ready | Registration and wishlist complete |

Each participant row should include a WhatsApp reminder action.

The WhatsApp action should open a pre-populated message.

Example:

"Hello [Name], we're preparing for our Secret Santa exchange. Please complete your registration and wishlist here: [Invitation Link]."

The application must not automatically send WhatsApp messages.

It only opens a WhatsApp deep link for the organiser to send manually.

### FR-006: Exclusion Matrix

The organiser must be able to define prohibited pairings.

The interface should display participants in a searchable list.

The organiser selects two participants and creates a bidirectional exclusion.

Example:

Participant A ↔ Participant B

The exclusion applies regardless of assignment direction.

### FR-007: Automated Draw

The system must:
- Randomise eligible assignments.
- Prevent self-assignment.
- Respect all exclusions.
- Ensure each participant gives exactly one gift.
- Ensure each participant receives exactly one gift.
- Guarantee that all assignments form a valid complete cycle or collection of cycles.
- Prevent accidental duplicate draws.

Draw execution must occur server-side.

### FR-008: Blind Mode

Two operating modes:

**Blind Organiser Mode (Default)**

The organiser participates in the exchange but cannot access the assignment mapping.

**Non-Participating Admin Mode**

The organiser does not participate and may access assignments for administrative purposes.

Important: Blind mode must be enforced by database permissions and server-side access controls, not merely by hiding information in the user interface.

### FR-009: Private Match Links

Every participant receives a unique, unguessable match token.

Requirements:
- Cryptographically secure token generation.
- Secure token storage.
- Token revocation support.
- No sequential identifiers.
- No exposure of assignment data through public API endpoints.

The token must only grant access to its associated participant's assignment.

### FR-010: Anonymous Secret Santa Q&A

Participants can ask their assigned recipients questions.

Supported functionality:
- Predefined questions.
- Custom questions.
- Anonymous question submission.
- Recipient response.
- Question and answer history.

Suggested predefined questions:
- Do you have a preferred brand?
- Is there anything you would rather not receive?
- Do you have any allergies?
- Would you prefer something practical or decorative?

The recipient must not see the sender's identity.

For moderation, organisers may disable the feature or remove inappropriate content without accessing sender identities through ordinary participant-facing interfaces.

### FR-011: CSV Import and Export

Import format:

`Name, Phone/Email, Department`

Requirements:
- CSV validation.
- Duplicate detection.
- Missing field detection.
- Preview before import.
- Error reporting.
- Confirmation before committing records.

Export functionality:
- Participant report.
- Registration status.
- Wishlist completion status.
- Contact information where authorised.

Secret assignments must not be included in ordinary participant exports.

### FR-012: Viral Growth

The match page must contain a subtle promotional message:

"Enjoying the exchange? Start your own free Secret Santa group in 30 seconds."

The CTA links to the public landing page.

It must not interfere with the primary match experience.

---

# 4. DATABASE SCHEMA AND RLS OVERVIEW

## 4.1 Database Technology

Use Supabase PostgreSQL.

The database must support:
- Relational data.
- UUID identifiers.
- Foreign key constraints.
- Row-Level Security.
- Indexed lookups.
- Database transactions.

## 4.2 Proposed Database Tables

### TABLE 1: profiles

Stores authenticated organiser profiles.

| Column | Type | Description |
|---|---|---|
| id | UUID | References auth.users |
| full_name | TEXT | Organiser name |
| email | TEXT | Organiser email |
| created_at | TIMESTAMPTZ | Creation timestamp |

### TABLE 2: rooms

Stores gift exchange rooms.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| organiser_id | UUID | References profiles |
| name | TEXT | Exchange name |
| slug | TEXT | Unique invitation slug |
| group_name | TEXT | Group name |
| budget | NUMERIC | Exchange budget |
| currency | TEXT | Currency code |
| exchange_date | TIMESTAMPTZ | Exchange date |
| join_deadline | TIMESTAMPTZ | Registration deadline |
| rules | TEXT | Custom rules |
| organiser_participates | BOOLEAN | Participation setting |
| blind_mode | BOOLEAN | Default true |
| status | TEXT | Room lifecycle status |
| created_at | TIMESTAMPTZ | Creation timestamp |

Room statuses:

- DRAFT
- OPEN
- LOCKED
- DRAWN
- COMPLETED
- CANCELLED

### TABLE 3: participants

Stores participant information.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| room_id | UUID | References rooms |
| full_name | TEXT | Participant name |
| phone | TEXT | WhatsApp number |
| email | TEXT | Optional email |
| department | TEXT | Optional department |
| shirt_size | TEXT | Clothing size |
| shoe_size | TEXT | Shoe size |
| favourite_colours | TEXT[] | Colour preferences |
| favourite_scents | TEXT[] | Scent preferences |
| restrictions | TEXT | Allergies and avoid list |
| onboarding_status | TEXT | Registration status |
| created_at | TIMESTAMPTZ | Creation timestamp |

Unique constraint:

`UNIQUE(room_id, phone)`

Phone numbers should be stored in normalised international format.

### TABLE 4: wishlists

Stores participant wishlist items.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| participant_id | UUID | References participants |
| item_name | TEXT | Gift item |
| item_url | TEXT | Optional product link |
| store_hint | TEXT | Optional store |
| estimated_price | NUMERIC | Optional estimate |
| slot_number | INTEGER | 1, 2 or 3 |

Constraint:

`UNIQUE(participant_id, slot_number)`

### TABLE 5: exclusions

Stores prohibited matching pairs.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| room_id | UUID | References rooms |
| participant_a | UUID | First participant |
| participant_b | UUID | Second participant |
| created_at | TIMESTAMPTZ | Creation timestamp |

Constraint:

`UNIQUE(room_id, participant_a, participant_b)`

The application must normalise participant ordering so A-B and B-A cannot be stored as separate exclusions.

### TABLE 6: assignments

Stores the Secret Santa mapping.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| room_id | UUID | References rooms |
| giver_id | UUID | Participant giving |
| receiver_id | UUID | Participant receiving |
| created_at | TIMESTAMPTZ | Assignment timestamp |

Constraints:

- UNIQUE(room_id, giver_id)
- UNIQUE(room_id, receiver_id)
- giver_id must differ from receiver_id.

Assignments must be generated transactionally.

### TABLE 7: match_tokens

Stores private match access credentials.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| participant_id | UUID | References participants |
| token_hash | TEXT | Hash of secret token |
| expires_at | TIMESTAMPTZ | Optional expiry |
| revoked_at | TIMESTAMPTZ | Revocation timestamp |
| created_at | TIMESTAMPTZ | Creation timestamp |

Only the token hash should be stored in the database.

The original secret token is shown or distributed only through authorised server-side operations.

### TABLE 8: questions

Stores anonymous Q&A messages.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| assignment_id | UUID | References assignments |
| sender_participant_id | UUID | Internal sender reference |
| question_text | TEXT | Question |
| answer_text | TEXT | Optional response |
| answered_at | TIMESTAMPTZ | Response timestamp |
| created_at | TIMESTAMPTZ | Creation timestamp |

Sender identity must never be exposed to the recipient.

### TABLE 9: invitations

Stores invitation tracking.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| room_id | UUID | References rooms |
| invitation_code_hash | TEXT | Optional invitation credential hash |
| created_at | TIMESTAMPTZ | Creation timestamp |
| expires_at | TIMESTAMPTZ | Optional expiry |

### TABLE 10: audit_logs

Stores important administrative events.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| room_id | UUID | References rooms |
| actor_id | UUID | Authenticated organiser |
| action | TEXT | Event type |
| metadata | JSONB | Non-sensitive event details |
| created_at | TIMESTAMPTZ | Event timestamp |

Do not store secret assignments or match tokens in audit metadata.

## 4.3 Database Relationships

- One organiser can own multiple rooms.
- One room can contain multiple participants.
- One participant can have up to three wishlist items.
- One room can contain multiple exclusions.
- One participant can give one assignment per room.
- One participant can receive one assignment per room.
- One assignment can contain multiple anonymous questions.
- One participant can have one or more historical match tokens, with only authorised active tokens granting access.

## 4.4 Row-Level Security (RLS)

RLS is mandatory.

**Organiser permissions:**

An organiser can:
- View their own rooms.
- Create rooms.
- Update their own room settings.
- View participant information in their own rooms.
- Manage exclusions.
- Export authorised participant reports.

An organiser participating in blind mode cannot read the assignment mapping.

**Participant permissions:**

Unauthenticated participants must not receive direct unrestricted database access.

All participant operations should pass through server-side Next.js route handlers or server actions that validate:
- Invitation token.
- Room status.
- Match token.
- Participant ownership.
- Operation permissions.

The Supabase service-role key must only exist in server-side environment variables.

It must never be exposed to the browser.

**Important security principle:**

A private URL is not a substitute for authorisation. Every request must validate the token and the resource being accessed.

---

# 5. MATCHING ALGORITHM LOGIC AND CONSTRAINTS

## 5.1 Objective

Generate a complete Secret Santa assignment in which:

1. Nobody is assigned to themselves.
2. Nobody is assigned to an excluded participant.
3. Every participant gives exactly one gift.
4. Every participant receives exactly one gift.
5. Every eligible participant is included.

This is a constrained derangement problem.

## 5.2 Matching Model

Let:

- P = Set of participants.
- n = Number of participants.
- E = Set of excluded participant pairs.
- G = Set of gift givers.
- R = Set of gift recipients.

A valid assignment is a permutation of participants.

For every participant i:

`assignment(i) ≠ i`

For every exclusion pair (i, j):

`assignment(i) ≠ j`

Additionally:

- Every giver has exactly one recipient.
- Every recipient has exactly one giver.

## 5.3 Recommended Algorithm

Use a server-side constrained randomised matching algorithm.

A simple random shuffle followed by assigning the next participant is insufficient because exclusions can make a seemingly valid shuffle impossible.

Recommended implementation:

**Step 1: Load Participants**

Retrieve all eligible participants.

**Step 2: Validate Minimum Participation**

Minimum participants: 2.

A two-person exchange is allowed only if neither participant excludes the other.

**Step 3: Construct Allowed Edges**

Create a directed graph.

Each participant is a giver node and recipient node.

An edge exists if:
- The giver and recipient are different.
- The pair is not excluded.

**Step 4: Randomise Edge Preferences**

Randomise candidate recipient ordering using a cryptographically secure random generator.

**Step 5: Find a Perfect Matching**

Use a maximum bipartite matching algorithm, such as Hopcroft-Karp.

If the maximum matching size equals the participant count, a complete assignment exists.

If not, return a clear error.

**Step 6: Validate Result**

Check:
- No self-matches.
- No excluded pairs.
- No duplicate recipients.
- No missing participants.

**Step 7: Persist Transactionally**

Save assignments and generate match tokens inside a controlled database transaction.

The transaction must fail entirely if any validation or persistence step fails.

**Step 8: Lock the Draw**

Change room status to DRAWN.

Prevent further participant registration and modification of exclusions.

## 5.4 Handling Odd Numbers

Odd participant counts are fully supported.

Examples:
- 3 participants.
- 5 participants.
- 7 participants.
- 11 participants.

The algorithm does not require an even number of participants.

## 5.5 Handling Impossible Combinations

Example:

Participants:
- A
- B
- C

Exclusions:
- A excludes B and C.
- B excludes A and C.
- C excludes A and B.

No valid matching exists.

The application must display:

"Unable to generate a valid Secret Santa arrangement with the current exclusion rules. Please review your exclusions or participant list."

The application must never silently violate exclusions to complete a draw.

## 5.6 Draw Locking

After a successful draw:

- Participant list becomes immutable.
- Wishlist changes are disabled.
- Exclusions cannot be changed.
- A second draw cannot be initiated through normal operations.
- Assignment links remain accessible.

## 5.7 Redraw Requests

Version 1 policy:

A redraw is an administrative action requiring an explicit confirmation.

A redraw must:
1. Revoke all existing match tokens.
2. Remove or archive previous assignments.
3. Generate a fresh valid assignment.
4. Issue new match tokens.
5. Record the event in audit logs.

All participants must be notified that their previous assignments are no longer valid.

A redraw must not occur automatically.

---

# 6. FREE-TIER SUSTAINABILITY, RATE LIMITING AND ABUSE PREVENTION

## 6.1 Infrastructure Philosophy

The product must remain free to use without introducing artificial participant restrictions.

However, free usage does not mean unlimited infrastructure consumption.

The architecture must minimise unnecessary resource usage.

## 6.2 Database Optimisation

Requirements:

- Use UUID primary keys.
- Add indexes to frequently queried columns.
- Avoid unnecessary database polling.
- Use targeted queries rather than retrieving entire room datasets.
- Paginate large participant lists.
- Avoid storing redundant participant data.
- Store only text-based wishlists.
- Use database transactions for draw operations.

Recommended indexes:

- `rooms.organiser_id`
- `rooms.slug`
- `participants.room_id`
- `participants.phone`
- `wishlists.participant_id`
- `assignments.room_id`
- `assignments.giver_id`
- `match_tokens.token_hash`
- `questions.assignment_id`

## 6.3 WhatsApp-First Notifications

The platform should not depend on transactional emails for every operation.

Primary communication channels:

1. WhatsApp share links.
2. Copyable private links.
3. Optional email fallback.

WhatsApp links should use the format:

`https://wa.me/234XXXXXXXXXX?text=ENCODED_MESSAGE`

Messages must be URL encoded.

The application must not claim that a WhatsApp message has been delivered merely because the WhatsApp link was opened.

## 6.4 Rate Limiting

Implement server-side rate limiting for:

| Operation | Suggested Initial Limit |
|---|---|
| Room creation | 10 per organiser per hour |
| Join attempts | 10 per IP per 10 minutes |
| Participant registration | 5 per IP per 10 minutes |
| Match token access | 30 per IP per minute |
| Question submissions | 5 per participant per hour |
| Draw attempts | 3 per room per 10 minutes |

These are abuse-prevention thresholds, not commercial restrictions. They should be configurable.

Use:
- IP-based throttling.
- Token-based throttling.
- Server-side validation.
- Honeypot fields.
- Progressive CAPTCHA challenges when abuse is detected.

Do not require CAPTCHA for every normal participant.

## 6.5 Spam and Bot Prevention

Implement:
- Duplicate phone detection.
- Invitation validation.
- Registration throttling.
- Suspicious activity logging.
- Request payload size limits.
- Input sanitisation.
- URL validation.

Phone verification through SMS is excluded from the initial release because it introduces operational costs.

## 6.6 Infrastructure Cost Controls

Recommended infrastructure:

| Component | Technology |
|---|---|
| Frontend | Next.js |
| Hosting | Vercel |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Email fallback | Resend |
| UI | Tailwind CSS + shadcn/ui |
| Source control | GitHub |

Use free tiers wherever available.

Free-tier availability, usage limits, and provider policies may change. The product must therefore monitor consumption and degrade gracefully when an external service reaches its allowance.

**Important:** 100% free to users is a product commitment. It does not guarantee zero operating costs to the owner. No architecture can guarantee indefinite operation on third-party free tiers.

The application must not introduce paid infrastructure requirements for participants or organisers.

---

# 7. USER INTERFACE AND DESIGN REQUIREMENTS

## 7.1 Design Philosophy

The interface should feel:
- Modern.
- Festive.
- Minimal.
- Friendly.
- Trustworthy.
- Mobile-first.

Avoid excessive Christmas decorations that make the application look childish.

The product should be appropriate for corporate workplaces, churches, universities, and informal groups.

## 7.2 Landing Page

Required elements:
- Strong hero headline.
- Clear 100% Free Forever message.
- Primary CTA.
- How-it-works section.
- Feature highlights.
- FAQ.
- Footer.

Suggested headline:

**Make Gift Giving More Exciting.**

Suggested supporting text:

"Organise your Secret Santa exchange, collect wishlists, and let everyone discover their mystery recipient — all in one simple, completely free platform."

## 7.3 Organiser Dashboard

Dashboard overview:

- Total rooms.
- Active exchanges.
- Total participants.
- Pending registrations.
- Upcoming exchange dates.

Room management:
- Create room.
- View room.
- Edit settings.
- Manage participants.
- Configure exclusions.
- Execute draw.
- Export reports.

## 7.4 Participant Interface

The participant interface must prioritise mobile usability.

Requirements:
- Single-column layout on mobile.
- Large touch targets.
- Clear form labels.
- Minimal navigation.
- Progress indication.
- Clear submission confirmation.

The match page should prominently display the recipient's name and wishlist.

## 7.5 Accessibility

The application should target WCAG 2.2 AA accessibility standards.

Requirements:
- Keyboard navigation.
- Visible focus indicators.
- Sufficient contrast.
- Accessible form labels.
- Screen-reader-friendly status messages.
- Appropriate error descriptions.

---

# 8. EDGE CASES AND ERROR HANDLING

| Scenario | Expected Behaviour |
|---|---|
| Only one participant | Prevent draw |
| Two participants | Allow if no mutual exclusion |
| Odd participant count | Support normally |
| Duplicate phone number | Reject duplicate registration |
| Missing wishlist | Show incomplete status |
| Deadline passed | Disable new registrations |
| Late participant | Require organiser intervention |
| No valid matching | Explain conflicting exclusions |
| Organiser loses access | Allow secure account recovery |
| Participant loses match link | Allow secure link recovery or token replacement |
| Participant requests redraw | Refer to organiser |
| Organiser attempts second draw | Block unless authorised redraw |
| Room cancelled | Revoke access and invalidate links |
| Invalid invitation slug | Show friendly error page |
| Expired or revoked token | Deny access |
| WhatsApp unavailable | Provide copy-link alternative |
| Email unavailable | Keep WhatsApp and copy-link options |
| Database failure during draw | Roll back the transaction |

## 8.1 Late Joiners

Once the draw has been executed, participants cannot join normally.

The organiser must choose between:
- Cancelling and restarting the exchange.
- Performing an authorised redraw.

Version 1 will not automatically insert late participants into an existing assignment.

## 8.2 Lost Match Links

The platform should support a secure recovery mechanism.

Recommended approach:

The participant contacts the organiser, who initiates a recovery action.

A new token is generated and the previous token is revoked.

The organiser must not need to inspect the assignment mapping to perform this operation.

## 8.3 Privacy and Data Retention

Participants should be informed how their information is used.

Requirements:
- Collect only necessary information.
- Restrict access to personal information.
- Protect private match links.
- Provide room deletion functionality to organisers.
- Define a retention period for completed exchanges.
- Delete or anonymise personal information after the retention period, subject to applicable legal requirements.

The platform should be designed with the Nigeria Data Protection Act 2023 and relevant international privacy requirements in mind.

---

# 9. NON-FUNCTIONAL REQUIREMENTS

## 9.1 Performance

Targets:
- Landing page loads within 3 seconds on a typical mobile connection.
- Participant form submission completes within 3 seconds under normal conditions.
- Match generation completes within 5 seconds for typical group sizes.
- Dashboard queries should be paginated and indexed.

These are engineering targets to validate through testing.

## 9.2 Security

Mandatory requirements:
- Server-side authorisation.
- Supabase RLS.
- Secure token generation.
- Hashed private access tokens.
- Environment variable protection.
- Input validation.
- CSRF protection where applicable.
- Secure session handling.
- Protection against SQL injection and XSS.
- No secret assignments in client-side bundles.
- No service-role credentials in frontend code.

## 9.3 Scalability

The architecture should support multiple independent exchanges without requiring major structural changes.

The database must isolate rooms logically.

The matching engine should operate on an individual room rather than loading unrelated rooms or participants.

## 9.4 Browser Compatibility

Support:
- Google Chrome.
- Safari.
- Microsoft Edge.
- Firefox.
- Android browsers.
- iOS browsers.

## 9.5 Responsive Design

Support:
- Mobile phones.
- Tablets.
- Laptops.
- Desktop displays.

Mobile is the primary participant experience.

---

# 10. MVP DELIVERY ROADMAP

The development strategy is divided into two phases.

## PHASE 1: 48-HOUR CORE MVP

**Objective:** Deliver a functional application that allows organisers to create exchanges, participants to register, and the system to generate valid assignments.

### Day 1: Foundation and Core Functionality

**Milestone 1: Project Setup**
- Initialise Next.js App Router.
- Configure TypeScript.
- Install Tailwind CSS.
- Configure shadcn/ui.
- Create Supabase project.
- Configure environment variables.
- Connect GitHub repository.

**Milestone 2: Database**
- Create profiles table.
- Create rooms table.
- Create participants table.
- Create wishlists table.
- Configure basic RLS.
- Implement database relationships.

**Milestone 3: Authentication**
- Implement Google OAuth or Email OTP.
- Build protected organiser dashboard.
- Implement organiser session handling.

**Milestone 4: Landing Page**
- Build responsive landing page.
- Implement Create a Gift Exchange CTA.
- Add product explanation.
- Add 100% Free positioning.

### Day 2: Exchange Workflow

**Milestone 5: Room Management**
- Create room form.
- Generate unique invitation slug.
- Save room settings.
- Display organiser rooms.

**Milestone 6: Participant Onboarding**
- Build invitation page.
- Build participant registration form.
- Implement wishlist submission.
- Validate phone numbers.
- Prevent duplicate registrations.

**Milestone 7: Matching Engine**
- Implement exclusion management.
- Implement constrained matching algorithm.
- Validate assignments.
- Save assignments transactionally.
- Lock completed draws.

**Milestone 8: Private Match Pages**
- Generate match tokens.
- Build private match page.
- Display recipient details.
- Add WhatsApp sharing functionality.

**Milestone 9: Testing and Deployment**
- Test complete organiser journey.
- Test participant journey.
- Test odd participant counts.
- Test exclusions.
- Test invalid matching scenarios.
- Deploy to Vercel.
- Connect production Supabase environment.

### Core MVP Acceptance Criteria

The 48-hour MVP is complete when:

1. An organiser can register and log in.
2. An organiser can create a gift exchange.
3. An organiser can generate an invitation link.
4. A participant can join without creating an account.
5. A participant can submit a wishlist.
6. The organiser can see registered participants.
7. The organiser can execute a valid draw.
8. No participant receives themselves.
9. Exclusions are respected.
10. Every participant gets exactly one recipient.
11. Every participant has a private match link.
12. Match pages reveal only the authorised assignment.
13. The application works on mobile and desktop.

**Scope discipline:** The 48-hour target is an accelerated engineering estimate, not a guarantee. Security, database permissions, and matching correctness must not be sacrificed to meet the deadline.

---

## PHASE 2: VERSION 1.1 ENHANCEMENTS

**Objective:** Improve organiser convenience, participant experience, security, and engagement.

### Feature 1: Live Onboarding Tracker

- Real-time participant status updates.
- Joined & Ready indicator.
- Missing Wishlist indicator.
- Pending indicator.
- WhatsApp reminder actions.

### Feature 2: Advanced Exclusion Matrix

- Searchable participant list.
- Visual exclusion management.
- Bulk exclusion configuration.
- Improved impossible-match diagnostics.

### Feature 3: Anonymous Q&A

- Predefined questions.
- Custom questions.
- Anonymous responses.
- Question history.
- Moderation controls.

### Feature 4: CSV Import and Export

- Bulk participant import.
- CSV validation.
- Duplicate detection.
- Import preview.
- Participation report export.

### Feature 5: Enhanced Blind Mode

- Strict assignment isolation.
- Non-participating admin mode.
- Organiser recovery tools.
- Improved permission testing.

### Feature 6: Draw Management

- Redraw workflow.
- Token revocation.
- Reassignment notifications.
- Audit history.

### Feature 7: Participant Recovery

- Lost match-link recovery.
- Secure token regeneration.
- Expired-link handling.

### Feature 8: Growth Features

- QR-code invitations.
- Shareable landing links.
- Participant referral CTA.
- Optional email notifications.

---

# 11. API AND BACKEND IMPLEMENTATION REQUIREMENTS

The following API structure is recommended.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/rooms` | Create room |
| GET | `/api/rooms` | Retrieve organiser rooms |
| GET | `/api/rooms/[id]` | Retrieve room details |
| PATCH | `/api/rooms/[id]` | Update room |
| POST | `/api/rooms/[id]/participants` | Register participant |
| GET | `/api/rooms/[id]/participants` | List participants |
| POST | `/api/rooms/[id]/exclusions` | Add exclusion |
| DELETE | `/api/rooms/[id]/exclusions/[id]` | Remove exclusion |
| POST | `/api/rooms/[id]/draw` | Execute draw |
| POST | `/api/rooms/[id]/redraw` | Authorised redraw |
| GET | `/api/join/[slug]` | Retrieve public room information |
| POST | `/api/join/[slug]` | Join exchange |
| GET | `/api/match/[token]` | Retrieve authorised assignment |
| POST | `/api/match/[token]/questions` | Submit anonymous question |
| POST | `/api/match/[token]/answers` | Submit answer |

All sensitive endpoints must validate permissions on the server.

The endpoint structure may be adjusted to follow Next.js conventions, but the underlying permission requirements must remain unchanged.

---

# 12. ENVIRONMENT AND DEPLOYMENT REQUIREMENTS

## 12.1 Required Environment Variables

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

SUPABASE_SERVICE_ROLE_KEY=

NEXT_PUBLIC_APP_URL=

RESEND_API_KEY=
```

`RESEND_API_KEY` is optional and only required if email functionality is enabled.

The service-role key must never be exposed to the browser.

## 12.2 Deployment Workflow

1. Develop locally.
2. Push changes to GitHub.
3. Connect GitHub repository to Vercel.
4. Configure environment variables.
5. Configure Supabase authentication URLs.
6. Configure production redirect URLs.
7. Deploy.
8. Test production authentication.
9. Test room creation.
10. Test participant registration.
11. Test draw execution.
12. Test match-link permissions.

## 12.3 Monitoring

Monitor:
- Application errors.
- Failed database requests.
- Authentication failures.
- Failed draws.
- Rate-limit violations.
- Token access failures.
- Database consumption.
- Hosting usage.

Implement basic logging without recording private match tokens or unnecessary personal information.

---

# 13. PRODUCT SCOPE AND NON-GOALS

## Included in Version 1

- Free organiser accounts.
- Multiple exchange rooms.
- Google OAuth and Email OTP.
- Public landing page.
- Private organiser dashboard.
- Zero-login participant registration.
- Structured wishlists.
- NGN and multi-currency support.
- Participant status tracking.
- WhatsApp sharing.
- Exclusion management.
- Automated constrained matching.
- Blind mode.
- Private match links.
- Basic room administration.
- Mobile-responsive experience.

## Included in Version 1.1

- Anonymous Q&A.
- CSV import/export.
- Advanced exclusion management.
- Redraw workflow.
- Match-link recovery.
- Enhanced onboarding tracker.
- QR-code invitations.
- Optional email fallback.

## Explicitly Excluded

- Paid subscriptions.
- Payment gateways.
- Premium features.
- Gift purchasing.
- Gift delivery services.
- Marketplace integrations.
- Product image uploads.
- Automated WhatsApp messaging.
- SMS verification.
- Native Android application.
- Native iOS application.
- AI gift recommendations.
- Foreign exchange conversion.
- Public participant directories.

These features can be considered in future versions without compromising the product's free-to-use philosophy.

---

# 14. FINAL PRODUCT ACCEPTANCE CRITERIA

The product is considered ready for its first public release when all the following conditions are met.

### Organiser Experience
- [ ] Organiser can authenticate.
- [ ] Organiser can create multiple rooms.
- [ ] Organiser can edit room settings.
- [ ] Organiser can generate invitation links.
- [ ] Organiser can view participants.
- [ ] Organiser can configure exclusions.
- [ ] Organiser can execute a valid draw.
- [ ] Blind mode is enforced at the backend.

### Participant Experience
- [ ] Participant can join without an account.
- [ ] Participant can submit personal information.
- [ ] Participant can submit three wishlist items.
- [ ] Participant can view registration confirmation.
- [ ] Participant can access their private match page.
- [ ] Participant cannot access another person's assignment.
- [ ] Participant can access their recipient's wishlist.

### Matching Engine
- [ ] No self-matches.
- [ ] No excluded pairings.
- [ ] No duplicate recipients.
- [ ] No missing assignments.
- [ ] Odd participant counts work.
- [ ] Impossible combinations are detected.
- [ ] Draw transactions are atomic.
- [ ] Redraws revoke previous access tokens.

### Security
- [ ] RLS policies are tested.
- [ ] Organiser permissions are enforced.
- [ ] Participant token permissions are enforced.
- [ ] Private tokens are stored securely.
- [ ] Service-role credentials are protected.
- [ ] Sensitive data is excluded from public endpoints.

### Product Experience
- [ ] Landing page is responsive.
- [ ] Dashboard is responsive.
- [ ] Participant forms work on mobile.
- [ ] WhatsApp sharing works.
- [ ] Error messages are understandable.
- [ ] All core features are free.
- [ ] No payment functionality exists.

---

# 15. PRODUCT SUCCESS DEFINITION

The first version of the Automated Secret Santa & Wishlist Matcher will be considered successful when an organiser can independently create and manage an exchange from start to finish without relying on spreadsheets, manually assigning participants, or requiring participants to create accounts.

The defining product experience should be:

**Create. Invite. Wishlist. Match. Celebrate.**

The platform should make organising Secret Santa exchanges so simple that anyone — from a Nigerian church administrator to an international HR manager — can organise an exchange in minutes.

**Product Commitment: 100% Free to Use. No Paywalls. No Participant Caps. No Payment Gateways.**

*End of Version 1.0 Product Requirements Document.*