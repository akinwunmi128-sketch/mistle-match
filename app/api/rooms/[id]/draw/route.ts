import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganizer } from "@/lib/auth/requireOrganizer";
import { generateAssignments, DrawError } from "@/lib/matching/draw";
import { generateMatchToken, hashMatchToken } from "@/lib/tokens/matchToken";

interface RouteContext {
  params: Promise<{ id: string }>;
}

type RoomRow = {
  id: string;
  organiser_id: string;
  name: string;
  slug: string;
  status: string;
  blind_mode: boolean;
  organiser_participates: boolean;
};

type ParticipantRow = {
  id: string;
  full_name: string;
  phone: string;
  onboarding_status: string;
};

type ExclusionRow = {
  participant_a: string;
  participant_b: string;
};

function getOrigin(request: Request): string {
  return process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: Request, context: RouteContext) {
  const { id: roomId } = await context.params;
  if (!isUuid(roomId)) {
    return NextResponse.json({ error: { code: "INVALID_ROOM_ID", message: "Invalid room ID." } }, { status: 400 });
  }

  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });
  }

  // Authenticated read (RLS) to verify ownership and room state.
  const supabase = await createClient();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id,organiser_id,name,slug,status,blind_mode,organiser_participates")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();

  if (roomError) {
    console.error("Draw room lookup failed", { message: roomError.message, code: roomError.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!room) {
    // Either not found or not owned.
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });
  }

  const roomRow = room as RoomRow;
  if (roomRow.status === "DRAWN") {
    return NextResponse.json({ error: { code: "ALREADY_DRAWN", message: "This room has already been drawn." } }, { status: 409 });
  }
  if (roomRow.status !== "OPEN") {
    return NextResponse.json({ error: { code: "ROOM_NOT_OPEN", message: "The room must be open before running the draw." } }, { status: 409 });
  }

  // Strict blind mode cannot be safely supported when the organizer is also a participant:
  // there is no private participant delivery channel and no automated WhatsApp sending, so any
  // organizer-visible distribution path would leak other participants' links.
  if (roomRow.blind_mode && roomRow.organiser_participates) {
    return NextResponse.json(
      {
        error: {
          code: "BLIND_MODE_UNSUPPORTED",
          message:
            "Strict blind mode is not supported when the organizer is also a participant because this app has no private participant delivery channel and does not send WhatsApp messages automatically. Use a non-participating organizer, or turn off organizer participation before draw.",
        },
      },
      { status: 409 },
    );
  }

  const { data: participants, error: participantsError } = await supabase
    .from("participants")
    .select("id,full_name,phone,onboarding_status")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true });

  if (participantsError) {
    console.error("Draw participants lookup failed", { message: participantsError.message, code: participantsError.code });
    return NextResponse.json({ error: { code: "PARTICIPANT_LOOKUP_FAILED", message: "Could not load participants." } }, { status: 500 });
  }

  const participantRows = (participants ?? []) as ParticipantRow[];
  if (participantRows.length < 2) {
    return NextResponse.json(
      { error: { code: "INSUFFICIENT_PARTICIPANTS", message: "At least two participants are required to run a draw." } },
      { status: 400 },
    );
  }

  const incomplete = participantRows.filter((p) => p.onboarding_status !== "JOINED_READY");
  if (incomplete.length > 0) {
    return NextResponse.json(
      {
        error: {
          code: "INCOMPLETE_PARTICIPANTS",
          message: "All participants must have completed registration and at least one wishlist item before the draw.",
          details: { incompleteCount: incomplete.length },
        },
      },
      { status: 400 },
    );
  }

  const { data: exclusions, error: exclusionsError } = await supabase
    .from("exclusions")
    .select("participant_a,participant_b")
    .eq("room_id", roomId);

  if (exclusionsError) {
    console.error("Draw exclusions lookup failed", { message: exclusionsError.message, code: exclusionsError.code });
    return NextResponse.json({ error: { code: "EXCLUSION_LOOKUP_FAILED", message: "Could not load exclusions." } }, { status: 500 });
  }

  const participantIds = participantRows.map((p) => p.id);
  const participantIdSet = new Set(participantIds);
  const exclusionRows = (exclusions ?? []) as ExclusionRow[];
  const validExclusions = exclusionRows.filter((e) => participantIdSet.has(e.participant_a) && participantIdSet.has(e.participant_b));

  let result;
  try {
    result = generateAssignments({
      participantIds,
      exclusions: validExclusions.map((e) => [e.participant_a, e.participant_b]),
    });
  } catch (err) {
    if (err instanceof DrawError) {
      if (err.code === "NO_VALID_MATCH") {
        return NextResponse.json(
          {
            error: {
              code: "NO_VALID_MATCH",
              message:
                "Unable to generate a valid Secret Santa arrangement with the current exclusion rules. Please review your exclusions or participant list.",
            },
          },
          { status: 409 },
        );
      }
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: 400 });
    }
    console.error("Draw generation failed", err);
    return NextResponse.json({ error: { code: "DRAW_FAILED", message: "Could not generate the draw." } }, { status: 500 });
  }

  // Defensive validation before persistence.
  const receivers = new Set<string>();
  for (const giverId of participantIds) {
    const receiverId = result.assignments.get(giverId);
    if (!receiverId || !participantIdSet.has(receiverId) || receiverId === giverId || receivers.has(receiverId)) {
      return NextResponse.json({ error: { code: "DRAW_INVALID", message: "Generated assignment failed validation." } }, { status: 500 });
    }
    receivers.add(receiverId);
  }
  if (receivers.size !== participantIds.length || result.assignments.size !== participantIds.length) {
    return NextResponse.json({ error: { code: "DRAW_INVALID", message: "Generated assignment failed validation." } }, { status: 500 });
  }

  // Generate private tokens server-side (raw token returned once; only hash persisted).
  const origin = getOrigin(request);
  const tokenRows: Array<{ participant_id: string; token_hash: string }> = [];
  const distributionLinks: Array<{ participantId: string; name: string; phone: string; matchUrl: string }> = [];

  for (const p of participantRows) {
    const token = generateMatchToken();
    tokenRows.push({ participant_id: p.id, token_hash: hashMatchToken(token) });
    distributionLinks.push({
      participantId: p.id,
      name: p.full_name,
      phone: p.phone,
      matchUrl: `${origin}/match/${token}`,
    });
  }

  const assignmentRows = participantIds.map((giverId) => ({
    giver_id: giverId,
    receiver_id: result.assignments.get(giverId) as string,
  }));

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  const { error: rpcError } = await admin.rpc("draw_room", {
    p_room_id: roomId,
    p_organiser_id: organizer.id,
    p_assignments: assignmentRows,
    p_match_tokens: tokenRows,
  });

  if (rpcError) {
    const msg = rpcError.message || "";
    const map: Record<string, { status: number; code: string; message: string }> = {
      ROOM_NOT_FOUND: { status: 404, code: "NOT_FOUND", message: "Room not found." },
      FORBIDDEN: { status: 403, code: "FORBIDDEN", message: "You do not have access to this room." },
      ALREADY_DRAWN: { status: 409, code: "ALREADY_DRAWN", message: "This room has already been drawn." },
      ROOM_NOT_OPEN: { status: 409, code: "ROOM_NOT_OPEN", message: "The room must be open before running the draw." },
      INSUFFICIENT_PARTICIPANTS: { status: 400, code: "INSUFFICIENT_PARTICIPANTS", message: "At least two participants are required to run a draw." },
      INCOMPLETE_PARTICIPANTS: { status: 400, code: "INCOMPLETE_PARTICIPANTS", message: "All participants must have completed registration and at least one wishlist item before the draw." },
      ASSIGNMENT_INCOMPLETE: { status: 500, code: "DRAW_INVALID", message: "Generated assignment failed validation." },
      SELF_ASSIGNMENT: { status: 500, code: "DRAW_INVALID", message: "Generated assignment failed validation." },
      ASSIGNMENT_MEMBER_INVALID: { status: 500, code: "DRAW_INVALID", message: "Generated assignment failed validation." },
      EXCLUSION_VIOLATION: { status: 409, code: "NO_VALID_MATCH", message: "The generated draw conflicted with exclusions. Please try again." },
      INVALID_TOKENS: { status: 500, code: "DRAW_FAILED", message: "Could not prepare private match links." },
    };
    for (const [key, val] of Object.entries(map)) {
      if (msg.includes(key)) {
        return NextResponse.json({ error: { code: val.code, message: val.message } }, { status: val.status });
      }
    }
    console.error("draw_room RPC failed", { message: rpcError.message, code: rpcError.code, details: rpcError.details });
    return NextResponse.json({ error: { code: "DRAW_FAILED", message: "Could not complete the draw. Please try again." } }, { status: 500 });
  }

  // Safety: never return recipient mappings.
  // Limitation: if the organizer is also a participant, returning participant-identified private links
  // would let that organizer open someone else's link. The app has no private participant delivery
  // channel (and no automated WhatsApp sending), so strict blind-organizer self-participation cannot be
  // supported yet. In that case we only confirm the draw succeeded.
  const blindParticipantOrganizer = roomRow.blind_mode && roomRow.organiser_participates;
  const responseData: Record<string, unknown> = {
    roomId: roomRow.id,
    roomName: roomRow.name,
    status: "DRAWN",
    participantCount: participantRows.length,
    blindMode: roomRow.blind_mode,
    organiserParticipates: roomRow.organiser_participates,
    participantLinks: blindParticipantOrganizer
      ? []
      : distributionLinks.map(({ participantId, name, phone, matchUrl }) => ({
          participantId,
          name,
          phone,
          matchUrl,
        })),
    linksWithheld: blindParticipantOrganizer,
    message: blindParticipantOrganizer
      ? "Draw complete. Private match links were generated, but this app cannot safely show organizer-distributed links when the organizer is also a participant (no private participant delivery channel and no automated WhatsApp sending). A product decision is required before strict blind-mode self-participation is supported."
      : "Draw complete. Private links are ready for distribution.",
  };

  return NextResponse.json({ data: responseData }, { status: 201 });
}
