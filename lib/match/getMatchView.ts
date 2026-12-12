import { createAdminClient } from "@/lib/supabase/admin";
import { hashMatchToken } from "@/lib/tokens/matchToken";

export type MatchWishlistItem = {
  item_name: string;
  item_url: string | null;
  store_hint: string | null;
  estimated_price: number | null;
  slot_number: number;
};

export type MatchRecipientView = {
  room: {
    name: string;
    group_name: string;
    currency: string;
    budget: number;
    exchange_date: string;
    rules: string | null;
  };
  recipient: {
    full_name: string;
    department: string | null;
    shirt_size: string | null;
    shoe_size: string | null;
    favourite_colours: string[];
    favourite_scents: string[];
    restrictions: string | null;
    wishlist: MatchWishlistItem[];
  };
};

export type MatchLookupResult =
  | { ok: true; data: MatchRecipientView }
  | { ok: false; code: "INVALID_TOKEN" | "NOT_FOUND" | "REVOKED" | "EXPIRED" | "SERVER_ERROR"; message: string };

type TokenRow = {
  id: string;
  participant_id: string;
  expires_at: string | null;
  revoked_at: string | null;
};

type AssignmentRow = {
  receiver_id: string;
  room_id: string;
};

type ParticipantRow = {
  id: string;
  full_name: string;
  department: string | null;
  shirt_size: string | null;
  shoe_size: string | null;
  favourite_colours: string[] | null;
  favourite_scents: string[] | null;
  restrictions: string | null;
};

type RoomRow = {
  id: string;
  name: string;
  group_name: string;
  currency: string;
  budget: number;
  exchange_date: string;
  rules: string | null;
};

type WishlistRow = {
  item_name: string;
  item_url: string | null;
  store_hint: string | null;
  estimated_price: number | null;
  slot_number: number;
};

function isExpired(expiresAt: string | null): boolean {
  if (!expiresAt) return false;
  const t = new Date(expiresAt).getTime();
  return Number.isFinite(t) && t <= Date.now();
}

/**
 * Server-only match lookup. Returns ONLY recipient-facing data.
 * Never returns giver identity, assignment mappings, token hashes, or other participants.
 */
export async function getMatchViewByToken(token: string): Promise<MatchLookupResult> {
  if (!token || token.length < 16) {
    return { ok: false, code: "INVALID_TOKEN", message: "This match link is invalid." };
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { ok: false, code: "SERVER_ERROR", message: "Server configuration is incomplete." };
  }

  const tokenHash = hashMatchToken(token);

  const { data: tokenRow, error: tokenError } = await admin
    .from("match_tokens")
    .select("id,participant_id,expires_at,revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (tokenError) {
    console.warn("Match token lookup failed", { message: tokenError.message, code: tokenError.code });
    return { ok: false, code: "SERVER_ERROR", message: "Could not validate this match link." };
  }
  if (!tokenRow) {
    return { ok: false, code: "NOT_FOUND", message: "This match link is invalid or was not found." };
  }

  const t = tokenRow as TokenRow;
  if (t.revoked_at) {
    return { ok: false, code: "REVOKED", message: "This match link has been revoked. Please ask the organiser for a new link." };
  }
  if (isExpired(t.expires_at)) {
    return { ok: false, code: "EXPIRED", message: "This match link has expired. Please ask the organiser for help." };
  }

  const { data: assignment, error: assignmentError } = await admin
    .from("assignments")
    .select("receiver_id,room_id")
    .eq("giver_id", t.participant_id)
    .maybeSingle();

  if (assignmentError) {
    console.error("Match assignment lookup failed", { message: assignmentError.message, code: assignmentError.code });
    return { ok: false, code: "SERVER_ERROR", message: "Could not load your match." };
  }
  if (!assignment) {
    return { ok: false, code: "NOT_FOUND", message: "No match was found for this link." };
  }

  const a = assignment as AssignmentRow;

  const [{ data: room, error: roomError }, { data: recipient, error: recipientError }, { data: wishlist, error: wishlistError }] =
    await Promise.all([
      admin
        .from("rooms")
        .select("id,name,group_name,currency,budget,exchange_date,rules")
        .eq("id", a.room_id)
        .maybeSingle(),
      admin
        .from("participants")
        .select("id,full_name,department,shirt_size,shoe_size,favourite_colours,favourite_scents,restrictions")
        .eq("id", a.receiver_id)
        .eq("room_id", a.room_id)
        .maybeSingle(),
      admin
        .from("wishlists")
        .select("item_name,item_url,store_hint,estimated_price,slot_number")
        .eq("participant_id", a.receiver_id)
        .order("slot_number", { ascending: true }),
    ]);

  if (roomError || recipientError || wishlistError) {
    console.error("Match view load failed", {
      room: roomError?.message,
      recipient: recipientError?.message,
      wishlist: wishlistError?.message,
    });
    return { ok: false, code: "SERVER_ERROR", message: "Could not load your match details." };
  }
  if (!room || !recipient) {
    return { ok: false, code: "NOT_FOUND", message: "This match could not be found." };
  }

  const roomRow = room as RoomRow;
  const recipientRow = recipient as ParticipantRow;
  const wishlistRows = ((wishlist ?? []) as WishlistRow[]).filter((w) => !!w.item_name?.trim());

  return {
    ok: true,
    data: {
      room: {
        name: roomRow.name,
        group_name: roomRow.group_name,
        currency: roomRow.currency,
        budget: Number(roomRow.budget),
        exchange_date: roomRow.exchange_date,
        rules: roomRow.rules ?? null,
      },
      recipient: {
        full_name: recipientRow.full_name,
        department: recipientRow.department ?? null,
        shirt_size: recipientRow.shirt_size ?? null,
        shoe_size: recipientRow.shoe_size ?? null,
        favourite_colours: Array.isArray(recipientRow.favourite_colours) ? recipientRow.favourite_colours : [],
        favourite_scents: Array.isArray(recipientRow.favourite_scents) ? recipientRow.favourite_scents : [],
        restrictions: recipientRow.restrictions ?? null,
        wishlist: wishlistRows.map((w) => ({
          item_name: w.item_name,
          item_url: w.item_url ?? null,
          store_hint: w.store_hint ?? null,
          estimated_price: w.estimated_price == null ? null : Number(w.estimated_price),
          slot_number: w.slot_number,
        })),
      },
    },
  };
}
