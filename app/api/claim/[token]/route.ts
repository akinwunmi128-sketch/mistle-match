import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashClaimToken } from "@/lib/tokens/claimToken";
import { participantJoinSchema } from "@/lib/validation/participant";

interface RouteContext { params: Promise<{ token: string }>; }

export async function GET(_request: Request, context: RouteContext) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: { code: "INVALID_TOKEN", message: "This claim link is invalid." } }, { status: 400 });
  }

  let admin;
  try { admin = createAdminClient(); } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  const tokenHash = hashClaimToken(token);
  const { data: tokenRow, error: tokenError } = await admin
    .from("participant_claim_tokens")
    .select("id,participant_id,expires_at,used_at,revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (tokenError) {
    console.error("Claim token lookup failed", { message: tokenError.message, code: tokenError.code });
    return NextResponse.json({ error: { code: "LOOKUP_FAILED", message: "Could not validate this claim link." } }, { status: 500 });
  }
  if (!tokenRow) return NextResponse.json({ error: { code: "NOT_FOUND", message: "This claim link is invalid or was not found." } }, { status: 404 });
  const t = tokenRow as { participant_id: string; expires_at: string; used_at: string | null; revoked_at: string | null };
  if (t.revoked_at) return NextResponse.json({ error: { code: "REVOKED", message: "This claim link has been revoked. Ask the organizer for a new one." } }, { status: 410 });
  if (t.used_at) return NextResponse.json({ error: { code: "USED", message: "This claim link has already been used." } }, { status: 410 });
  if (new Date(t.expires_at).getTime() <= Date.now()) return NextResponse.json({ error: { code: "EXPIRED", message: "This claim link has expired. Ask the organizer for a new one." } }, { status: 410 });

  const { data: participant, error: pErr } = await admin
    .from("participants")
    .select("id,full_name,email,department,phone,onboarding_status,room_id")
    .eq("id", t.participant_id)
    .maybeSingle();
  if (pErr || !participant) return NextResponse.json({ error: { code: "NOT_FOUND", message: "This claim link is invalid." } }, { status: 404 });
  const p = participant as { full_name: string | null; email: string | null; department: string | null; phone: string | null; onboarding_status: string; room_id: string };
  if (p.onboarding_status === "JOINED_READY") {
    return NextResponse.json({ error: { code: "ALREADY_CLAIMED", message: "This participant has already completed registration." } }, { status: 409 });
  }

  const { data: room, error: rErr } = await admin
    .from("rooms")
    .select("name,group_name,slug,currency,budget,exchange_date,join_deadline,rules,status")
    .eq("id", p.room_id)
    .maybeSingle();
  if (rErr || !room) return NextResponse.json({ error: { code: "NOT_FOUND", message: "This claim link is invalid." } }, { status: 404 });
  const r = room as { name: string; group_name: string; slug: string; currency: string; budget: number; exchange_date: string; join_deadline: string; rules: string | null; status: string };
  const isOpen = r.status === "OPEN" && r.join_deadline >= new Date().toISOString().slice(0, 10);

  // Only expose minimal prefill data; do not expose IDs/token hash.
  const phonePrefill = typeof p.phone === "string" && !p.phone.startsWith("pending-email:") ? p.phone : "";
  return NextResponse.json({
    data: {
      room: {
        name: r.name, group_name: r.group_name, slug: r.slug, currency: r.currency,
        budget: Number(r.budget), exchange_date: r.exchange_date, join_deadline: r.join_deadline,
        rules: r.rules, isOpen,
      },
      participant: {
        full_name: p.full_name ?? "",
        email: p.email ?? "",
        department: p.department ?? "",
        phone: phonePrefill,
      },
    },
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function POST(request: Request, context: RouteContext) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: { code: "INVALID_TOKEN", message: "This claim link is invalid." } }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = participantJoinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Please fix the highlighted fields.", details: parsed.error.flatten() } }, { status: 400 });
  }

  let admin;
  try { admin = createAdminClient(); } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  const tokenHash = hashClaimToken(token);
  const { data: tokenRow, error: tokenErr } = await admin
    .from("participant_claim_tokens")
    .select("participant_id,expires_at,used_at,revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (tokenErr) {
    console.error("Claim token lookup failed", { message: tokenErr.message, code: tokenErr.code });
    return NextResponse.json({ error: { code: "LOOKUP_FAILED", message: "Could not validate this claim link." } }, { status: 500 });
  }
  if (!tokenRow) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "This claim link is invalid or was not found." } }, { status: 404 });
  }
  const t = tokenRow as { participant_id: string; expires_at: string; used_at: string | null; revoked_at: string | null };
  if (t.revoked_at) return NextResponse.json({ error: { code: "REVOKED", message: "This claim link has been revoked. Ask the organizer for a new one." } }, { status: 410 });
  if (t.used_at) return NextResponse.json({ error: { code: "USED", message: "This claim link has already been used." } }, { status: 410 });
  if (new Date(t.expires_at).getTime() <= Date.now()) return NextResponse.json({ error: { code: "EXPIRED", message: "This claim link has expired. Ask the organizer for a new one." } }, { status: 410 });

  const { data: participant, error: pErr } = await admin.from("participants").select("room_id").eq("id", t.participant_id).maybeSingle();
  if (pErr || !participant) return NextResponse.json({ error: { code: "NOT_FOUND", message: "This claim link is invalid." } }, { status: 404 });
  const { data: room, error: rErr } = await admin.from("rooms").select("slug,name").eq("id", (participant as { room_id: string }).room_id).maybeSingle();
  if (rErr || !room) return NextResponse.json({ error: { code: "NOT_FOUND", message: "This claim link is invalid." } }, { status: 404 });

  const p = parsed.data;
  const wishlistPayload = p.wishlist.map((item, index) => ({
    item_name: item.item_name,
    item_url: item.item_url || null,
    store_hint: item.store_hint || null,
    estimated_price: item.estimated_price ?? null,
    slot_number: index + 1,
  }));

  const { data: rpcData, error: rpcError } = await admin.rpc("claim_participant_for_room", {
    p_room_slug: (room as { slug: string; name: string }).slug,
    p_claim_token_hash: tokenHash,
    p_full_name: p.full_name,
    p_phone: p.phone,
    p_email: p.email || null,
    p_department: p.department || null,
    p_shirt_size: p.shirt_size || null,
    p_shoe_size: p.shoe_size || null,
    p_favourite_colours: p.favourite_colours,
    p_favourite_scents: p.favourite_scents,
    p_restrictions: p.restrictions || null,
    p_wishlist: wishlistPayload,
  });

  if (rpcError) {
    const msg = rpcError.message || "";
    const map: Record<string, { status: number; code: string; message: string }> = {
      CLAIM_TOKEN_NOT_FOUND: { status: 404, code: "NOT_FOUND", message: "This claim link is invalid." },
      CLAIM_TOKEN_REVOKED: { status: 410, code: "REVOKED", message: "This claim link has been revoked. Ask the organizer for a new one." },
      CLAIM_TOKEN_USED: { status: 410, code: "USED", message: "This claim link has already been used." },
      CLAIM_TOKEN_EXPIRED: { status: 410, code: "EXPIRED", message: "This claim link has expired. Ask the organizer for a new one." },
      ROOM_CLOSED: { status: 403, code: "ROOM_CLOSED", message: "This exchange is not currently accepting registrations." },
      DEADLINE_PASSED: { status: 403, code: "DEADLINE_PASSED", message: "The joining deadline has passed." },
      DUPLICATE_PHONE: { status: 409, code: "DUPLICATE_PHONE", message: "This WhatsApp number is already registered for this exchange." },
      ALREADY_CLAIMED: { status: 409, code: "ALREADY_CLAIMED", message: "This participant has already completed registration." },
      WISHLIST_REQUIRED: { status: 400, code: "VALIDATION_ERROR", message: "Add at least one wishlist item." },
    };
    for (const [k, v] of Object.entries(map)) {
      if (msg.includes(k)) return NextResponse.json({ error: { code: v.code, message: v.message } }, { status: v.status });
    }
    console.error("Claim participant failed", { message: rpcError.message, code: rpcError.code, details: rpcError.details });
    return NextResponse.json({ error: { code: "CLAIM_FAILED", message: "Could not complete your registration. Please try again." } }, { status: 500 });
  }

  const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
  return NextResponse.json({ data: { participantId: row?.participant_id ?? null, roomName: row?.room_name ?? (room as { name: string }).name, message: "You're in! Your registration is complete." } }, { status: 200 });
}
