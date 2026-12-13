import Link from "next/link";
import { Gift } from "lucide-react";

export const metadata = {
  title: "Page Not Found | MistleMatch",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="relative mx-auto flex min-h-[70vh] w-full max-w-5xl flex-col px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B2B22] text-[#F5C451] shadow-sm">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-[#0B2B22]">MistleMatch</span>
        </Link>
        <Link
          href="/login"
          className="rounded-full border border-[#0B2B22]/15 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B2B22]/70 transition hover:bg-[#0B2B22]/5"
        >
          Sign in
        </Link>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#0B2B22]/10 bg-[#F5C451]/20 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1E634E]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
          Error 404
        </p>
        <p className="mt-6 text-[92px] font-semibold leading-none tracking-tight text-[#0B2B22] sm:text-[128px]">
          4<span className="text-[#F5C451]">0</span>4
        </p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#0B2B22] sm:text-3xl">
          This gift got lost in the snow.
        </h1>
        <p className="mt-3 max-w-md text-sm leading-7 text-[#4B5E58] sm:text-base">
          The page you&apos;re looking for doesn&apos;t exist or may have moved. Let&apos;s get you back to the exchange.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#0B2B22] px-6 py-3 text-sm font-semibold text-[#FAFAFA] shadow-sm transition hover:bg-[#134637]"
        >
          Back to Home
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      </section>
    </main>
  );
}
