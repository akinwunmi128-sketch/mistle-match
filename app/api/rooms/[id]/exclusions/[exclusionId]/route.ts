import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganizer } from "@/lib/auth/requireOrganizer";

interface RouteContext {
  params: Promise<{ id: string; exclusionId: string }>;
}

function mapExclusionRpcError(message: string): { status: number; code: string; message: string } | null {
  const map: Record<string, { status: number; code: string; message: string }> = {
    ROOM_NOT_FOUND: { status: 404, code: "NOT_FOUND", message: "Room not found." },
    FORBIDDEN: { status: 403, code: "FORBIDDEN", message: "You do not have access to this room." },
    ROOM_DRAWN: { status: 409, code: "ROOM_DRAWN", message: "Exclusions cannot be changed after the draw." },
    ROOM_NOT_OPEN: { status: 409, code: "ROOM_NOT_OPEN", message: "Exclusions can only be changed while the room is open." },
  };
  for (const [key, val] of Object.entries(map)) {
    if (message.includes(key)) return val;
  }
  return null;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id: roomId, exclusionId } = await context.params;
  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  // Atomic: RPC locks room row and verifies ownership + OPEN status in same transaction as delete.
  const { data, error } = await admin.rpc("delete_room_exclusion", {
    p_room_id: roomId,
    p_organiser_id: organizer.id,
    p_exclusion_id: exclusionId,
  });

  if (error) {
    const mapped = mapExclusionRpcError(error.message || "");
    if (mapped) {
      return NextResponse.json({ error: { code: mapped.code, message: mapped.message } }, { status: mapped.status });
    }
    console.error("Delete exclusion failed", { message: error.message, code: error.code, details: error.details });
    return NextResponse.json({ error: { code: "EXCLUSION_DELETE_FAILED", message: "Could not remove exclusion." } }, { status: 500 });
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Exclusion not found." } }, { status: 404 });
  }

  return NextResponse.json({ data: { deleted: true } });
}
