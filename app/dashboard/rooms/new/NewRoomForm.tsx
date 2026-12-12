"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type FormState = {
  name: string;
  group_name: string;
  budget: string;
  currency: string;
  exchange_date: string;
  join_deadline: string;
  rules: string;
};

const initial: FormState = {
  name: "",
  group_name: "",
  budget: "",
  currency: "NGN",
  exchange_date: "",
  join_deadline: "",
  rules: "",
};

export function NewRoomForm() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initial);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.name.trim() || !form.group_name.trim()) {
      setError("Event name and group / organization are required.");
      return;
    }
    if (!form.exchange_date || !form.join_deadline) {
      setError("Exchange date and joining deadline are required.");
      return;
    }
    if (form.join_deadline > form.exchange_date) {
      setError("Joining deadline cannot be later than the exchange date.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          group_name: form.group_name,
          budget: Number(form.budget),
          currency: form.currency,
          exchange_date: form.exchange_date,
          join_deadline: form.join_deadline,
          rules: form.rules || undefined,
          organiser_participates: false,
          blind_mode: true,
        }),
      });

      const json = (await res.json().catch(() => null)) as
        | { data?: { room?: { id: string } }; error?: { message?: string } }
        | null;

      if (!res.ok) {
        setError(json?.error?.message || "Could not create the room. Please try again.");
        return;
      }

      const roomId = json?.data?.room?.id;
      if (roomId) {
        router.push(`/dashboard/rooms/${roomId}`);
        router.refresh();
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5 rounded-2xl border bg-white/95 p-5 shadow-sm sm:p-6">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium" htmlFor="name">Event Name *</label>
        <input
          id="name"
          name="name"
          required
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
          className="mt-1 w-full rounded-xl border px-3 py-3 text-sm"
          placeholder="e.g., End-of-Year Secret Santa 2026"
          maxLength={120}
        />
      </div>

      <div>
        <label className="block text-sm font-medium" htmlFor="group_name">Group / Organization *</label>
        <input
          id="group_name"
          name="group_name"
          required
          value={form.group_name}
          onChange={(e) => update("group_name", e.target.value)}
          className="mt-1 w-full rounded-xl border px-3 py-3 text-sm"
          placeholder="e.g., Marketing Team, Choir Department, or Close Friends"
          maxLength={120}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium" htmlFor="budget">Budget *</label>
          <input
            id="budget"
            name="budget"
            type="number"
            min="0"
            step="0.01"
            required
            value={form.budget}
            onChange={(e) => update("budget", e.target.value)}
            className="mt-1 w-full rounded-xl border px-3 py-3 text-sm"
            placeholder="e.g., 10000"
          />
        </div>
        <div>
          <label className="block text-sm font-medium" htmlFor="currency">Currency *</label>
          <select
            id="currency"
            name="currency"
            value={form.currency}
            onChange={(e) => update("currency", e.target.value)}
            className="mt-1 w-full rounded-xl border px-3 py-3 text-sm"
          >
            {["NGN", "USD", "GBP", "EUR", "CAD", "GHS", "ZAR"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium" htmlFor="exchange_date">Exchange date *</label>
          <input
            id="exchange_date"
            name="exchange_date"
            type="date"
            required
            value={form.exchange_date}
            onChange={(e) => update("exchange_date", e.target.value)}
            className="mt-1 w-full rounded-xl border px-3 py-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium" htmlFor="join_deadline">Joining deadline *</label>
          <input
            id="join_deadline"
            name="join_deadline"
            type="date"
            required
            value={form.join_deadline}
            onChange={(e) => update("join_deadline", e.target.value)}
            className="mt-1 w-full rounded-xl border px-3 py-3 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium" htmlFor="rules">Group rules (optional)</label>
        <textarea
          id="rules"
          name="rules"
          rows={4}
          value={form.rules}
          onChange={(e) => update("rules", e.target.value)}
          className="mt-1 w-full rounded-xl border px-3 py-3 text-sm"
          placeholder="e.g., Keep gifts within budget, bring wrapped gifts, and no perfume for allergy-sensitive teammates."
          maxLength={5000}
        />
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900" role="note">
        Blind mode is enabled for this exchange. For now, the organiser must not participate because MistleMatch cannot privately deliver each participant&apos;s match link to them.
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-60 sm:w-auto"
        >
          {submitting ? "Creating..." : "Create room"}
        </button>
      </div>
    </form>
  );
}
