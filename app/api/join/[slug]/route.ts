import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { participantJoinSchema, type PublicRoom } from "@/lib/validation/participant";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

type PublicRoomRow = PublicRoom & { join_deadline: string };

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function isMissingRpc(error: { message?: string; code?: string }) {
  const msg = (error.message || "").toLowerCase();
  return error.code === "PGRST202" || (msg.includes("function") && msg.includes("does not exist"));
}

function isPermissionError(error: { message?: string; code?: string }) {
  const msg = (error.message || "").toLowerCase();
  return error.code === "42501" || msg.includes("permission denied");
}

function roomNotOpenResponse(status: string, joinDeadline: string) {
  const closed = status !== "OPEN";
  const deadlinePassed = joinDeadline < todayIsoDate();
  if (deadlinePassed) {
    return NextResponse.json(
      { error: { code: "DEADLINE_PASSED", message: "This exchange is no longer accepting new participants (deadline passed)." } },
      { status: 403 },
    );
  }
  if (closed) {
    return NextResponse.json(
      { error: { code: "ROOM_CLOSED", message: "This exchange is not currently accepting new participants." } },
      { status: 403 },
    );
  }
  return null;
}

function selectPublicRoom() {
  return "name,group_name,slug,currency,budget,exchange_date,join_deadline,rules,status";
}

async function lookupRoomBySlug(admin: ReturnType<typeof createAdminClient>, slug: string) {
  const rpc = await admin.rpc("get_public_room_by_slug", { p_slug: slug });
  if (!rpc.error) {
    const row = Array.isArray(rpc.data) ? rpc.data[0] : rpc.data;
    return { room: (row as PublicRoomRow | null) ?? null, error: null as { message?: string; code?: string; details?: string; hint?: string } | null, source: "rpc" as const };
  }
  if (!isMissingRpc(rpc.error)) {
    return { room: null, error: rpc.error, source: "rpc" as const };
  }
  const { data, error } = await admin
    .from("rooms")
    .select(selectPublicRoom())
    .eq("slug", slug)
    .maybeSingle();
  return { room: (data as unknown as PublicRoomRow | null) ?? null, error, source: "table" as const };
}

export async function GET(_request: Request, context: RouteContext) {
  const { slug } = await context.params;
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } },
      { status: 500 },
    );
  }

  const { room, error, source } = await lookupRoomBySlug(admin, slug);

  if (error) {
    console.error("Join room lookup failed", { slug, source, message: error.message, code: error.code, details: (error as { details?: string }).details, hint: (error as { hint?: string }).hint, permissionDenied: isPermissionError(error) });
    return NextResponse.json(
      { error: { code: isPermissionError(error) ? "ROOM_LOOKUP_PERMISSION_DENIED" : "ROOM_LOOKUP_FAILED", message: "Could not load this invitation." } },
      { status: 500 },
    );
  }

  if (!room) {
    return NextResponse.json(
      { error: { code: "ROOM_NOT_FOUND", message: "This invitation link is invalid or has expired." } },
      { status: 404 },
    );
  }

  return NextResponse.json({
    data: {
      room: {
        name: room.name,
        group_name: room.group_name,
        slug: room.slug,
        currency: room.currency,
        budget: room.budget,
        exchange_date: room.exchange_date,
        join_deadline: room.join_deadline,
        rules: room.rules,
        status: room.status,
        isOpen: room.status === "OPEN" && room.join_deadline >= todayIsoDate(),
      },
    },
  });
}

export async function POST(request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const ip = getClientIp(request);
  const rl = checkRateLimit({ key: `join:${ip}:${slug}`, limit: 10, windowMs: 10 * 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many registration attempts. Please wait a few minutes and try again." } },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  const body = await request.json().catch(() => null);
  if (body && typeof body === "object" && "website_hp" in body && String((body as Record<string, unknown>).website_hp || "").trim()) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid submission." } }, { status: 400 });
  }
  const parsed = participantJoinSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Please fix the highlighted fields.", details: parsed.error.flatten() } },
      { status: 400 },
    );
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } },
      { status: 500 },
    );
  }

  // Pre-check for a clear user-facing error before RPC.
  const { room, error: roomError, source } = await lookupRoomBySlug(admin, slug);

  if (roomError) {
    console.error("Join room precheck failed", { slug, source, message: roomError.message, code: roomError.code, permissionDenied: isPermissionError(roomError) });
    return NextResponse.json(
      { error: { code: isPermissionError(roomError) ? "ROOM_LOOKUP_PERMISSION_DENIED" : "ROOM_LOOKUP_FAILED", message: "Could not load this invitation." } },
      { status: 500 },
    );
  }
  if (!room) {
    return NextResponse.json(
      { error: { code: "ROOM_NOT_FOUND", message: "This invitation link is invalid." } },
      { status: 404 },
    );
  }

  const closed = roomNotOpenResponse(room.status as string, room.join_deadline as string);
  if (closed) return closed;

  const p = parsed.data;
  const wishlistPayload = p.wishlist.map((item, index) => ({
    item_name: item.item_name,
    item_url: item.item_url || null,
    store_hint: item.store_hint || null,
    estimated_price: item.estimated_price ?? null,
    slot_number: index + 1,
  }));

  const { data: rpcData, error: rpcError } = await admin.rpc("register_participant_for_room", {
    p_room_slug: slug,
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
    if (rpcError.code === "23505" || /duplicate key|unique/i.test(msg)) {
      return NextResponse.json(
        {
          error: {
            code: "DUPLICATE_PHONE",
            message:
              "This WhatsApp number is already registered for this exchange. If your organizer imported your name, ask them for your private claim link to complete registration (do not create a second entry).",
          },
        },
        { status: 409 },
      );
    }
    if (msg.includes("ROOM_NOT_FOUND")) {
      return NextResponse.json({ error: { code: "ROOM_NOT_FOUND", message: "This invitation link is invalid." } }, { status: 404 });
    }
    if (msg.includes("ROOM_CLOSED")) {
      return NextResponse.json({ error: { code: "ROOM_CLOSED", message: "This exchange is not currently accepting new participants." } }, { status: 403 });
    }
    if (msg.includes("DEADLINE_PASSED")) {
      return NextResponse.json({ error: { code: "DEADLINE_PASSED", message: "This exchange is no longer accepting new participants (deadline passed)." } }, { status: 403 });
    }
    if (msg.includes("WISHLIST_REQUIRED")) {
      return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Add at least one wishlist item." } }, { status: 400 });
    }

    console.error("Participant registration failed", { slug, message: rpcError.message, code: rpcError.code, details: rpcError.details });
    return NextResponse.json(
      { error: { code: "REGISTRATION_FAILED", message: "Could not complete your registration. Please try again." } },
      { status: 500 },
    );
  }

  const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;

  return NextResponse.json(
    {
      data: {
        participantId: row?.participant_id ?? null,
        roomName: row?.room_name ?? room.name,
        message: "You're in! Your wishlist has been saved.",
      },
    },
    { status: 201 },
  );
}
