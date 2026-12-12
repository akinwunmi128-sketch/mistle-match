import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTokenContext, normalizeAnswerText } from "@/lib/match/questions";

interface RouteContext {
  params: Promise<{ token: string; questionId: string }>;
}

function errorStatus(code: string): number {
  if (code === "INVALID_TOKEN") return 400;
  if (code === "NOT_FOUND") return 404;
  if (code === "REVOKED" || code === "EXPIRED") return 410;
  return 500;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function POST(request: Request, context: RouteContext) {
  const { token, questionId } = await context.params;
  if (!isUuid(questionId)) {
    return NextResponse.json({ error: { code: "INVALID_ID", message: "Invalid question." } }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as { answer?: unknown } | null;
  const answerText = normalizeAnswerText(body?.answer);
  if (!answerText) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Answer must be between 1 and 1000 characters." } },
      { status: 400 },
    );
  }

  const ctx = await getTokenContext(token);
  if (!ctx.ok) {
    return NextResponse.json({ error: { code: ctx.code, message: ctx.message } }, { status: errorStatus(ctx.code) });
  }
  if (!ctx.receiverAssignmentId) {
    return NextResponse.json(
      { error: { code: "NO_ASSIGNMENT", message: "No questions were found for this link." } },
      { status: 404 },
    );
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: { code: "SERVER_CONFIG", message: "Server configuration is incomplete." } }, { status: 500 });
  }

  // Only answer questions that belong to the assignment where this token holder is the receiver.
  // Never return sender identity.
  const { data: existing, error: existingError } = await admin
    .from("questions")
    .select("id,answer_text")
    .eq("id", questionId)
    .eq("assignment_id", ctx.receiverAssignmentId)
    .maybeSingle();

  if (existingError) {
    console.error("Question lookup for answer failed", { message: existingError.message, code: existingError.code });
    return NextResponse.json({ error: { code: "QUESTION_LOOKUP_FAILED", message: "Could not load question." } }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Question not found." } }, { status: 404 });
  }
  if (existing.answer_text) {
    return NextResponse.json({ error: { code: "ALREADY_ANSWERED", message: "This question has already been answered." } }, { status: 409 });
  }

  const { data, error } = await admin
    .from("questions")
    .update({ answer_text: answerText, answered_at: new Date().toISOString() })
    .eq("id", questionId)
    .eq("assignment_id", ctx.receiverAssignmentId)
    .is("answer_text", null)
    .select("id,question_text,answer_text,created_at,answered_at")
    .single();

  if (error) {
    console.error("Answer question failed", { message: error.message, code: error.code });
    return NextResponse.json({ error: { code: "ANSWER_FAILED", message: "Could not save your answer." } }, { status: 500 });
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
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
