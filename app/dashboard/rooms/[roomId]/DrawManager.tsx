"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { buildMatchMessage, buildWhatsAppLink } from "@/lib/whatsapp/link";

type Participant = { id: string; full_name: string; phone: string };

type ParticipantLink = {
  participantId: string;
  name: string;
  phone: string;
  matchUrl: string;
};

type DrawResponse = {
  roomName: string;
  status: string;
  participantCount: number;
  blindMode: boolean;
  organiserParticipates: boolean;
  participantLinks: ParticipantLink[];
  linksWithheld?: boolean;
  message?: string;
  mode?: string;
};

export function DrawManager({
  roomId,
  roomStatus,
  participantCount,
  readyCount,
  blindMode,
  organiserParticipates,
  participants,
  exclusions,
}: {
  roomId: string;
  roomStatus: string;
  participantCount: number;
  readyCount: number;
  blindMode: boolean;
  organiserParticipates: boolean;
  participants: Participant[];
  exclusions: Array<{ participant_a: string; participant_b: string }>;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DrawResponse | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [manualMap, setManualMap] = useState<Record<string, string>>({});
  const [blindConfirm, setBlindConfirm] = useState(false);

  const alreadyDrawn = roomStatus === "DRAWN" || result?.status === "DRAWN";
  const blindParticipantOrganizer = blindMode && organiserParticipates;
  const canAutoDraw = roomStatus === "OPEN" && participantCount >= 2 && readyCount === participantCount && !alreadyDrawn && !blindParticipantOrganizer;

  const exclusionSet = useMemo(() => {
    const s = new Set<string>();
    for (const e of exclusions) s.add([e.participant_a, e.participant_b].sort().join(":"));
    return s;
  }, [exclusions]);

  const manualComplete = participants.length >= 2 && participants.every((p) => {
    const r = manualMap[p.id];
    return !!r && r !== p.id && !selectedReceiversHasDup(manualMap, p.id, r) && !exclusionSet.has([p.id, r].sort().join(":"));
  }) && new Set(Object.values(manualMap)).size === participants.length;

  function selectedReceiversHasDup(map: Record<string, string>, giverId: string, receiverId: string) {
    // duplicate if another giver picked same receiver
    return Object.entries(map).some(([g, r]) => g !== giverId && r === receiverId);
  }

  function manualIssue(giverId: string): string | null {
    const receiverId = manualMap[giverId];
    if (!receiverId) return "Choose a recipient";
    if (receiverId === giverId) return "Cannot match themselves";
    if (selectedReceiversHasDup(manualMap, giverId, receiverId)) return "Recipient already selected";
    if (exclusionSet.has([giverId, receiverId].sort().join(":"))) return "Blocked by exclusion rule";
    return null;
  }

  const manualIssues = participants.map((p) => manualIssue(p.id)).filter(Boolean);
  const canManualDraw =
    roomStatus === "OPEN" &&
    participantCount >= 2 &&
    readyCount === participantCount &&
    !alreadyDrawn &&
    !blindParticipantOrganizer &&
    manualComplete &&
    (!blindMode || blindConfirm);

  function setManual(giverId: string, receiverId: string) {
    setManualMap((prev) => ({ ...prev, [giverId]: receiverId }));
  }

  async function runAutoDraw() {
    setError(null);
    const ok = window.confirm(
      "Run the Secret Santa draw now? This will lock the room and generate private match links. This action cannot be undone.",
    );
    if (!ok) return;
    setRunning(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/draw`, { method: "POST" });
      const json = (await res.json().catch(() => null)) as { data?: DrawResponse; error?: { message?: string } } | null;
      if (!res.ok) { setError(json?.error?.message || "Could not complete the draw."); return; }
      if (json?.data) { setResult(json.data); router.refresh(); }
    } catch { setError("Network error. Please try again."); }
    finally { setRunning(false); }
  }

  async function runManualDraw() {
    setError(null);
    if (blindMode && !blindConfirm) {
      setError("Blind mode is on. Confirm that you understand manual matching reveals pairings to you.");
      return;
    }
    const ok = window.confirm(
      "Lock these manual matches now? This will save the exact pairings you selected, generate private match links, and lock the room. This action cannot be undone.",
    );
    if (!ok) return;
    const assignments = participants.map((p) => ({ giver_id: p.id, receiver_id: manualMap[p.id] }));
    setRunning(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/manual-draw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments }),
      });
      const json = (await res.json().catch(() => null)) as { data?: DrawResponse; error?: { message?: string } } | null;
      if (!res.ok) { setError(json?.error?.message || "Could not save manual matches."); return; }
      if (json?.data) { setResult(json.data); router.refresh(); }
    } catch { setError("Network error. Please try again."); }
    finally { setRunning(false); }
  }

  async function copyLink(link: string, id: string) {
    try { await navigator.clipboard.writeText(link); setCopiedId(id); setTimeout(() => setCopiedId(null), 1500); } catch { setCopiedId(null); }
  }

  async function copyAll() {
    if (!result) return;
    const text = result.participantLinks.map((p) => `${p.name}: ${p.matchUrl}`).join("\n");
    try { await navigator.clipboard.writeText(text); setCopiedId("all"); setTimeout(() => setCopiedId(null), 1500); } catch {}
  }

  const matchedCount = participants.filter((p) => !!manualMap[p.id]).length;

  return (
    <section className="mt-6 surface p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-semibold">Draw matches</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Auto-match randomly or assign each giver manually. Both options generate private match links and lock the room.
          </p>
        </div>
        <span className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-medium ${alreadyDrawn ? "bg-green-50 text-green-700 border-green-200" : "bg-muted/30"}`}>
          {alreadyDrawn ? "Drawn" : roomStatus}
        </span>
      </div>

      {error && <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</div>}

      {!alreadyDrawn && (
        <div className="mt-4 space-y-4">
          <div className="text-sm text-muted-foreground">
            <p>Ready to draw: <span className="font-medium text-foreground">{readyCount}/{participantCount}</span> participants completed.</p>
            {participantCount < 2 && <p className="mt-1 text-amber-700">At least 2 participants are required.</p>}
            {participantCount >= 2 && readyCount !== participantCount && <p className="mt-1 text-amber-700">All participants must have a wishlist before the draw.</p>}
            {blindParticipantOrganizer && (
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                <strong>Draw unavailable:</strong> blind mode is on and the organiser is participating. MistleMatch cannot privately deliver match links yet, so draw is blocked. Use a non-participating organiser.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/20 p-1">
            <button type="button" onClick={() => setMode("auto")} className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-medium transition ${mode === "auto" ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              Auto-Match (Random)
            </button>
            <button type="button" onClick={() => setMode("manual")} className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-medium transition ${mode === "manual" ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              Manual Match
            </button>
          </div>

          {mode === "auto" ? (
            <div className="space-y-3 rounded-2xl border p-4">
              <p className="text-sm text-muted-foreground">MistleMatch will randomly assign recipients while respecting exclusions and preventing self-matches.</p>
              <button type="button" onClick={runAutoDraw} disabled={!canAutoDraw || running} className="cta-shimmer min-h-[48px] w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-60 sm:w-auto">
                {running ? "Running draw..." : "Run auto-match"}
              </button>
              <p className="text-xs text-muted-foreground">The draw runs once and locks the room.</p>
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">Pick a recipient for each giver. No self-matches, no duplicates, and exclusion rules are enforced.</p>
                <p className="text-sm font-medium text-emerald-800">{matchedCount}/{participantCount} matched</p>
              </div>

              {blindMode && !blindParticipantOrganizer && (
                <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900">
                  <input type="checkbox" checked={blindConfirm} onChange={(e) => setBlindConfirm(e.target.checked)} className="mt-1 h-4 w-4 rounded border-amber-400" />
                  <span><strong>Blind mode warning:</strong> manual matching shows you who is paired with whom. Check this to confirm you want to continue.</span>
                </label>
              )}

              <div className="space-y-3">
                {participants.map((giver) => {
                  const issue = manualIssue(giver.id);
                  const value = manualMap[giver.id] ?? "";
                  return (
                    <div key={giver.id} className="rounded-xl border bg-white/70 p-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{giver.full_name}</p>
                          <p className="text-xs text-muted-foreground">buys a gift for...</p>
                        </div>
                        <div className="flex-1">
                          <select
                            value={value}
                            onChange={(e) => setManual(giver.id, e.target.value)}
                            className="min-h-[44px] w-full rounded-xl border px-3 py-2 text-sm bg-white"
                            aria-label={`Select recipient for ${giver.full_name}`}
                          >
                            <option value="">Select recipient</option>
                            {participants.map((receiver) => {
                              const blockedByExclusion = exclusionSet.has([giver.id, receiver.id].sort().join(":"));
                              const takenByOther = Object.entries(manualMap).some(([g, r]) => g !== giver.id && r === receiver.id);
                              const disabled = receiver.id === giver.id || takenByOther;
                              const label = receiver.id === giver.id
                                ? `${receiver.full_name} (can't select self)`
                                : blockedByExclusion
                                  ? `${receiver.full_name} (exclusion rule)`
                                  : takenByOther
                                    ? `${receiver.full_name} (already selected)`
                                    : receiver.full_name;
                              return (
                                <option key={receiver.id} value={receiver.id} disabled={disabled}>
                                  {label}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      </div>
                      {value && issue && <p className="mt-2 text-xs text-amber-700">{issue}</p>}
                      {value && !issue && <p className="mt-2 text-xs text-emerald-700">Match looks good.</p>}
                    </div>
                  );
                })}
                {participants.length === 0 && <p className="text-sm text-muted-foreground">No participants yet.</p>}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  {manualIssues.length > 0 ? "Complete all selections to lock manual matches." : "All selections look valid. You can lock manual matches."}
                </p>
                <button type="button" onClick={runManualDraw} disabled={!canManualDraw || running} className="cta-shimmer min-h-[48px] w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-60 sm:w-auto">
                  {running ? "Saving matches..." : "Lock manual matches"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {alreadyDrawn && !result && (
        <div className="mt-4 rounded-xl border bg-muted/30 px-3 py-3 text-sm text-muted-foreground">
          This room has been drawn. Private match links/tokens were generated at draw time and raw tokens are not stored.
          {blindParticipantOrganizer ? (
            <span> Because this organizer is also a participant and there is no private participant delivery channel (and no automated WhatsApp sending), links were not shown for distribution.</span>
          ) : (
            <span> If a participant needs a new link, use the Regenerate link action in the Participants table below.</span>
          )}
        </div>
      )}

      {result && (
        <div className="mt-5 space-y-4">
          <div className={`rounded-xl border px-3 py-3 text-sm ${result.linksWithheld ? "border-amber-200 bg-amber-50 text-amber-900" : "border-green-200 bg-green-50 text-green-800"}`}>
            <p className="font-medium">{result.mode === "manual" ? "Manual matches locked" : "Draw complete"}</p>
            <p className="mt-1">{result.message || "Private links are ready for distribution."}</p>
            {!result.linksWithheld && <p className="mt-2 text-green-900/80"><strong>Important:</strong> copy and share these links now. Raw tokens are not stored and cannot be shown again later.</p>}
          </div>

          {!result.linksWithheld && result.participantLinks.length > 0 && (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Private match links</p>
                <button type="button" onClick={copyAll} className="min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted">
                  {copiedId === "all" ? "Copied all" : "Copy all"}
                </button>
              </div>
              <div className="space-y-3 md:hidden">
                {result.participantLinks.map((p) => (
                  <div key={p.participantId} className="rounded-xl border p-3">
                    <p className="font-medium text-sm">{p.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{p.phone}</p>
                    <input readOnly value={p.matchUrl} className="mt-2 w-full rounded-lg border bg-muted/20 px-2 py-2 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" onClick={() => copyLink(p.matchUrl, p.participantId)} className="min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted">{copiedId === p.participantId ? "Copied" : "Copy link"}</button>
                      {p.phone && !p.phone.startsWith("pending-email:") && (
                        <a href={buildWhatsAppLink(p.phone, buildMatchMessage({ name: p.name, matchUrl: p.matchUrl, roomName: result.roomName }))} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100">WhatsApp</a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto rounded-lg border md:block">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className="px-4 py-3 font-medium">Participant</th><th className="px-4 py-3 font-medium">WhatsApp</th><th className="px-4 py-3 font-medium">Private link</th><th className="px-4 py-3 font-medium">Action</th></tr>
                  </thead>
                  <tbody className="divide-y">
                    {result.participantLinks.map((p) => (
                      <tr key={p.participantId}>
                        <td className="px-4 py-3 font-medium">{p.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{p.phone}</td>
                        <td className="px-4 py-3"><input readOnly value={p.matchUrl} className="w-full min-w-[220px] rounded-md border bg-muted/20 px-2 py-1.5 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} /></td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <button type="button" onClick={() => copyLink(p.matchUrl, p.participantId)} className="rounded-md border px-2.5 py-1.5 text-xs font-medium hover:bg-muted">{copiedId === p.participantId ? "Copied" : "Copy"}</button>
                            {p.phone && !p.phone.startsWith("pending-email:") && (
                              <a href={buildWhatsAppLink(p.phone, buildMatchMessage({ name: p.name, matchUrl: p.matchUrl, roomName: result.roomName }))} target="_blank" rel="noopener noreferrer" className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100">WhatsApp</a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">No recipient assignments are shown here. Each link opens only that participant&apos;s own match.</p>
            </>
          )}

          {result.linksWithheld && (
            <div className="rounded-xl border bg-muted/30 px-3 py-3 text-sm text-muted-foreground">No private links are displayed. This app does not send messages automatically and cannot safely expose organizer-distributed links in this configuration.</div>
          )}
        </div>
      )}
    </section>
  );
}

