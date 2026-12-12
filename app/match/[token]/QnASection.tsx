"use client";

import { useEffect, useState } from "react";

type QAItem = {
  id: string;
  question_text: string;
  answer_text: string | null;
  created_at: string;
  answered_at: string | null;
};

type QuestionsPayload = {
  askedByYou: QAItem[];
  forYou: QAItem[];
};

const PREDEFINED_QUESTIONS = [
  "Do you have a preferred brand?",
  "Is there anything you would rather not receive?",
  "Do you have any allergies?",
  "Would you prefer something practical or decorative?",
];

function formatWhen(value: string) {
  try {
    return new Date(value).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

export function QnASection({ token }: { token: string }) {
  const [data, setData] = useState<QuestionsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [askSuccess, setAskSuccess] = useState<string | null>(null);

  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [answerSuccess, setAnswerSuccess] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/match/${encodeURIComponent(token)}/questions`, { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as { data?: QuestionsPayload; error?: { message?: string } } | null;
      if (!res.ok) {
        setLoadError(json?.error?.message || "Could not load questions.");
        return;
      }
      setData(json?.data ?? { askedByYou: [], forYou: [] });
    } catch {
      setLoadError("Network error while loading questions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function submitQuestion(e: React.FormEvent) {
    e.preventDefault();
    setAskError(null);
    setAskSuccess(null);
    const text = question.trim();
    if (!text) {
      setAskError("Enter a question.");
      return;
    }
    if (text.length > 500) {
      setAskError("Question must be 500 characters or less.");
      return;
    }
    setAsking(true);
    try {
      const res = await fetch(`/api/match/${encodeURIComponent(token)}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      const json = (await res.json().catch(() => null)) as { data?: { question?: QAItem }; error?: { message?: string } } | null;
      if (!res.ok) {
        setAskError(json?.error?.message || "Could not send your question.");
        return;
      }
      const created = json?.data?.question;
      if (created) {
        setData((prev) => ({
          askedByYou: [...(prev?.askedByYou ?? []), created],
          forYou: prev?.forYou ?? [],
        }));
      }
      setQuestion("");
      setAskSuccess("Question sent anonymously.");
    } catch {
      setAskError("Network error. Please try again.");
    } finally {
      setAsking(false);
    }
  }

  async function submitAnswer(questionId: string) {
    setAnswerError(null);
    setAnswerSuccess(null);
    const text = (answerDrafts[questionId] || "").trim();
    if (!text) {
      setAnswerError("Enter an answer.");
      return;
    }
    if (text.length > 1000) {
      setAnswerError("Answer must be 1000 characters or less.");
      return;
    }
    setAnsweringId(questionId);
    try {
      const res = await fetch(`/api/match/${encodeURIComponent(token)}/questions/${encodeURIComponent(questionId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: text }),
      });
      const json = (await res.json().catch(() => null)) as { data?: { question?: QAItem }; error?: { message?: string } } | null;
      if (!res.ok) {
        setAnswerError(json?.error?.message || "Could not save your answer.");
        return;
      }
      const updated = json?.data?.question;
      if (updated) {
        setData((prev) => ({
          askedByYou: prev?.askedByYou ?? [],
          forYou: (prev?.forYou ?? []).map((q) => (q.id === updated.id ? updated : q)),
        }));
      }
      setAnswerDrafts((prev) => ({ ...prev, [questionId]: "" }));
      setAnswerSuccess("Answer saved.");
    } catch {
      setAnswerError("Network error. Please try again.");
    } finally {
      setAnsweringId(null);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <section className="rounded-2xl border bg-white p-6">
        <h2 className="font-semibold">Ask your recipient (anonymous)</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your question will be shown to your recipient without revealing who you are.
        </p>

        <form onSubmit={submitQuestion} className="mt-4 space-y-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Quick ideas</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {PREDEFINED_QUESTIONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuestion(preset)}
                  disabled={asking}
                  className="rounded-full border bg-muted/30 px-2.5 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-60"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="anon-question" className="block text-sm font-medium">Your question</label>
            <textarea
              id="anon-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              maxLength={500}
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              placeholder="e.g. Do you prefer practical or fun gifts?"
              disabled={asking}
            />
            <p className="mt-1 text-xs text-muted-foreground">{question.trim().length}/500</p>
          </div>
          {askError && <p className="text-sm text-red-700" role="alert">{askError}</p>}
          {askSuccess && <p className="text-sm text-green-700" role="status">{askSuccess}</p>}
          <button
            type="submit"
            disabled={asking}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-60"
          >
            {asking ? "Sending..." : "Send question anonymously"}
          </button>
        </form>

        <div className="mt-6 border-t pt-4">
          <h3 className="text-sm font-medium">Questions you asked</h3>
          {loading && <p className="mt-2 text-sm text-muted-foreground">Loading questions...</p>}
          {!loading && loadError && <p className="mt-2 text-sm text-red-700" role="alert">{loadError}</p>}
          {!loading && !loadError && (data?.askedByYou.length ?? 0) === 0 && (
            <p className="mt-2 text-sm text-muted-foreground">No questions yet.</p>
          )}
          {!loading && !loadError && (data?.askedByYou.length ?? 0) > 0 && (
            <ul className="mt-3 space-y-3">
              {data!.askedByYou.map((q) => (
                <li key={q.id} className="rounded-lg border p-3">
                  <p className="text-sm font-medium">{q.question_text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Asked {formatWhen(q.created_at)}</p>
                  {q.answer_text ? (
                    <div className="mt-3 rounded-md bg-muted/30 p-3">
                      <p className="text-xs font-medium text-muted-foreground">Answer from your recipient</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm">{q.answer_text}</p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground">No answer yet.</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-2xl border bg-white p-6">
        <h2 className="font-semibold">Questions for you</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your Secret Santa may ask anonymous questions here. Your answer will be visible to them, but their identity stays hidden.
        </p>

        {loading && <p className="mt-3 text-sm text-muted-foreground">Loading questions...</p>}
        {!loading && loadError && <p className="mt-3 text-sm text-red-700" role="alert">{loadError}</p>}
        {!loading && !loadError && (data?.forYou.length ?? 0) === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">No questions for you yet.</p>
        )}

        {answerError && <p className="mt-3 text-sm text-red-700" role="alert">{answerError}</p>}
        {answerSuccess && <p className="mt-3 text-sm text-green-700" role="status">{answerSuccess}</p>}

        {!loading && !loadError && (data?.forYou.length ?? 0) > 0 && (
          <ul className="mt-4 space-y-3">
            {data!.forYou.map((q) => (
              <li key={q.id} className="rounded-lg border p-3">
                <p className="text-sm font-medium">{q.question_text}</p>
                <p className="mt-1 text-xs text-muted-foreground">Received {formatWhen(q.created_at)}</p>

                {q.answer_text ? (
                  <div className="mt-3 rounded-md bg-muted/30 p-3">
                    <p className="text-xs font-medium text-muted-foreground">Your answer</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{q.answer_text}</p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    <label htmlFor={`answer-${q.id}`} className="block text-sm font-medium">Your answer</label>
                    <textarea
                      id={`answer-${q.id}`}
                      rows={3}
                      maxLength={1000}
                      value={answerDrafts[q.id] ?? ""}
                      onChange={(e) => setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      className="w-full min-h-[44px] rounded-xl border px-3 py-2.5 text-sm"
                      placeholder="Write a helpful answer (no personal identifying details needed)"
                      disabled={answeringId === q.id}
                    />
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-muted-foreground">{(answerDrafts[q.id] ?? "").trim().length}/1000</p>
                      <button
                        type="button"
                        onClick={() => submitAnswer(q.id)}
                        disabled={answeringId === q.id}
                        className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-60"
                      >
                        {answeringId === q.id ? "Saving..." : "Send answer"}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

