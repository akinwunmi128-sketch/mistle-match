import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganizer } from "@/lib/auth/requireOrganizer";
import { generateMatchToken, hashMatchToken } from "@/lib/tokens/matchToken";

interface RouteContext {
  params: Promise<{ id: string; participantId: string }>;
}

type RoomRow = {
  id: string;
  name: string;
  status: string;
  blind_mode: boolean;
  organiser_participates: boolean;
};

type ParticipantRow = {
  id: string;
  full_name: string;
  phone: string;
};

function getOrigin(request: Request): string {
  return process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: Request, context: RouteContext) {
  const { id: roomId, participantId } = await context.params;
  if (!isUuid(roomId) || !isUuid(participantId)) {
    return NextResponse.json({ error: { code: "INVALID_ID", message: "Invalid room or participant ID." } }, { status: 400 });
  }

  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });
  }

  // Authenticated owner-scoped read (RLS) for room + participant display info.
  const supabase = await createClient();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id,name,status,blind_mode,organiser_participates")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();

  if (roomError) {
    console.error("Recover-link room lookup failed", { message: roomError.message, code: roomError.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!room) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });
  }

  const roomRow = room as RoomRow;
  if (roomRow.status !== "DRAWN") {
    return NextResponse.json(
      { error: { code: "DRAW_NOT_COMPLETED", message: "A match link can only be regenerated after the draw is completed." } },
      { status: 409 },
    );
  }

  // Preserve blind-mode safeguard: a participating blind organizer must not receive replacement links.
  if (roomRow.blind_mode && roomRow.organiser_participates) {
    return NextResponse.json(
      {
        error: {
          code: "BLIND_MODE_UNSUPPORTED",
          message:
            "Strict blind mode is not supported when the organizer is also a participant. Replacement links cannot be shown because this app has no private participant delivery channel and does not send WhatsApp messages automatically.",
        },
      },
      { status: 409 },
    );
  }

  const { data: participant, error: participantError } = await supabase
    .from("participants")
    .select("id,full_name,phone")
    .eq("id", participantId)
    .eq("room_id", roomId)
    .maybeSingle();

  if (participantError) {
    console.error("Recover-link participant lookup failed", { message: participantError.message, code: participantError.code });
    return NextResponse.json({ error: { code: "PARTICIPANT_LOOKUP_FAILED", message: "Could not load participant." } }, { status: 500 });
  }
  if (!participant) {
    return NextResponse.json({ error: { code: "PARTICIPANT_NOT_IN_ROOM", message: "Participant not found in this room." } }, { status: 404 });
  }

  const p = participant as ParticipantRow;
  const token = generateMatchToken();
  const tokenHash = hashMatchToken(token);

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  // Atomic: verifies ownership+drawn state+participant membership, revokes old tokens, inserts new hash.
  const { error: rpcError } = await admin.rpc("recover_match_link", {
    p_room_id: roomId,
    p_organiser_id: organizer.id,
    p_participant_id: participantId,
    p_token_hash: tokenHash,
  });

  if (rpcError) {
    const msg = rpcError.message || "";
    const map: Record<string, { status: number; code: string; message: string }> = {
      ROOM_NOT_FOUND: { status: 404, code: "NOT_FOUND", message: "Room not found." },
      FORBIDDEN: { status: 403, code: "FORBIDDEN", message: "You do not have access to this room." },
      DRAW_NOT_COMPLETED: { status: 409, code: "DRAW_NOT_COMPLETED", message: "A match link can only be regenerated after the draw is completed." },
      PARTICIPANT_NOT_IN_ROOM: { status: 404, code: "PARTICIPANT_NOT_IN_ROOM", message: "Participant not found in this room." },
      ASSIGNMENT_NOT_FOUND: { status: 409, code: "ASSIGNMENT_NOT_FOUND", message: "No assignment found for this participant." },
      INVALID_TOKEN_HASH: { status: 500, code: "RECOVERY_FAILED", message: "Could not generate a replacement link." },
    };
    for (const [key, val] of Object.entries(map)) {
      if (msg.includes(key)) {
        return NextResponse.json({ error: { code: val.code, message: val.message } }, { status: val.status });
      }
    }
    console.error("recover_match_link RPC failed", { message: rpcError.message, code: rpcError.code, details: rpcError.details });
    return NextResponse.json({ error: { code: "RECOVERY_FAILED", message: "Could not regenerate the match link." } }, { status: 500 });
  }

  const origin = getOrigin(request);
  const matchUrl = `${origin}/match/${token}`;

  // Return only the selected participant's replacement link (no assignment/recipient mapping).
  return NextResponse.json(
    {
      data: {
        roomId: roomRow.id,
        participantId: p.id,
        participantName: p.full_name,
        participantPhone: p.phone,
        matchUrl,
        message:
          "Replacement link generated. The previous link for this participant is now invalid. Share this new link manually (copy/paste).",
      },
    },
    { status: 201 },
  );
}
