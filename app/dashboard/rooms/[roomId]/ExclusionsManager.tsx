"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Participant = { id: string; full_name: string };
type Exclusion = { id: string; participant_a: string; participant_b: string; created_at: string };

export function ExclusionsManager({
  roomId,
  roomStatus,
  participants,
  initialExclusions,
}: {
  roomId: string;
  roomStatus: string;
  participants: Participant[];
  initialExclusions: Exclusion[];
}) {
  const router = useRouter();
  const [exclusions, setExclusions] = useState<Exclusion[]>(initialExclusions);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [participantFilter, setParticipantFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const byId = useMemo(() => new Map(participants.map((p) => [p.id, p.full_name])), [participants]);
  const filteredParticipants = useMemo(() => {
    const q = participantFilter.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter((p) => p.full_name.toLowerCase().includes(q));
  }, [participants, participantFilter]);
  const locked = roomStatus === "DRAWN";
  const canEdit = roomStatus === "OPEN" && !locked;

  async function addExclusion(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!a || !b) {
      setError("Select two participants.");
      return;
    }
    if (a === b) {
      setError("Choose two different participants.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/exclusions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantAId: a, participantBId: b }),
      });
      const json = (await res.json().catch(() => null)) as { data?: { exclusion?: Exclusion }; error?: { message?: string } } | null;
      if (!res.ok) {
        setError(json?.error?.message || "Could not add exclusion.");
        return;
      }
      const created = json?.data?.exclusion;
      if (created) {
        setExclusions((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
      }
      setA("");
      setB("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function removeExclusion(exclusionId: string) {
    setError(null);
    setDeletingId(exclusionId);
    try {
      const res = await fetch(`/api/rooms/${roomId}/exclusions/${exclusionId}`, { method: "DELETE" });
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setError(json?.error?.message || "Could not remove exclusion.");
        return;
      }
      setExclusions((prev) => prev.filter((x) => x.id !== exclusionId));
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Exclusions</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Prevent specific people from being matched with each other (e.g. spouses, roommates).
          </p>
        </div>
        <span className="text-xs text-muted-foreground">{exclusions.length} rule{exclusions.length === 1 ? "" : "s"}</span>
      </div>

      {locked && (
        <p className="mt-4 rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          This room has been drawn. Exclusions are locked.
        </p>
      )}

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      {canEdit && (
        <div className="mt-4 space-y-3">
          {participants.length > 6 && (
            <div>
              <label className="sr-only" htmlFor="excl-filter">Filter participants</label>
              <input
                id="excl-filter"
                type="search"
                value={participantFilter}
                onChange={(e) => setParticipantFilter(e.target.value)}
                placeholder="Filter participants by name..."
                className="w-full rounded-md border px-3 py-1.5 text-sm sm:w-64"
              />
            </div>
          )}
          <form onSubmit={addExclusion} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label className="block text-sm font-medium" htmlFor="excl-a">Participant A</label>
              <select
                id="excl-a"
                value={a}
                onChange={(e) => setA(e.target.value)}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                disabled={saving || participants.length < 2}
              >
                <option value="">Select participant</option>
                {filteredParticipants.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium" htmlFor="excl-b">Participant B</label>
              <select
                id="excl-b"
                value={b}
                onChange={(e) => setB(e.target.value)}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                disabled={saving || participants.length < 2}
              >
                <option value="">Select participant</option>
                {filteredParticipants.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={saving || participants.length < 2}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-60"
            >
              {saving ? "Adding..." : "Add exclusion"}
            </button>
          </form>
        </div>
      )}

      {!canEdit && !locked && (
        <p className="mt-4 text-sm text-muted-foreground">Exclusions can only be edited while the room is open.</p>
      )}

      {participants.length < 2 && (
        <p className="mt-4 text-sm text-muted-foreground">Add at least two participants before creating exclusions.</p>
      )}

      <div className="mt-5">
        {exclusions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No exclusions yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {exclusions.map((ex) => {
              const nameA = byId.get(ex.participant_a) ?? "Unknown participant";
              const nameB = byId.get(ex.participant_b) ?? "Unknown participant";
              return (
                <li key={ex.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span>
                    <span className="font-medium">{nameA}</span>
                    <span className="mx-2 text-muted-foreground">↔</span>
                    <span className="font-medium">{nameB}</span>
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeExclusion(ex.id)}
                      disabled={deletingId === ex.id}
                      className="rounded-md border px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      {deletingId === ex.id ? "Removing..." : "Remove"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
