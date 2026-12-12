import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganizer } from "@/lib/auth/requireOrganizer";
import { generateClaimToken, hashClaimToken } from "@/lib/tokens/claimToken";

interface RouteContext { params: Promise<{ id: string; participantId: string }>; }

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: Request, context: RouteContext) {
  const { id: roomId, participantId } = await context.params;
  if (!isUuid(roomId) || !isUuid(participantId)) {
    return NextResponse.json({ error: { code: "INVALID_ID", message: "Invalid room or participant ID." } }, { status: 400 });
  }

  const organizer = await getOrganizer();
  if (!organizer) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });

  const supabase = await createClient();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id,name,status,blind_mode,organiser_participates")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();
  if (roomError) {
    console.error("Claim-link room lookup failed", { message: roomError.message, code: roomError.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!room) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });
  const roomRow = room as { id: string; name: string; status: string; blind_mode: boolean; organiser_participates: boolean };
  if (roomRow.status === "DRAWN") {
    return NextResponse.json({ error: { code: "ROOM_DRAWN", message: "Claim links cannot be generated after the draw." } }, { status: 409 });
  }
  if (roomRow.status !== "OPEN") {
    return NextResponse.json({ error: { code: "ROOM_NOT_OPEN", message: "Claim links can only be generated while the room is open." } }, { status: 409 });
  }

  const { data: participant, error: participantError } = await supabase
    .from("participants")
    .select("id,full_name,phone,email,onboarding_status")
    .eq("id", participantId)
    .eq("room_id", roomId)
    .maybeSingle();
  if (participantError) {
    console.error("Claim-link participant lookup failed", { message: participantError.message, code: participantError.code });
    return NextResponse.json({ error: { code: "PARTICIPANT_LOOKUP_FAILED", message: "Could not load participant." } }, { status: 500 });
  }
  if (!participant) return NextResponse.json({ error: { code: "PARTICIPANT_NOT_IN_ROOM", message: "Participant not found in this room." } }, { status: 404 });
  const p = participant as { id: string; full_name: string; phone: string | null; email: string | null; onboarding_status: string };
  if (p.onboarding_status === "JOINED_READY") {
    return NextResponse.json({ error: { code: "ALREADY_COMPLETE", message: "This participant has already completed registration." } }, { status: 409 });
  }

  // Strict blind mode safeguard applies to participant-specific links too (would reveal/target a participant).
  if (roomRow.blind_mode && roomRow.organiser_participates) {
    return NextResponse.json({
      error: {
        code: "BLIND_MODE_UNSUPPORTED",
        message: "Participant-specific claim links cannot be shown because strict blind mode with a participating organizer is unsupported without a private delivery channel.",
      },
    }, { status: 409 });
  }

  let admin;
  try { admin = createAdminClient(); } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  const token = generateClaimToken();
  const tokenHash = hashClaimToken(token);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  // Revoke previous active claim tokens for this participant (server-only).
  const { error: revokeError } = await admin
    .from("participant_claim_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("participant_id", participantId)
    .is("used_at", null)
    .is("revoked_at", null);
  if (revokeError) {
    console.error("Claim token revoke failed", { message: revokeError.message, code: revokeError.code });
    return NextResponse.json({ error: { code: "CLAIM_LINK_FAILED", message: "Could not generate claim link." } }, { status: 500 });
  }

  const { error: insertError } = await admin.from("participant_claim_tokens").insert({
    participant_id: participantId,
    token_hash: tokenHash,
    expires_at: expiresAt,
    created_by: organizer.id,
  });
  if (insertError) {
    console.error("Claim token insert failed", { message: insertError.message, code: insertError.code });
    return NextResponse.json({ error: { code: "CLAIM_LINK_FAILED", message: "Could not generate claim link." } }, { status: 500 });
  }

  await admin.from("audit_logs").insert({
    room_id: roomId,
    actor_id: organizer.id,
    action: "PARTICIPANT_CLAIM_LINK_GENERATED",
    metadata: { participant_id: participantId },
  });

  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const claimUrl = `${origin}/claim/${token}`;

  return NextResponse.json({
    data: {
      participantId,
      participantName: p.full_name,
      claimUrl,
      expiresAt,
      message: "Claim link generated. Previous unused claim links for this participant were revoked. Share this link manually.",
    },
  }, { status: 201 });
}
