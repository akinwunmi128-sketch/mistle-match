"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type RoomSettingsProps = {
  room: {
    id: string;
    name: string;
    group_name: string;
    budget: number;
    currency: string;
    exchange_date: string;
    join_deadline: string;
    rules: string | null;
    status: string;
  };
};

export function RoomSettingsManager({ room }: RoomSettingsProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(room.name);
  const [groupName, setGroupName] = useState(room.group_name);
  const [budget, setBudget] = useState(String(room.budget));
  const [currency, setCurrency] = useState(room.currency);
  const [exchangeDate, setExchangeDate] = useState(room.exchange_date);
  const [joinDeadline, setJoinDeadline] = useState(room.join_deadline);
  const [rules, setRules] = useState(room.rules ?? "");
  const [status, setStatus] = useState(room.status);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const isTerminal = room.status === "COMPLETED" || room.status === "CANCELLED";
  const isDrawn = room.status === "DRAWN";

  const statusOptions =
    room.status === "DRAWN"
      ? ["DRAWN", "COMPLETED", "CANCELLED"]
      : room.status === "OPEN" || room.status === "LOCKED" || room.status === "DRAFT"
        ? ["OPEN", "LOCKED", "CANCELLED"]
        : [room.status];

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMessage(null);

    if (!name.trim() || !groupName.trim()) {
      setError("Event name and group / organization are required.");
      return;
    }
    if (joinDeadline > exchangeDate) {
      setError("Joining deadline cannot be later than the exchange date.");
      return;
    }
    if (status === "CANCELLED" && room.status !== "CANCELLED") {
      const confirmed = window.confirm(
        "Cancel this exchange? Any existing match links will be revoked and participants will no longer be able to join.",
      );
      if (!confirmed) return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          group_name: groupName.trim(),
          budget: Number(budget),
          currency,
          exchange_date: exchangeDate,
          join_deadline: joinDeadline,
          rules,
          status,
        }),
      });
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setError(json?.error?.message || "Could not save room settings.");
        return;
      }
      setSavedMessage("Room settings saved.");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRoom() {
    setError(null);
    const typed = window.prompt(
      `To permanently delete "${room.name}" and all its participants, wishlists, and assignments, type the room name:`,
    );
    if (typed === null) return;
    if (typed.trim() !== room.name.trim()) {
      setError("Room name did not match. Deletion cancelled.");
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(`/api/rooms/${room.id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setError(json?.error?.message || "Could not delete room.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="mt-6 surface p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold">Manage room settings</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Update event details, lock or cancel registrations, or delete this room.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            setError(null);
            setSavedMessage(null);
          }}
          className="min-h-[44px] rounded-xl border px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          {open ? "Hide settings" : "Edit settings"}
        </button>
      </div>

      {open && (
        <form onSubmit={saveSettings} className="mt-5 space-y-4 border-t pt-5">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </div>
          )}
          {savedMessage && (
            <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800" role="status">
              {savedMessage}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium" htmlFor="edit-name">Event Name</label>
              <input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} disabled={saving || deleting || isTerminal} maxLength={120} required className="mt-1 w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., End-of-Year Secret Santa 2026" />
            </div>
            <div>
              <label className="block text-sm font-medium" htmlFor="edit-group">Group / Organization</label>
              <input id="edit-group" value={groupName} onChange={(e) => setGroupName(e.target.value)} disabled={saving || deleting || isTerminal} maxLength={120} required className="mt-1 w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., Marketing Team, Choir Department, or Close Friends" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium" htmlFor="edit-budget">Budget</label>
              <input id="edit-budget" type="number" min="0" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} disabled={saving || deleting || isTerminal} required className="mt-1 w-full rounded-xl border px-3 py-3 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium" htmlFor="edit-currency">Currency</label>
              <select id="edit-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={saving || deleting || isTerminal} className="mt-1 w-full rounded-xl border px-3 py-3 text-sm">
                {["NGN", "USD", "GBP", "EUR", "CAD", "GHS", "ZAR"].map((c) => (<option key={c} value={c}>{c}</option>))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium" htmlFor="edit-status">Status</label>
              <select id="edit-status" value={status} onChange={(e) => setStatus(e.target.value)} disabled={saving || deleting || isTerminal} className="mt-1 w-full rounded-xl border px-3 py-3 text-sm">
                {statusOptions.map((s) => (<option key={s} value={s}>{s}</option>))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium" htmlFor="edit-exchange-date">Exchange date</label>
              <input id="edit-exchange-date" type="date" value={exchangeDate} onChange={(e) => setExchangeDate(e.target.value)} disabled={saving || deleting || isTerminal} required className="mt-1 w-full rounded-xl border px-3 py-3 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium" htmlFor="edit-join-deadline">Joining deadline</label>
              <input id="edit-join-deadline" type="date" value={joinDeadline} onChange={(e) => setJoinDeadline(e.target.value)} disabled={saving || deleting || isTerminal || isDrawn} required className="mt-1 w-full rounded-xl border px-3 py-3 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="edit-rules">Group rules</label>
            <textarea id="edit-rules" rows={3} value={rules} onChange={(e) => setRules(e.target.value)} disabled={saving || deleting || isTerminal} maxLength={5000} className="mt-1 w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., Keep gifts within budget and bring them wrapped." />
          </div>

          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={deleteRoom} disabled={saving || deleting} className="min-h-[44px] rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60">
              {deleting ? "Deleting..." : "Delete room"}
            </button>
            {!isTerminal && (
              <button type="submit" disabled={saving || deleting} className="min-h-[44px] rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-60">
                {saving ? "Saving..." : "Save changes"}
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
