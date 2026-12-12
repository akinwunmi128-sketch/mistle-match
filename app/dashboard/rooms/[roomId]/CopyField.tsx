"use client";

import { useState } from "react";

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div>
      <label className="block text-sm font-medium">{label}</label>
      <div className="mt-1 flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={value}
          className="min-h-[44px] w-full rounded-xl border bg-muted/30 px-3 py-2 text-sm font-mono"
          onFocus={(e) => e.currentTarget.select()}
        />
        <button
          type="button"
          onClick={copy}
          className="cta-shimmer inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
        >
          {copied ? "Copied!" : "Copy link"}
        </button>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground" aria-live="polite">{copied ? "Link copied to clipboard." : "Share this privately with your group."}</p>
    </div>
  );
}

