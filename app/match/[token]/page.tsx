import Link from "next/link";
import { Gift, Sparkles, ShieldCheck } from "lucide-react";
import { getMatchViewByToken } from "@/lib/match/getMatchView";
import { QnASection } from "./QnASection";

interface MatchPageProps {
  params: Promise<{ token: string }>;
}

export const metadata = {
  title: "Your Secret Santa Match | MistleMatch",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function formatDate(value: string) {
  try {
    return new Date(value + "T00:00:00").toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

function formatBudget(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${Number(amount).toLocaleString()}`;
  }
}

function maskToken(token: string): string {
  if (token.length <= 10) return "********";
  return `${token.slice(0, 4)}••••${token.slice(-4)}`;
}

export default async function MatchPage({ params }: MatchPageProps) {
  const { token } = await params;
  const result = await getMatchViewByToken(token);

  if (!result.ok) {
    const isExpired = result.code === "EXPIRED";
    return (
      <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
        <p className="text-sm font-medium text-primary">MistleMatch</p>
        <div className="mt-4 rounded-3xl border bg-white/95 p-6 shadow-sm">
          <h1 className="text-2xl font-semibold tracking-tight">{isExpired ? "This link has expired" : "This match link is not available"}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {isExpired
              ? "This private match link is no longer valid. Ask your organizer to regenerate a new link for you."
              : "This private match link is invalid or has been replaced. Please use the latest link from your organizer."}
          </p>
          <p className="mt-3 text-xs text-muted-foreground">Tip: keep your match link private. It only works for your assignment.</p>
          <Link href="/" className="mt-6 inline-flex min-h-[44px] items-center rounded-xl border bg-white px-4 py-2 text-sm font-medium hover:bg-muted">
            ← Back to home
          </Link>
        </div>
      </main>
    );
  }

  const { data } = result;
  const recipient = data.recipient;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-primary">MistleMatch</p>
        <p className="rounded-full border bg-white/80 px-3 py-1 text-[11px] text-muted-foreground">Private link {maskToken(token)}</p>
      </div>

      <section className="mt-4 overflow-hidden rounded-[28px] border bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-950 p-6 text-white shadow-lg sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-50 ring-1 ring-white/15">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Your Secret Santa match is ready
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">A little holiday mystery...</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/90">
          Tap to reveal who you&apos;re gifting. Keep it secret, keep it thoughtful.
        </p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs sm:text-sm">
          <span className="rounded-full bg-white/12 px-3 py-1.5 ring-1 ring-white/15">{data.room.name}</span>
          <span className="rounded-full bg-white/12 px-3 py-1.5 ring-1 ring-white/15">{data.room.group_name}</span>
          <span className="rounded-full bg-amber-300/20 px-3 py-1.5 text-amber-100 ring-1 ring-amber-200/30">Budget {formatBudget(Number(data.room.budget), data.room.currency)}</span>
          <span className="rounded-full bg-white/12 px-3 py-1.5 ring-1 ring-white/15">Exchange {formatDate(data.room.exchange_date)}</span>
        </div>

        <details className="group mt-6 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
          <summary className="list-none cursor-pointer">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-amber-300/20 ring-1 ring-amber-200/30">
                <Gift className="h-9 w-9 text-amber-100 transition duration-300 group-open:scale-110 group-open:rotate-6" aria-hidden="true" />
                <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#F5C451] shadow-[0_0_12px_rgba(245,196,81,0.9)]" />
                <span className="absolute -left-1 bottom-2 h-2.5 w-2.5 rounded-full bg-[#C83E4D] shadow-[0_0_10px_rgba(200,62,77,0.8)]" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-emerald-50/90">Your match is wrapped and ready</p>
                <p className="mt-1 text-xs text-emerald-50/75">Open your private reveal when you&apos;re ready.</p>
              </div>
              <span className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#F5C451] px-5 py-3 text-sm font-semibold text-[#0B2B22] shadow-sm transition hover:brightness-105 sm:w-auto">
                <span className="group-open:hidden">Reveal My Match</span>
                <span className="hidden group-open:inline">Match Revealed</span>
              </span>
            </div>
          </summary>
          <div className="relative mt-5 overflow-hidden rounded-2xl border border-white/15 bg-emerald-950/30 p-5 text-center">
            <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center gap-3 pt-2" aria-hidden="true">
              <span className="confetti-dot bg-[#F5C451]" style={{ ['--x' as string]: '-28px', ['--d' as string]: '0s' }} />
              <span className="confetti-dot bg-[#C83E4D]" style={{ ['--x' as string]: '-10px', ['--d' as string]: '.05s' }} />
              <span className="confetti-dot bg-[#7fd7b3]" style={{ ['--x' as string]: '8px', ['--d' as string]: '.1s' }} />
              <span className="confetti-dot bg-[#F5C451]" style={{ ['--x' as string]: '24px', ['--d' as string]: '.02s' }} />
              <span className="confetti-dot bg-[#C83E4D]" style={{ ['--x' as string]: '40px', ['--d' as string]: '.08s' }} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-100/90">You&apos;re gifting</p>
            <p className="reveal-name mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{recipient.full_name}</p>
            <p className="mt-2 text-sm text-emerald-50/80">Shhh... keep it between you and MistleMatch.</p>
            <div className="mt-4 flex justify-center gap-2" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-[#F5C451] shadow-[0_0_10px_rgba(245,196,81,0.9)]" />
              <span className="h-2 w-2 rounded-full bg-[#C83E4D] shadow-[0_0_10px_rgba(200,62,77,0.8)]" />
              <span className="h-2 w-2 rounded-full bg-[#7fd7b3] shadow-[0_0_10px_rgba(127,215,179,0.8)]" />
            </div>
            <style>{`
              .confetti-dot{width:8px;height:8px;border-radius:999px;opacity:0;transform:translate3d(0,0,0) scale(.6);box-shadow:0 0 10px rgba(255,255,255,.25);}
              details[open] .confetti-dot{animation:confetti-burst 900ms ease-out var(--d,0s) forwards;}
              details[open] .reveal-name{animation:reveal-pop 420ms ease-out both;}
              @keyframes confetti-burst{0%{opacity:0;transform:translate3d(0,-6px,0) scale(.5)}20%{opacity:1}100%{opacity:0;transform:translate3d(var(--x,0px),70px,0) scale(1)}}
              @keyframes reveal-pop{0%{opacity:0;transform:translateY(8px) scale(.98)}100%{opacity:1;transform:translateY(0) scale(1)}}
              @media (prefers-reduced-motion: reduce){details[open] .confetti-dot,details[open] .reveal-name{animation:none!important;opacity:1;transform:none}}
            `}</style>
          </div>
        </details>
      </section>

      <div className="mt-6 grid gap-5">
        <section className="rounded-2xl border bg-white/95 p-5 shadow-sm sm:p-6">
          <h2 className="font-semibold">About {recipient.full_name}</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Department / Team</dt>
              <dd className="mt-1 font-medium">{recipient.department || "Not shared"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Favourite colours</dt>
              <dd className="mt-1 font-medium">{recipient.favourite_colours?.length ? recipient.favourite_colours.join(", ") : "Not shared"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Shirt / Shoe size</dt>
              <dd className="mt-1 font-medium">{[recipient.shirt_size, recipient.shoe_size].filter(Boolean).join(" / ") || "Not shared"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Favourite scents</dt>
              <dd className="mt-1 font-medium">{recipient.favourite_scents?.length ? recipient.favourite_scents.join(", ") : "Not shared"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">Allergies / things to avoid</dt>
              <dd className="mt-1 whitespace-pre-wrap font-medium">{recipient.restrictions || "None listed"}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border bg-white/95 p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-100">
              <Gift className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-semibold">Wishlist ideas</h2>
              <p className="text-sm text-muted-foreground">Pick something they&apos;ll actually love.</p>
            </div>
          </div>

          {recipient.wishlist.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No wishlist items were added yet.</p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {recipient.wishlist.map((item, idx) => (
                <li key={`${item.item_name}-${idx}`} className="rounded-2xl border bg-muted/10 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{item.item_name}</p>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {item.store_hint && <span>Store: {item.store_hint}</span>}
                        {item.estimated_price != null && <span>Est. {formatBudget(Number(item.estimated_price), data.room.currency)}</span>}
                      </div>
                      {item.item_url && (
                        <a href={item.item_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block break-all text-sm text-primary underline underline-offset-2">
                          {item.item_url}
                        </a>
                      )}
                    </div>
                    {item.item_url && (
                      <a href={item.item_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center justify-center rounded-xl border bg-white px-4 py-2 text-sm font-medium hover:bg-muted sm:shrink-0">
                        Open link
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {data.room.rules?.trim() && (
          <section className="rounded-2xl border bg-white/95 p-5 shadow-sm sm:p-6">
            <h2 className="font-semibold">Room rules</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{data.room.rules}</p>
          </section>
        )}

        <QnASection token={token} />

        <section className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5 text-sm text-muted-foreground sm:p-6">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 ring-1 ring-emerald-100">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="font-medium text-foreground">Privacy reminder</p>
              <p className="mt-1 leading-6">This link is personal to you. Don&apos;t share screenshots that reveal who you got. MistleMatch never exposes the full assignment list.</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}


