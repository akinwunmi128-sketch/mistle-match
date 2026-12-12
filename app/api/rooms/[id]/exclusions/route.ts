import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganizer } from "@/lib/auth/requireOrganizer";

interface RouteContext {
  params: Promise<{ id: string }>;
}

type ExclusionRow = {
  id: string;
  participant_a: string;
  participant_b: string;
  created_at: string;
};

function mapExclusionRpcError(message: string): { status: number; code: string; message: string } | null {
  const map: Record<string, { status: number; code: string; message: string }> = {
    ROOM_NOT_FOUND: { status: 404, code: "NOT_FOUND", message: "Room not found." },
    FORBIDDEN: { status: 403, code: "FORBIDDEN", message: "You do not have access to this room." },
    ROOM_DRAWN: { status: 409, code: "ROOM_DRAWN", message: "Exclusions cannot be changed after the draw." },
    ROOM_NOT_OPEN: { status: 409, code: "ROOM_NOT_OPEN", message: "Exclusions can only be changed while the room is open." },
    INVALID_PARTICIPANTS: { status: 400, code: "VALIDATION_ERROR", message: "Two different participants are required." },
    PARTICIPANTS_NOT_IN_ROOM: { status: 400, code: "INVALID_PARTICIPANTS", message: "Both participants must belong to this room." },
  };
  for (const [key, val] of Object.entries(map)) {
    if (message.includes(key)) return val;
  }
  return null;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id: roomId } = await context.params;
  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });
  }

  const supabase = await createClient();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();

  if (roomError) {
    console.error("Exclusions room lookup failed", { message: roomError.message, code: roomError.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!room) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("exclusions")
    .select("id,participant_a,participant_b,created_at")
    .eq("room_id", roomId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("List exclusions failed", { message: error.message, code: error.code });
    return NextResponse.json({ error: { code: "EXCLUSION_LIST_FAILED", message: "Could not load exclusions." } }, { status: 500 });
  }

  return NextResponse.json({ data: { exclusions: (data ?? []) as ExclusionRow[] } });
}

export async function POST(request: Request, context: RouteContext) {
  const { id: roomId } = await context.params;
  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { participantAId?: string; participantBId?: string } | null;
  const participantAId = body?.participantAId;
  const participantBId = body?.participantBId;
  if (!participantAId || !participantBId || typeof participantAId !== "string" || typeof participantBId !== "string") {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Two participants are required." } }, { status: 400 });
  }
  if (participantAId === participantBId) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "A participant cannot be excluded from themselves." } }, { status: 400 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  // Atomic: RPC locks room row and verifies ownership + OPEN status in same transaction as insert.
  const { data, error } = await admin.rpc("create_room_exclusion", {
    p_room_id: roomId,
    p_organiser_id: organizer.id,
    p_participant_a: participantAId,
    p_participant_b: participantBId,
  });

  if (error) {
    if (error.code === "23505" || /duplicate key|unique/i.test(error.message || "")) {
      return NextResponse.json({ error: { code: "EXCLUSION_EXISTS", message: "This exclusion already exists." } }, { status: 409 });
    }
    const mapped = mapExclusionRpcError(error.message || "");
    if (mapped) {
      return NextResponse.json({ error: { code: mapped.code, message: mapped.message } }, { status: mapped.status });
    }
    console.error("Create exclusion failed", { message: error.message, code: error.code, details: error.details });
    return NextResponse.json({ error: { code: "EXCLUSION_CREATE_FAILED", message: "Could not create exclusion." } }, { status: 500 });
  }

  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ data: { exclusion: row as ExclusionRow } }, { status: 201 });
}
