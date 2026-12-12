import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOrganizer, ensureProfile } from "@/lib/auth/requireOrganizer";
import { createRoomSchema } from "@/lib/validation/room";
import { slugifyRoomName } from "@/lib/rooms/slug";

function toDateOnly(value: Date): string {
  // Store as YYYY-MM-DD for date columns.
  return value.toISOString().slice(0, 10);
}

export async function POST(request: Request) {
  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid room data", details: parsed.error.flatten() } },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  await ensureProfile(organizer);

  const payload = parsed.data;
  const baseSlug = slugifyRoomName(payload.name);

  // Retry on rare slug collision. slugifyRoomName appends a random suffix, so
  // each call yields a fresh candidate slug.
  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = attempt === 0 ? baseSlug : slugifyRoomName(payload.name);
    const { data, error } = await supabase
      .from("rooms")
      .insert({
        organiser_id: organizer.id,
        name: payload.name,
        slug,
        group_name: payload.group_name,
        budget: payload.budget,
        currency: payload.currency,
        exchange_date: toDateOnly(payload.exchange_date),
        join_deadline: toDateOnly(payload.join_deadline),
        rules: payload.rules || null,
        organiser_participates: payload.organiser_participates,
        blind_mode: payload.blind_mode,
        status: "OPEN",
      })
      .select("*")
      .single();

    if (!error && data) {
      const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
      return NextResponse.json(
        {
          data: {
            room: data,
            inviteUrl: `${origin}/join/${data.slug}`,
          },
        },
        { status: 201 },
      );
    }

    // Unique violation on slug - retry.
    if (error?.code === "23505") continue;

    console.error("Room creation failed", { message: error?.message, code: error?.code });
    if (error?.code === "PGRST205" || error?.code === "42P01") {
      return NextResponse.json(
        {
          error: {
            code: "MIGRATIONS_MISSING",
            message: "Database tables are missing. Apply the SQL migrations in supabase/migrations/ to your Supabase project.",
          },
        },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error: { code: "ROOM_CREATE_FAILED", message: "Could not create room." } },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { error: { code: "SLUG_CONFLICT", message: "Could not generate a unique room link. Please try again." } },
    { status: 500 },
  );
}

export async function GET() {
  const organizer = await getOrganizer();
  if (!organizer) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 },
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("organiser_id", organizer.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("List rooms failed", { message: error.message, code: error.code });
    return NextResponse.json(
      { error: { code: "ROOM_LIST_FAILED", message: "Could not load rooms." } },
      { status: 500 },
    );
  }

  return NextResponse.json({ data: { rooms: data ?? [] } });
}
