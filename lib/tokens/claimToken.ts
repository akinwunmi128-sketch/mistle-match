import { createHash, randomBytes } from "node:crypto";

const TOKEN_BYTES = 32;

export function generateClaimToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashClaimToken(token: string): string {
  const secret = process.env.MATCH_TOKEN_SECRET || "";
  // Same HMAC-like pattern as match tokens; server-side only.
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
}
