import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganizer } from "@/lib/auth/requireOrganizer";
import { generateMatchToken, hashMatchToken } from "@/lib/tokens/matchToken";

interface RouteContext {
  params: Promise<{ id: string }>;
}

type RoomRow = {
  id: string;
  organiser_id: string;
  name: string;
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

  const body = (await request.json().catch(() => null)) as { assignments?: Array<{ giver_id?: string; receiver_id?: string }> } | null;
  const rawAssignments = body?.assignments;
  if (!Array.isArray(rawAssignments) || rawAssignments.length === 0) {
    return NextResponse.json({ error: { code: "INVALID_BODY", message: "Provide manual assignments before locking the draw." } }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id,organiser_id,name,status,blind_mode,organiser_participates")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();

  if (roomError) {
    console.error("Manual draw room lookup failed", { message: roomError.message, code: roomError.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!room) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });
  }

  const roomRow = room as RoomRow;
  if (roomRow.status === "DRAWN") {
    return NextResponse.json({ error: { code: "ALREADY_DRAWN", message: "This room has already been drawn." } }, { status: 409 });
  }
  if (roomRow.status !== "OPEN" && roomRow.status !== "DRAFT") {
    return NextResponse.json({ error: { code: "ROOM_NOT_OPEN", message: "The room must be open before running the draw." } }, { status: 409 });
  }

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
    console.error("Manual draw participants lookup failed", { message: participantsError.message, code: participantsError.code });
    return NextResponse.json({ error: { code: "PARTICIPANT_LOOKUP_FAILED", message: "Could not load participants." } }, { status: 500 });
  }

  const participantRows = (participants ?? []) as ParticipantRow[];
  if (participantRows.length < 2) {
    return NextResponse.json({ error: { code: "INSUFFICIENT_PARTICIPANTS", message: "At least two participants are required to run a draw." } }, { status: 400 });
  }

  const incomplete = participantRows.filter((p) => p.onboarding_status !== "JOINED_READY");
  if (incomplete.length > 0) {
    return NextResponse.json(
      { error: { code: "INCOMPLETE_PARTICIPANTS", message: "All participants must have completed registration and at least one wishlist item before the draw.", details: { incompleteCount: incomplete.length } } },
      { status: 400 },
    );
  }

  const participantIds = participantRows.map((p) => p.id);
  const participantIdSet = new Set(participantIds);
  const seenGivers = new Set<string>();
  const seenReceivers = new Set<string>();
  const normalizedAssignments: Array<{ giver_id: string; receiver_id: string }> = [];

  for (const row of rawAssignments) {
    const giverId = row?.giver_id?.trim() ?? "";
    const receiverId = row?.receiver_id?.trim() ?? "";
    if (!isUuid(giverId) || !isUuid(receiverId)) {
      return NextResponse.json({ error: { code: "INVALID_ASSIGNMENTS", message: "Each manual assignment must include valid participants." } }, { status: 400 });
    }
    if (!participantIdSet.has(giverId) || !participantIdSet.has(receiverId)) {
      return NextResponse.json({ error: { code: "ASSIGNMENT_MEMBER_INVALID", message: "Assignments must only include participants from this room." } }, { status: 400 });
    }
    if (giverId === receiverId) {
      return NextResponse.json({ error: { code: "SELF_ASSIGNMENT", message: "A participant cannot be assigned to themselves." } }, { status: 400 });
    }
    if (seenGivers.has(giverId) || seenReceivers.has(receiverId)) {
      return NextResponse.json({ error: { code: "DUPLICATE_ASSIGNMENT", message: "Each participant must be used once as giver and once as receiver." } }, { status: 400 });
    }
    seenGivers.add(giverId);
    seenReceivers.add(receiverId);
    normalizedAssignments.push({ giver_id: giverId, receiver_id: receiverId });
  }

  if (normalizedAssignments.length !== participantIds.length || seenGivers.size !== participantIds.length || seenReceivers.size !== participantIds.length) {
    return NextResponse.json({ error: { code: "ASSIGNMENT_INCOMPLETE", message: "Select one recipient for every participant before locking matches." } }, { status: 400 });
  }

  const { data: exclusions, error: exclusionsError } = await supabase
    .from("exclusions")
    .select("participant_a,participant_b")
    .eq("room_id", roomId);

  if (exclusionsError) {
    console.error("Manual draw exclusions lookup failed", { message: exclusionsError.message, code: exclusionsError.code });
    return NextResponse.json({ error: { code: "EXCLUSION_LOOKUP_FAILED", message: "Could not load exclusions." } }, { status: 500 });
  }

  const exclusionRows = (exclusions ?? []) as ExclusionRow[];
  const exclusionSet = new Set(exclusionRows.map((e) => [e.participant_a, e.participant_b].sort().join(":")));
  const conflict = normalizedAssignments.find((a) => exclusionSet.has([a.giver_id, a.receiver_id].sort().join(":")));
  if (conflict) {
    return NextResponse.json({ error: { code: "EXCLUSION_VIOLATION", message: "One or more manual matches conflict with an exclusion rule. Please adjust the pairings." } }, { status: 409 });
  }

  const origin = getOrigin(request);
  const tokenRows: Array<{ participant_id: string; token_hash: string }> = [];
  const distributionLinks: Array<{ participantId: string; name: string; phone: string; matchUrl: string }> = [];

  for (const p of participantRows) {
    const token = generateMatchToken();
    tokenRows.push({ participant_id: p.id, token_hash: hashMatchToken(token) });
    distributionLinks.push({ participantId: p.id, name: p.full_name, phone: p.phone, matchUrl: `${origin}/match/${token}` });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  const { error: rpcError } = await admin.rpc("save_manual_draw_room", {
    p_room_id: roomId,
    p_organiser_id: organizer.id,
    p_assignments: normalizedAssignments,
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
      ASSIGNMENT_INCOMPLETE: { status: 400, code: "ASSIGNMENT_INCOMPLETE", message: "Select one recipient for every participant before locking matches." },
      SELF_ASSIGNMENT: { status: 400, code: "SELF_ASSIGNMENT", message: "A participant cannot be assigned to themselves." },
      ASSIGNMENT_MEMBER_INVALID: { status: 400, code: "ASSIGNMENT_MEMBER_INVALID", message: "Assignments must only include participants from this room." },
      EXCLUSION_VIOLATION: { status: 409, code: "EXCLUSION_VIOLATION", message: "One or more manual matches conflict with an exclusion rule. Please adjust the pairings." },
      INVALID_TOKENS: { status: 500, code: "DRAW_FAILED", message: "Could not prepare private match links." },
    };
    for (const [key, val] of Object.entries(map)) {
      if (msg.includes(key)) {
        return NextResponse.json({ error: { code: val.code, message: val.message } }, { status: val.status });
      }
    }
    console.error("save_manual_draw_room RPC failed", { message: rpcError.message, code: rpcError.code, details: rpcError.details });
    return NextResponse.json({ error: { code: "DRAW_FAILED", message: "Could not complete the manual draw. Please try again." } }, { status: 500 });
  }

  const blindParticipantOrganizer = roomRow.blind_mode && roomRow.organiser_participates;
  return NextResponse.json(
    {
      data: {
        roomId: roomRow.id,
        roomName: roomRow.name,
        status: "DRAWN",
        participantCount: participantRows.length,
        blindMode: roomRow.blind_mode,
        organiserParticipates: roomRow.organiser_participates,
        mode: "manual",
        participantLinks: blindParticipantOrganizer
          ? []
          : distributionLinks.map(({ participantId, name, phone, matchUrl }) => ({ participantId, name, phone, matchUrl })),
        linksWithheld: blindParticipantOrganizer,
        message: blindParticipantOrganizer
          ? "Manual draw complete. Private match links were generated, but this app cannot safely show organizer-distributed links when the organizer is also a participant."
          : "Manual draw complete. Private links are ready for distribution.",
      },
    },
    { status: 201 },
  );
}
