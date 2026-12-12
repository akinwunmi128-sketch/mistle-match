import { createAdminClient } from "@/lib/supabase/admin";
import { hashMatchToken } from "@/lib/tokens/matchToken";

export type QuestionForGiver = {
  id: string;
  question_text: string;
  answer_text: string | null;
  created_at: string;
  answered_at: string | null;
};

export type QuestionForReceiver = {
  id: string;
  question_text: string;
  answer_text: string | null;
  created_at: string;
  answered_at: string | null;
};

export type TokenContext =
  | {
      ok: true;
      participantId: string;
      giverAssignmentId: string | null;
      receiverAssignmentId: string | null;
    }
  | { ok: false; code: "INVALID_TOKEN" | "NOT_FOUND" | "REVOKED" | "EXPIRED" | "SERVER_ERROR"; message: string };

type TokenRow = {
  id: string;
  participant_id: string;
  expires_at: string | null;
  revoked_at: string | null;
};

type AssignmentRow = {
  id: string;
};

function isExpired(expiresAt: string | null): boolean {
  if (!expiresAt) return false;
  const t = new Date(expiresAt).getTime();
  return Number.isFinite(t) && t <= Date.now();
}

export function normalizeQuestionText(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const v = input.trim().replace(/\s+/g, " ");
  if (v.length < 1 || v.length > 500) return null;
  return v;
}

export function normalizeAnswerText(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const v = input.trim();
  if (v.length < 1 || v.length > 1000) return null;
  return v;
}

export async function getTokenContext(token: string): Promise<TokenContext> {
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
    console.error("Q&A token lookup failed", { message: tokenError.message, code: tokenError.code });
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

  const [{ data: giverAssignment, error: giverError }, { data: receiverAssignment, error: receiverError }] = await Promise.all([
    admin.from("assignments").select("id").eq("giver_id", t.participant_id).maybeSingle(),
    admin.from("assignments").select("id").eq("receiver_id", t.participant_id).maybeSingle(),
  ]);

  if (giverError || receiverError) {
    console.error("Q&A assignment context lookup failed", { giver: giverError?.message, receiver: receiverError?.message });
    return { ok: false, code: "SERVER_ERROR", message: "Could not load match context." };
  }

  return {
    ok: true,
    participantId: t.participant_id,
    giverAssignmentId: (giverAssignment as AssignmentRow | null)?.id ?? null,
    receiverAssignmentId: (receiverAssignment as AssignmentRow | null)?.id ?? null,
  };
}

export async function getQuestionsForToken(token: string): Promise<
  | { ok: true; data: { askedByYou: QuestionForGiver[]; forYou: QuestionForReceiver[] } }
  | { ok: false; code: "INVALID_TOKEN" | "NOT_FOUND" | "REVOKED" | "EXPIRED" | "SERVER_ERROR"; message: string }
> {
  const ctx = await getTokenContext(token);
  if (!ctx.ok) return ctx;

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { ok: false, code: "SERVER_ERROR", message: "Server configuration is incomplete." };
  }

  const askedByYou: QuestionForGiver[] = [];
  const forYou: QuestionForReceiver[] = [];

  if (ctx.giverAssignmentId) {
    const { data, error } = await admin
      .from("questions")
      .select("id,question_text,answer_text,created_at,answered_at")
      .eq("assignment_id", ctx.giverAssignmentId)
      .eq("sender_participant_id", ctx.participantId)
      .order("created_at", { ascending: true });
    if (error) {
      console.error("Load asked-by-you questions failed", { message: error.message, code: error.code });
      return { ok: false, code: "SERVER_ERROR", message: "Could not load questions." };
    }
    for (const row of (data ?? []) as QuestionForGiver[]) {
      askedByYou.push({
        id: row.id,
        question_text: row.question_text,
        answer_text: row.answer_text ?? null,
        created_at: row.created_at,
        answered_at: row.answered_at ?? null,
      });
    }
  }

  if (ctx.receiverAssignmentId) {
    const { data, error } = await admin
      .from("questions")
      .select("id,question_text,answer_text,created_at,answered_at")
      .eq("assignment_id", ctx.receiverAssignmentId)
      .order("created_at", { ascending: true });
    if (error) {
      console.error("Load for-you questions failed", { message: error.message, code: error.code });
      return { ok: false, code: "SERVER_ERROR", message: "Could not load questions." };
    }
    for (const row of (data ?? []) as QuestionForReceiver[]) {
      forYou.push({
        id: row.id,
        question_text: row.question_text,
        answer_text: row.answer_text ?? null,
        created_at: row.created_at,
        answered_at: row.answered_at ?? null,
      });
    }
  }

  return { ok: true, data: { askedByYou, forYou } };
}
