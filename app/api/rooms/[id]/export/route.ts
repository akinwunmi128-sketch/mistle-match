import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOrganizer } from "@/lib/auth/requireOrganizer";

interface RouteContext { params: Promise<{ id: string }>; }

function neutralizeSpreadsheetFormula(value: string): string {
  // Prevent CSV/spreadsheet formula injection. If the first non-whitespace
  // character is a formula trigger, prefix a single quote so spreadsheet apps
  // treat the value as text (including values with leading whitespace).
  return /^[\t\r\n ]*[=+\-@]/.test(value) ? `'${value}` : value;
}

function csvEscape(value: unknown): string {
  const raw = value == null ? "" : String(value);
  const s = neutralizeSpreadsheetFormula(raw);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function wishlistStatus(count: number): string {
  if (count <= 0) return "missing";
  return "complete";
}

export async function GET(_request: Request, context: RouteContext) {
  const { id: roomId } = await context.params;
  const organizer = await getOrganizer();
  if (!organizer) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });

  const supabase = await createClient();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id,name")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();
  if (roomError) {
    console.error("Export room lookup failed", { message: roomError.message, code: roomError.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!room) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });

  const { data: participants, error: participantsError } = await supabase
    .from("participants")
    .select("id,full_name,phone,email,department,onboarding_status,created_at")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true });
  if (participantsError) {
    console.error("Export participants lookup failed", { message: participantsError.message, code: participantsError.code });
    return NextResponse.json({ error: { code: "EXPORT_FAILED", message: "Could not export participants." } }, { status: 500 });
  }

  const rows = (participants ?? []) as Array<{ id: string; full_name: string; phone: string; email: string | null; department: string | null; onboarding_status: string; created_at: string }>;
  const ids = rows.map((r) => r.id);

  const wishlistCount = new Map<string, number>();
  if (ids.length > 0) {
    const { data: wishlists, error: wishlistError } = await supabase
      .from("wishlists")
      .select("participant_id")
      .in("participant_id", ids);
    if (wishlistError) {
      console.error("Export wishlist lookup failed", { message: wishlistError.message, code: wishlistError.code });
      return NextResponse.json({ error: { code: "EXPORT_FAILED", message: "Could not export participants." } }, { status: 500 });
    }
    for (const w of (wishlists ?? []) as Array<{ participant_id: string }>) {
      wishlistCount.set(w.participant_id, (wishlistCount.get(w.participant_id) ?? 0) + 1);
    }
  }

  // IMPORTANT: do not export assignments, match tokens, or question sender identities.
  const header = ["Name", "Phone/Email", "Email", "Department", "Registration Status", "Wishlist Status", "Wishlist Items", "Joined At"];
  const lines = [header.join(",")];
  for (const p of rows) {
    const count = wishlistCount.get(p.id) ?? 0;
    const phoneOrEmail = p.phone?.startsWith("pending-email:") ? (p.email ?? "") : (p.phone || p.email || "");
    lines.push([
      csvEscape(p.full_name),
      csvEscape(phoneOrEmail),
      csvEscape(p.email ?? ""),
      csvEscape(p.department ?? ""),
      csvEscape(p.onboarding_status),
      csvEscape(wishlistStatus(count)),
      csvEscape(String(count)),
      csvEscape(p.created_at),
    ].join(","));
  }

  const csv = "\uFEFF" + lines.join("\n");
  const safeName = String((room as { name?: string }).name || "participants").replace(/[^a-z0-9-_]+/gi, "_").slice(0, 40);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeName}_participants.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
