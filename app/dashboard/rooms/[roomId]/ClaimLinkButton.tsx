"use client";

import { useState } from "react";

type Props = { roomId: string; participantId: string; participantName: string; disabled?: boolean };

export function ClaimLinkButton({ roomId, participantId, participantName, disabled }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimUrl, setClaimUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setError(null); setCopied(false);
    setLoading(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/participants/${participantId}/claim-link`, { method: "POST" });
      const json = await res.json().catch(() => null) as { data?: { claimUrl?: string }; error?: { message?: string } } | null;
      if (!res.ok) { setError(json?.error?.message || "Could not generate claim link."); return; }
      setClaimUrl(json?.data?.claimUrl ?? null);
    } catch { setError("Network error. Please try again."); } finally { setLoading(false); }
  }

  async function copy() {
    if (!claimUrl) return;
    try { await navigator.clipboard.writeText(claimUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={generate} disabled={disabled || loading} className="rounded-md border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-60">
        {loading ? "Generating..." : claimUrl ? "Regenerate claim link" : "Generate claim link"}
      </button>
      {error && <p className="text-xs text-red-700">{error}</p>}
      {claimUrl && (
        <div className="rounded-md border bg-amber-50 p-2">
          <p className="text-xs text-amber-900">Private claim link for {participantName} (shown once). Share manually. Previous unused claim links were revoked.</p>
          <div className="mt-2 flex gap-2">
            <input readOnly value={claimUrl} className="w-full min-w-[180px] rounded-md border bg-white px-2 py-1.5 font-mono text-[11px]" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" onClick={copy} className="shrink-0 rounded-md border bg-white px-2 py-1.5 text-xs font-medium hover:bg-muted">{copied ? "Copied" : "Copy"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
