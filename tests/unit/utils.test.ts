import { describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";
import { isLikelyE164, normalizePhone } from "@/lib/validation/phone";
import { createRoomSchema, updateRoomSchema } from "@/lib/validation/room";
import {
  buildMatchMessage,
  buildReminderMessage,
  buildWhatsAppLink,
  buildWhatsAppShareLink,
} from "@/lib/whatsapp/link";

describe("phone validation", () => {
  it("normalizes Nigerian local numbers to E.164", () => {
    expect(normalizePhone("0803 123 4567")).toBe("+2348031234567");
    expect(isLikelyE164("+2348031234567")).toBe(true);
  });

  it("rejects short or malformed numbers", () => {
    expect(isLikelyE164("12345")).toBe(false);
  });
});

describe("WhatsApp link helpers", () => {
  it("builds direct and share deep links with encoded text", () => {
    const direct = buildWhatsAppLink(
      "+2348031234567",
      buildReminderMessage({ name: "Ada", linkUrl: "https://example.com/join/team", roomName: "Team Exchange" }),
    );
    expect(direct).toMatch(/^https:\/\/wa\.me\/2348031234567\?text=/);
    expect(direct).toContain("Team%20Exchange");

    const share = buildWhatsAppShareLink(
      buildMatchMessage({ name: "Ada", matchUrl: "https://example.com/match/abc", roomName: "Team" }),
    );
    expect(share).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });
});

describe("room validation schemas", () => {
  it("rejects join deadline after exchange date", () => {
    const parsed = createRoomSchema.safeParse({
      name: "Office Santa",
      group_name: "Acme",
      budget: 10000,
      currency: "NGN",
      exchange_date: "2026-12-20",
      join_deadline: "2026-12-25",
    });
    expect(parsed.success).toBe(false);
  });

  it("allows partial updates in updateRoomSchema", () => {
    const parsed = updateRoomSchema.safeParse({
      budget: 15000,
      status: "LOCKED",
    });
    expect(parsed.success).toBe(true);
  });
});

describe("checkRateLimit", () => {
  it("enforces limit within the window", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed).toBe(true);
    const blocked = checkRateLimit({ key, limit: 2, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });
});
