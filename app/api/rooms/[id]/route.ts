import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganizer } from "@/lib/auth/requireOrganizer";
import { updateRoomSchema } from "@/lib/validation/room";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function toDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ["OPEN", "LOCKED", "CANCELLED"],
  OPEN: ["OPEN", "LOCKED", "CANCELLED"],
  LOCKED: ["OPEN", "LOCKED", "CANCELLED"],
  DRAWN: ["DRAWN", "COMPLETED", "CANCELLED"],
  COMPLETED: ["COMPLETED"],
  CANCELLED: ["CANCELLED"],
};

export async function GET(_request: Request, context: RouteContext) {
  const { id: roomId } = await context.params;
  if (!isUuid(roomId)) {
    return NextResponse.json({ error: { code: "INVALID_ROOM_ID", message: "Invalid room ID." } }, { status: 400 });
  }

  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });
  }

  const supabase = await createClient();
  const { data: room, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();

  if (error) {
    console.error("Get room failed", { message: error.message, code: error.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!room) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });
  }

  return NextResponse.json({ data: { room } });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id: roomId } = await context.params;
  if (!isUuid(roomId)) {
    return NextResponse.json({ error: { code: "INVALID_ROOM_ID", message: "Invalid room ID." } }, { status: 400 });
  }

  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid room settings.", details: parsed.error.flatten() } },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("rooms")
    .select("id,status,exchange_date,join_deadline")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();

  if (fetchError) {
    console.error("Room update lookup failed", { message: fetchError.message, code: fetchError.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });
  }

  const payload = parsed.data;
  const currentStatus = String(existing.status);

  if (payload.status && payload.status !== currentStatus) {
    const allowed = ALLOWED_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(payload.status)) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_STATUS_TRANSITION",
            message: `Cannot change room status from ${currentStatus} to ${payload.status}.`,
          },
        },
        { status: 409 },
      );
    }
  }

  const nextExchangeDate = payload.exchange_date ? toDateOnly(payload.exchange_date) : String(existing.exchange_date);
  const nextJoinDeadline = payload.join_deadline ? toDateOnly(payload.join_deadline) : String(existing.join_deadline);

  if (nextJoinDeadline > nextExchangeDate) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Joining deadline cannot be later than the exchange date.",
        },
      },
      { status: 400 },
    );
  }

  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (payload.name !== undefined) updateFields.name = payload.name;
  if (payload.group_name !== undefined) updateFields.group_name = payload.group_name;
  if (payload.budget !== undefined) updateFields.budget = payload.budget;
  if (payload.currency !== undefined) updateFields.currency = payload.currency;
  if (payload.exchange_date !== undefined) updateFields.exchange_date = nextExchangeDate;
  if (payload.join_deadline !== undefined) updateFields.join_deadline = nextJoinDeadline;
  if (payload.rules !== undefined) updateFields.rules = payload.rules ? payload.rules : null;
  if (payload.status !== undefined) updateFields.status = payload.status;

  const { data: updated, error: updateError } = await supabase
    .from("rooms")
    .update(updateFields)
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .select("*")
    .single();

  if (updateError || !updated) {
    console.error("Room update failed", { message: updateError?.message, code: updateError?.code });
    return NextResponse.json(
      { error: { code: "ROOM_UPDATE_FAILED", message: "Could not update room settings." } },
      { status: 500 },
    );
  }

  // If cancelled after draw, revoke active match tokens so cancelled room links stop working.
  if (payload.status === "CANCELLED") {
    try {
      const admin = createAdminClient();
      const { data: parts } = await admin.from("participants").select("id").eq("room_id", roomId);
      const partIds = ((parts ?? []) as Array<{ id: string }>).map((p) => p.id);
      if (partIds.length > 0) {
        await admin
          .from("match_tokens")
          .update({ revoked_at: new Date().toISOString() })
          .in("participant_id", partIds)
          .is("revoked_at", null);
      }
      await admin.from("audit_logs").insert({
        room_id: roomId,
        actor_id: organizer.id,
        action: "ROOM_CANCELLED",
        metadata: { previous_status: currentStatus },
      });
    } catch (err) {
      console.error("Post-cancel cleanup failed", err);
    }
  }

  return NextResponse.json({ data: { room: updated } });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id: roomId } = await context.params;
  if (!isUuid(roomId)) {
    return NextResponse.json({ error: { code: "INVALID_ROOM_ID", message: "Invalid room ID." } }, { status: 400 });
  }

  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });
  }

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("rooms")
    .delete()
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Room delete failed", { message: error.message, code: error.code });
    return NextResponse.json(
      { error: { code: "ROOM_DELETE_FAILED", message: "Could not delete room." } },
      { status: 500 },
    );
  }
  if (!deleted) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });
  }

  return NextResponse.json({ data: { deletedId: deleted.id } });
}
