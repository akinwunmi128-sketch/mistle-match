import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTokenContext, getQuestionsForToken, normalizeQuestionText } from "@/lib/match/questions";

interface RouteContext {
  params: Promise<{ token: string }>;
}

function errorStatus(code: string): number {
  if (code === "INVALID_TOKEN") return 400;
  if (code === "NOT_FOUND") return 404;
  if (code === "REVOKED" || code === "EXPIRED") return 410;
  return 500;
}

export async function GET(_request: Request, context: RouteContext) {
  const { token } = await context.params;
  const result = await getQuestionsForToken(token);
  if (!result.ok) {
    return NextResponse.json({ error: { code: result.code, message: result.message } }, { status: errorStatus(result.code) });
  }

  return NextResponse.json({ data: result.data }, { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function POST(request: Request, context: RouteContext) {
  const { token } = await context.params;
  const body = (await request.json().catch(() => null)) as { question?: unknown } | null;
  const questionText = normalizeQuestionText(body?.question);

  if (!questionText) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Question must be between 1 and 500 characters." } },
      { status: 400 },
    );
  }

  const ctx = await getTokenContext(token);
  if (!ctx.ok) {
    return NextResponse.json({ error: { code: ctx.code, message: ctx.message } }, { status: errorStatus(ctx.code) });
  }
  if (!ctx.giverAssignmentId) {
    return NextResponse.json(
      { error: { code: "NO_ASSIGNMENT", message: "No recipient assignment was found for this link." } },
      { status: 404 },
    );
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  // Basic per-participant rate guard: max 5 questions/hour on this assignment.
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await admin
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("assignment_id", ctx.giverAssignmentId)
    .eq("sender_participant_id", ctx.participantId)
    .gte("created_at", since);

  if (countError) {
    console.error("Question rate-check failed", { message: countError.message, code: countError.code });
  } else if ((count ?? 0) >= 5) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "You can ask up to 5 questions per hour. Please try again later." } },
      { status: 429 },
    );
  }

  const { data, error } = await admin
    .from("questions")
    .insert({
      assignment_id: ctx.giverAssignmentId,
      sender_participant_id: ctx.participantId,
      question_text: questionText,
    })
    .select("id,question_text,answer_text,created_at,answered_at")
    .single();

  if (error) {
    console.error("Create question failed", { message: error.message, code: error.code });
    return NextResponse.json({ error: { code: "QUESTION_CREATE_FAILED", message: "Could not send your question." } }, { status: 500 });
  }

  return NextResponse.json(
    {
      data: {
        question: {
          id: data.id,
          question_text: data.question_text,
          answer_text: data.answer_text ?? null,
          created_at: data.created_at,
          answered_at: data.answered_at ?? null,
        },
      },
    },
    { status: 201, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
