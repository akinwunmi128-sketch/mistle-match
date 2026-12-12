import { NextResponse } from "next/server";
import { getMatchViewByToken } from "@/lib/match/getMatchView";

interface RouteContext {
  params: Promise<{ token: string }>;
}

// Server-only token validation. Returns ONLY recipient-facing data.
// Never returns giver identity, assignment mappings, token hashes, or other participants.
export async function GET(_request: Request, context: RouteContext) {
  const { token } = await context.params;

  const result = await getMatchViewByToken(token);
  if (!result.ok) {
    const status =
      result.code === "INVALID_TOKEN" ? 400 :
      result.code === "NOT_FOUND" ? 404 :
      result.code === "REVOKED" ? 410 :
      result.code === "EXPIRED" ? 410 :
      500;

    return NextResponse.json(
      { error: { code: result.code, message: result.message } },
      { status },
    );
  }

  // Return only the safe recipient view.
  return NextResponse.json({ data: result.data }, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
    },
  });
}
