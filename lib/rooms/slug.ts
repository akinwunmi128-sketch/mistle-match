import { randomBytes } from "node:crypto";

export function slugifyRoomName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  const suffix = randomBytes(3).toString("hex"); // 6 chars
  return `${base || "exchange"}-${suffix}`;
}
