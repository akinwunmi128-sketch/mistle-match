import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOrganizer } from "@/lib/auth/requireOrganizer";
import { parseCsv, detectColumns, type ParsedParticipantCsvRow } from "@/lib/csv/participants";
import { normalizePhone, isLikelyE164 } from "@/lib/validation/phone";

interface RouteContext { params: Promise<{ id: string }>; }

type ExistingParticipant = { id: string; phone: string | null; email: string | null; full_name: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (!v) return null;
  return EMAIL_RE.test(v) ? v : null;
}

function detectContact(value: string): { phone: string | null; email: string | null; error?: string } {
  const raw = value.trim();
  if (!raw) return { phone: null, email: null, error: "Phone or email is required." };
  if (raw.includes("@")) {
    const email = normalizeEmail(raw);
    if (!email) return { phone: null, email: null, error: "Invalid email address." };
    return { phone: null, email };
  }
  const normalized = normalizePhone(raw, "234");
  if (!isLikelyE164(normalized)) return { phone: null, email: null, error: "Invalid phone number. Use a valid WhatsApp number (e.g. +2348012345678 or 080...)." };
  return { phone: normalized, email: null };
}

export async function POST(request: Request, context: RouteContext) {
  const { id: roomId } = await context.params;
  const organizer = await getOrganizer();
  if (!organizer) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication required." } }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { csv?: string; commit?: boolean } | null;
  const csv = typeof body?.csv === "string" ? body.csv : "";
  const commit = body?.commit === true;
  if (!csv.trim()) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "CSV content is required." } }, { status: 400 });
  if (csv.length > 500_000) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "CSV file is too large (max 500KB)." } }, { status: 400 });

  const supabase = await createClient();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id,name,status,join_deadline,blind_mode,organiser_participates")
    .eq("id", roomId)
    .eq("organiser_id", organizer.id)
    .maybeSingle();
  if (roomError) {
    console.error("CSV import room lookup failed", { message: roomError.message, code: roomError.code });
    return NextResponse.json({ error: { code: "ROOM_LOOKUP_FAILED", message: "Could not load room." } }, { status: 500 });
  }
  if (!room) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Room not found." } }, { status: 404 });

  const roomRow = room as { status: string; blind_mode: boolean; organiser_participates: boolean };
  if (roomRow.status === "DRAWN") {
    return NextResponse.json({ error: { code: "ROOM_DRAWN", message: "Participants cannot be imported after the draw." } }, { status: 409 });
  }
  if (roomRow.status !== "OPEN") {
    return NextResponse.json({ error: { code: "ROOM_NOT_OPEN", message: "Participants can only be imported while the room is open." } }, { status: 409 });
  }
  // Same delivery limitation as other participant-specific links: no private channel / no automated messaging.
  if (roomRow.blind_mode && roomRow.organiser_participates) {
    return NextResponse.json({
      error: {
        code: "BLIND_MODE_UNSUPPORTED",
        message: "CSV import is unavailable in strict blind mode when the organizer participates, because private claim links cannot be safely distributed without a private delivery channel.",
      },
    }, { status: 409 });
  }

  let matrix: string[][];
  try {
    matrix = parseCsv(csv);
  } catch {
    return NextResponse.json({ error: { code: "INVALID_CSV", message: "Could not parse the CSV file." } }, { status: 400 });
  }
  if (matrix.length === 0) return NextResponse.json({ error: { code: "INVALID_CSV", message: "CSV file is empty." } }, { status: 400 });

  const header = matrix[0];
  const cols = detectColumns(header);
  if (!cols) {
    return NextResponse.json({ error: { code: "INVALID_CSV", message: "CSV header must include Name and Phone/Email columns (Department optional)." } }, { status: 400 });
  }
  const dataRows = matrix.slice(1);
  if (dataRows.length === 0) return NextResponse.json({ error: { code: "INVALID_CSV", message: "CSV has no participant rows." } }, { status: 400 });
  if (dataRows.length > 500) return NextResponse.json({ error: { code: "INVALID_CSV", message: "CSV has too many rows (max 500)." } }, { status: 400 });

  const { data: existing, error: existingError } = await supabase
    .from("participants")
    .select("id,phone,email,full_name")
    .eq("room_id", roomId);
  if (existingError) {
    console.error("CSV import existing participants lookup failed", { message: existingError.message, code: existingError.code });
    return NextResponse.json({ error: { code: "PARTICIPANT_LOOKUP_FAILED", message: "Could not validate existing participants." } }, { status: 500 });
  }
  const existingRows = (existing ?? []) as ExistingParticipant[];
  const existingPhones = new Set(existingRows.map((p) => (p.phone || "").trim()).filter(Boolean));
  const existingEmails = new Set(existingRows.map((p) => (p.email || "").trim().toLowerCase()).filter(Boolean));

  const seenPhones = new Set<string>();
  const seenEmails = new Set<string>();
  const parsedRows: ParsedParticipantCsvRow[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const rowNumber = i + 2; // header is row 1
    const name = (r[cols.name] ?? "").trim();
    const contact = (r[cols.contact] ?? "").trim();
    const department = cols.department >= 0 ? ((r[cols.department] ?? "").trim() || null) : null;
    const errors: string[] = [];
    if (!name) errors.push("Name is required.");
    if (name.length > 120) errors.push("Name is too long (max 120).");
    if (department && department.length > 120) errors.push("Department is too long (max 120).");

    const contactResult = detectContact(contact);
    if (contactResult.error) errors.push(contactResult.error);

    const phone = contactResult.phone;
    const email = contactResult.email;

    // Duplicates: within file and against existing room participants.
    if (phone) {
      if (seenPhones.has(phone)) errors.push("Duplicate phone number in CSV.");
      else seenPhones.add(phone);
      if (existingPhones.has(phone)) errors.push("Phone number already exists in this room.");
    }
    if (email) {
      if (seenEmails.has(email)) errors.push("Duplicate email in CSV.");
      else seenEmails.add(email);
      if (existingEmails.has(email)) errors.push("Email already exists in this room.");
    }

    parsedRows.push({ rowNumber, name, contact, phone, email, department, errors });
  }

  const validRows = parsedRows.filter((r) => r.errors.length === 0);
  const invalidRows = parsedRows.filter((r) => r.errors.length > 0);
  const duplicateRows = parsedRows.filter((r) => r.errors.some((e) => e.toLowerCase().includes("duplicate") || e.toLowerCase().includes("already exists")));

  if (!commit) {
    return NextResponse.json({
      data: {
        mode: "preview",
        summary: {
          totalRows: parsedRows.length,
          validCount: validRows.length,
          invalidCount: invalidRows.length,
          duplicateCount: duplicateRows.length,
        },
        rows: parsedRows.map((r) => ({
          rowNumber: r.rowNumber,
          name: r.name,
          contact: r.contact,
          department: r.department,
          phone: r.phone,
          email: r.email,
          status: r.errors.length === 0 ? "valid" : "error",
          errors: r.errors,
        })),
      },
    });
  }

  if (validRows.length === 0) {
    return NextResponse.json({ error: { code: "NO_VALID_ROWS", message: "No valid rows to import." } }, { status: 400 });
  }
  if (invalidRows.length > 0) {
    return NextResponse.json({ error: { code: "VALIDATION_ERRORS", message: "Fix CSV errors before importing.", details: { invalidCount: invalidRows.length } } }, { status: 400 });
  }

  // Import valid rows as PENDING participants (no wishlist) via atomic RPC.
  // RPC locks room and verifies owner + OPEN status + blind-mode safety in the same transaction.
  const { createAdminClient } = await import("@/lib/supabase/admin");
  let admin;
  try { admin = createAdminClient(); } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  const rowsPayload = validRows.map((r, i) => ({
    full_name: r.name,
    // Email-only rows use a unique placeholder that is replaced during claim.
    phone: r.phone ?? `pending-email:${roomId}:${i + 1}:${r.email}`,
    email: r.email,
    department: r.department,
  }));

  const { data: inserted, error: insertError } = await admin.rpc("import_pending_participants", {
    p_room_id: roomId,
    p_organiser_id: organizer.id,
    p_rows: rowsPayload,
  });

  if (insertError) {
    const msg = insertError.message || "";
    if (insertError.code === "23505" || /duplicate key|unique/i.test(msg)) {
      return NextResponse.json({ error: { code: "DUPLICATE_PARTICIPANT", message: "One or more participants already exist in this room (phone conflict). Re-validate and try again." } }, { status: 409 });
    }
    const mapped: Record<string, { status: number; code: string; message: string }> = {
      ROOM_NOT_FOUND: { status: 404, code: "NOT_FOUND", message: "Room not found." },
      FORBIDDEN: { status: 403, code: "FORBIDDEN", message: "You do not have access to this room." },
      ROOM_DRAWN: { status: 409, code: "ROOM_DRAWN", message: "Participants cannot be imported after the draw." },
      ROOM_NOT_OPEN: { status: 409, code: "ROOM_NOT_OPEN", message: "Participants can only be imported while the room is open." },
      BLIND_MODE_UNSUPPORTED: { status: 409, code: "BLIND_MODE_UNSUPPORTED", message: "CSV import is unavailable in strict blind mode when the organizer participates, because private claim links cannot be safely distributed without a private delivery channel." },
    };
    for (const [k, v] of Object.entries(mapped)) {
      if (msg.includes(k)) return NextResponse.json({ error: { code: v.code, message: v.message } }, { status: v.status });
    }
    console.error("CSV import RPC failed", { message: insertError.message, code: insertError.code, details: insertError.details });
    return NextResponse.json({ error: { code: "IMPORT_FAILED", message: "Could not import participants." } }, { status: 500 });
  }

  const insertedRows = (inserted ?? []) as Array<{ participant_id: string; full_name: string; onboarding_status: string }>;
  return NextResponse.json({
    data: {
      mode: "commit",
      importedCount: insertedRows.length,
      participants: insertedRows.map((p) => ({ id: p.participant_id, full_name: p.full_name, onboarding_status: p.onboarding_status })),
      message: "Participants imported as pending. They must complete registration via a claim link before the draw.",
    },
  }, { status: 201 });
}
