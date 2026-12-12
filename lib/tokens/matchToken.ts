import { createHash, randomBytes } from "node:crypto";

const TOKEN_BYTES = 32; // 256-bit

export function generateMatchToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashMatchToken(token: string): string {
  const secret = process.env.MATCH_TOKEN_SECRET || "";
  // HMAC-like mix using a server secret when provided; falls back to plain SHA-256 for local scaffolding.
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
}

export function maskToken(token: string): string {
  if (token.length <= 10) return "…";
  return `${token.slice(0, 6)}…${token.slice(-4)}`;
}
