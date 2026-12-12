"use client";

import { useState } from "react";
import { buildMatchMessage, buildWhatsAppLink } from "@/lib/whatsapp/link";

type Props = {
  roomId: string;
  roomName?: string;
  participantId: string;
  participantName: string;
  participantPhone?: string;
  disabled?: boolean;
};

export function RecoverLinkButton({
  roomId,
  roomName,
  participantId,
  participantName,
  participantPhone,
  disabled,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matchUrl, setMatchUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function recover() {
    setError(null);
    setCopied(false);
    const ok = window.confirm(
      `Generate a replacement match link for ${participantName}? This will invalidate their previous link.`,
    );
    if (!ok) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/participants/${participantId}/recover-link`, {
        method: "POST",
      });
      const json = (await res.json().catch(() => null)) as
        | { data?: { matchUrl?: string; message?: string }; error?: { message?: string } }
        | null;
      if (!res.ok) {
        setError(json?.error?.message || "Could not regenerate link.");
        return;
      }
      setMatchUrl(json?.data?.matchUrl ?? null);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!matchUrl) return;
    try {
      await navigator.clipboard.writeText(matchUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={recover}
        disabled={disabled || loading}
        className="rounded-md border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-60"
      >
        {loading ? "Generating..." : matchUrl ? "Regenerate again" : "Regenerate link"}
      </button>
      {error && <p className="text-xs text-red-700">{error}</p>}
      {matchUrl && (
        <div className="rounded-md border bg-amber-50 p-2">
          <p className="text-xs text-amber-900">
            New private link (shown once). Previous link is now invalid. Share manually.
          </p>
          <div className="mt-2 flex gap-2">
            <input
              readOnly
              value={matchUrl}
              className="w-full min-w-[180px] rounded-md border bg-white px-2 py-1.5 font-mono text-[11px]"
              onFocus={(e) => e.currentTarget.select()}
            />
            <button
              type="button"
              onClick={copy}
              className="shrink-0 rounded-md border bg-white px-2 py-1.5 text-xs font-medium hover:bg-muted"
            >
              {copied ? "Copied" : "Copy"}
            </button>
            {participantPhone && !participantPhone.startsWith("pending-email:") && (
              <a
                href={buildWhatsAppLink(
                  participantPhone,
                  buildMatchMessage({
                    name: participantName,
                    matchUrl,
                    roomName: roomName || "Secret Santa",
                  }),
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
              >
                WhatsApp
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
