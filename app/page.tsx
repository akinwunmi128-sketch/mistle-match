"use client";

import Link from "next/link";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { FestiveLights } from "@/components/festive-lights";
import { useEffect, useRef, useState, type ReactNode } from "react";

const navLinks = [
  { label: "HOW IT WORKS", href: "#how-it-works" },
  { label: "FEATURES", href: "#features" },
  { label: "WHY IT'S FREE", href: "#why-free" },
  { label: "FAQ", href: "#faq" },
];

const showcaseCards = [
  { title: "Room Setup", line1: "₦25,000 Budget", line2: "Lagos Office", tone: "from-emerald-50 to-white", tag: "Setup" },
  { title: "WhatsApp Invite Link", line1: "1-Click Share", line2: "No app install", tone: "from-amber-50 to-white", tag: "Share" },
  { title: "Participant Wishlist", line1: "3 Gift Slots", line2: "+ Sizes & prefs", tone: "from-white to-emerald-50", tag: "Wishlist" },
  { title: "Live Tracker", line1: "18/20 Joined", line2: "Ready for draw", tone: "from-emerald-100/70 to-white", tag: "Tracker" },
  { title: "Exclusion Rules", line1: "No Spouse Pairings", line2: "Fair matching", tone: "from-rose-50 to-white", tag: "Rules" },
  { title: "Mystery Match Reveal", line1: "You're gifting Ada!", line2: "Private link only", tone: "from-amber-50 to-emerald-50", tag: "Reveal" },
  { title: "Anonymous Q&A", line1: "Ask privately", line2: "No identity leak", tone: "from-white to-amber-50", tag: "Q&A" },
];

const marqueeItems = [
  "Corporate Teams",
  "Church Groups",
  "University Departments",
  "Friend Circles",
  "Remote Squads",
  "Family Exchanges",
];

const steps = [
  { n: "1", title: "Create Room", desc: "Set budget, date, and rules in minutes." },
  { n: "2", title: "Share on WhatsApp", desc: "Drop one invite link in your group chat." },
  { n: "3", title: "Collect Wishlists", desc: "Participants join and add gift ideas (no login)." },
  { n: "4", title: "Auto-Match & Reveal", desc: "Run a fair draw and share private match links." },
];

const faqs = [
  { q: "Is MistleMatch really free?", a: "Yes. MistleMatch is 100% free with no paywalls, no participant caps, and no subscriptions." },
  { q: "Do participants need to create an account?", a: "No. Only the organiser signs in. Participants join via link, submit wishlists, and open their private match link." },
  { q: "How does Blind Mode protect privacy?", a: "In Blind Mode, the organiser can run the exchange without seeing participant-specific assignments. Match links are private and validated server-side." },
  { q: "Can I share links on WhatsApp?", a: "Yes. MistleMatch is built for manual WhatsApp sharing. You copy invite/match links and share them yourself." },
  { q: "What stops unfair or leaked matches?", a: "Matching runs server-side with exclusion rules, no self-matches, and tokenized private match pages that only reveal the recipient's safe details." },
];

function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? undefined : { opacity: 0, y: 16 }}
      whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

function Counter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });
  const reduce = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (reduce) { setN(value); return; }
    let frame = 0;
    const start = performance.now();
    const dur = 900;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      setN(Math.round(p * value));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduce, value]);
  return <span ref={ref}>{n}{suffix}</span>;
}

function Snow() {
  const dots = Array.from({ length: 18 }, (_, i) => i);
  return (
    <div className="hero-snow pointer-events-none absolute inset-x-0 bottom-0 h-40 overflow-hidden" aria-hidden="true">
      {dots.map((i) => (
        <span
          key={i}
          style={{
            left: `${(i * 100) / 18}%`,
            animationDuration: `${8 + (i % 6)}s`,
            animationDelay: `${(i % 8) * 0.6}s`,
            transform: `scale(${0.6 + (i % 4) * 0.15})`,
          }}
        />
      ))}
    </div>
  );
}

function ShowcaseArc() {
  const reduce = useReducedMotion();
  const tilts = [-18, -12, -6, 0, 6, 12, 18];
  const y = [28, 16, 8, 0, 8, 16, 28];
  return (
    <div className="mt-10 md:mt-14">
      <div className="md:hidden -mx-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-4 snap-x snap-mandatory">
          {showcaseCards.map((card) => (
            <div key={card.title} className="snap-center w-[240px] shrink-0 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md">
              <CardPreview card={card} />
            </div>
          ))}
        </div>
      </div>
      <div className="hidden md:block">
        <div className="mx-auto flex max-w-6xl items-end justify-center gap-3 px-2 [perspective:1400px]">
          {showcaseCards.map((card, i) => (
            <motion.div
              key={card.title}
              initial={reduce ? undefined : { opacity: 0, y: 28 }}
              animate={reduce ? undefined : { opacity: 1, y: y[i], rotateZ: tilts[i] }}
              transition={{ duration: 0.7, delay: 0.15 + i * 0.05, ease: [0.16, 1, 0.3, 1] }}
              whileHover={reduce ? undefined : { y: y[i] - 10, rotateZ: 0, scale: 1.04, zIndex: 20 }}
              className="w-[150px] lg:w-[165px] xl:w-[180px] origin-bottom rounded-2xl border border-white/15 bg-white/10 p-2.5 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.45)] backdrop-blur-md"
              style={{ transformStyle: "preserve-3d" }}
            >
              <CardPreview card={card} />
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CardPreview({ card }: { card: (typeof showcaseCards)[number] }) {
  return (
    <div className={`rounded-xl bg-gradient-to-b ${card.tone} p-3 text-[#0B2B22] shadow-sm min-h-[180px] flex flex-col`}>
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-[#0B2B22]/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#0B2B22]/70">{card.tag}</span>
        <span className="h-1.5 w-1.5 rounded-full bg-[#C83E4D]" />
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-2 w-16 rounded-full bg-[#0B2B22]/10" />
        <p className="text-[13px] font-semibold leading-snug tracking-tight">{card.title}</p>
        <p className="text-[11px] text-[#0B2B22]/70">{card.line1}</p>
        <p className="text-[11px] text-[#0B2B22]/70">{card.line2}</p>
      </div>
      <div className="mt-auto pt-4">
        <div className="rounded-lg border border-[#0B2B22]/10 bg-white/70 px-2 py-1.5 text-[10px] font-medium text-[#0B2B22]/75">
          {card.title === "Mystery Match Reveal" ? "Open private link →" : "MistleMatch preview"}
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const reduce = useReducedMotion();
  return (
    <main className="min-h-screen bg-[#FAFAFA] text-[#0B2B22] overflow-x-hidden">
      <div className="mx-3 mt-3 sm:mx-4 sm:mt-4">
        <section className="relative overflow-hidden rounded-3xl border border-[#1b4f3e]/30 bg-gradient-to-b from-[#0B2B22] via-[#134637] to-[#1E634E] text-white shadow-[0_20px_80px_-30px_rgba(11,43,34,0.7)]">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -top-20 left-[15%] h-72 w-72 rounded-full bg-[#F5C451]/10 blur-3xl" />
            <div className="absolute top-10 right-[10%] h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute bottom-10 left-[45%] h-56 w-56 rounded-full bg-[#8ee6c8]/10 blur-3xl" />
            <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0b2b22]/50 to-transparent" />
          </div>
          <Snow />
          <FestiveLights className="opacity-95" />

          <motion.header
            initial={reduce ? undefined : { opacity: 0, y: 16 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8"
          >
            <Link href="/" className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5C451] text-[#0B2B22] shadow-sm">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M12 3v18M3 9h18" />
                  <path d="M7.5 6.5c0-1.7 1.3-3 3-3 1 0 1.9.5 2.5 1.2.6-.7 1.5-1.2 2.5-1.2 1.7 0 3 1.3 3 3 0 1-.4 1.8-1.1 2.5H8.6C7.9 8.3 7.5 7.5 7.5 6.5Z" />
                  <path d="M5 9h14v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9Z" />
                </svg>
              </span>
              <span className="text-base font-semibold tracking-tight text-white">MistleMatch</span>
            </Link>

            <nav className="hidden items-center gap-6 lg:flex">
              {navLinks.map((l) => (
                <a key={l.href} href={l.href} className="text-[11px] font-medium tracking-[0.18em] text-white/72 transition hover:text-white">
                  {l.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <Link href="/login" className="hidden sm:inline-flex rounded-full border border-white/20 px-4 py-2 text-[11px] font-semibold tracking-[0.14em] text-white/90 transition hover:bg-white/10">
                SIGN IN
              </Link>
              <Link href="/dashboard" className="cta-shimmer inline-flex items-center rounded-full bg-[#F5C451] px-4 py-2.5 text-[11px] font-semibold tracking-[0.14em] text-[#0B2B22] shadow-sm transition hover:brightness-105">
                START EXCHANGE
              </Link>
            </div>
          </motion.header>

          <div className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 sm:pb-10 sm:pt-10 lg:px-8 lg:pt-14">
            <div className="mx-auto max-w-4xl text-center">
              <motion.p
                initial={reduce ? undefined : { opacity: 0, y: 16 }}
                animate={reduce ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.05 }}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/80 backdrop-blur"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
                100% Free Secret Santa Platform
              </motion.p>
              <motion.h1
                initial={reduce ? undefined : { opacity: 0, y: 16 }}
                animate={reduce ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.1 }}
                className="mt-5 text-4xl font-semibold tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl"
              >
                Make Gift Giving
                <span className="block text-[#F7E7C3]">More Exciting.</span>
              </motion.h1>
              <motion.p
                initial={reduce ? undefined : { opacity: 0, y: 16 }}
                animate={reduce ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.18 }}
                className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-white/78 sm:text-base md:text-lg"
              >
                Organise your Secret Santa exchange, collect wishlists, and let everyone discover their mystery recipient — all in one simple, 100% free platform.
              </motion.p>
              <motion.div
                initial={reduce ? undefined : { opacity: 0, y: 16 }}
                animate={reduce ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.26 }}
                className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
              >
                <a href="#how-it-works" className="inline-flex items-center justify-center rounded-full border border-white/20 bg-white/8 px-6 py-3 text-sm font-medium text-white backdrop-blur transition hover:bg-white/12">
                  How It Works
                </a>
                <Link href="/login" className="group inline-flex items-center gap-2 rounded-full bg-[#F5C451] px-6 py-3 text-sm font-semibold text-[#0B2B22] shadow-sm transition hover:brightness-105">
                  Create a Gift Exchange
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0B2B22] text-[#F5C451] transition-transform duration-300 group-hover:rotate-45">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
                  </span>
                </Link>
              </motion.div>
            </div>

            <ShowcaseArc />

            <motion.p
              initial={reduce ? undefined : { opacity: 0 }}
              animate={reduce ? undefined : { opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.45 }}
              className="mx-auto mt-8 max-w-3xl text-center text-[11px] font-medium uppercase tracking-[0.2em] text-white/62 sm:text-xs"
            >
              Built for Workplaces, Churches, Universities & Friend Groups <span className="mx-2 text-[#F5C451]">•</span> ₦0 Forever
            </motion.p>
          </div>
        </section>
      </div>

      <div className="border-y border-[#0B2B22]/8 bg-white/70 py-4 backdrop-blur-sm">
        <div className="overflow-hidden">
          <div className="marquee-track">
            {[...marqueeItems, ...marqueeItems].map((item, i) => (
              <div key={`${item}-${i}`} className="flex items-center gap-4 px-5 sm:px-7">
                <span className="text-[#C83E4D]">✦</span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0B2B22]/70 sm:text-xs">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <Reveal className="mx-auto max-w-4xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#1E634E]">How it works / Why it feels better</p>
          <h2 className="mt-5 text-3xl font-semibold leading-[1.08] tracking-tight text-[#0B2B22] sm:text-4xl md:text-5xl">
            A smarter way to organise
            <span className="mx-2 inline-flex align-middle rounded-full bg-[#F5C451]/25 px-3 py-1 text-[#C83E4D]">🎁</span>
            exchanges — zero spreadsheets
            <span className="mx-2 inline-flex align-middle rounded-full bg-[#134637]/10 px-3 py-1 text-[#134637]">✨</span>
            and zero stress.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-[#0B2B22]/68 sm:text-base">
            Built for real groups who want the fun of Secret Santa without the chaos of manual pairing, lost wishlists, and awkward reveals.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Reveal delay={0.02} className="rounded-3xl bg-[#134637] p-6 text-white shadow-[0_18px_50px_-24px_rgba(19,70,55,0.7)] md:p-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/60">Speed</p>
            <div className="mt-6 flex items-end gap-2">
              <p className="text-6xl font-semibold tracking-tight text-[#F5C451] sm:text-7xl"><Counter value={3} /></p>
              <p className="pb-2 text-2xl font-medium text-white/85">Mins</p>
            </div>
            <p className="mt-5 max-w-sm text-sm leading-7 text-white/78">
              Average time to create a room, set your NGN/USD budget, and share a WhatsApp invite.
            </p>
            <div className="mt-8 flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-white/55">
              <span className="h-px w-8 bg-white/25" /> Quick setup
            </div>
          </Reveal>

          <Reveal delay={0.08} className="rounded-3xl border border-[#0B2B22]/10 bg-white p-6 shadow-sm md:p-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#0B2B22]/45">Value</p>
            <div className="mt-6 flex items-end gap-2">
              <p className="text-6xl font-semibold tracking-tight text-[#0B2B22] sm:text-7xl"><Counter value={100} suffix="%" /></p>
            </div>
            <p className="mt-4 text-base font-medium text-[#0B2B22]">Free Forever — No paywalls, no participant caps</p>
            <div className="mt-6 flex items-center gap-3">
              <div className="flex -space-x-2">
                {["A", "J", "M", "T"].map((l, i) => (
                  <div key={l} className={`inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-xs font-semibold ${["bg-[#F5C451] text-[#0B2B22]","bg-[#134637] text-white","bg-[#F2EBDD] text-[#0B2B22]","bg-[#C83E4D]/15 text-[#C83E4D]"][i]}`}>
                    {l}
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#0B2B22]/55">Loved by organisers everywhere</p>
            </div>
            <div className="mt-6 rounded-2xl bg-[#FAFAF8] p-4 border border-[#0B2B22]/6">
              <p className="text-sm leading-6 text-[#0B2B22]/75">“We used it for our office exchange and everyone got their match privately. No stress at all.”</p>
              <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B2B22]/45">HR / Community Organiser</p>
            </div>
          </Reveal>

          <Reveal delay={0.14} className="grid gap-4 md:col-span-2 xl:col-span-1">
            <div className="rounded-3xl bg-[#F5C451] p-6 text-[#0B2B22] shadow-sm md:p-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#0B2B22]/55">Privacy</p>
              <p className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">0 Leaks</p>
              <p className="mt-4 max-w-sm text-sm leading-7 text-[#0B2B22]/75">
                Blind Mode & private match links keep every pairing secret — even from the organiser when needed.
              </p>
            </div>
            <div className="rounded-3xl bg-[#0B2B22] p-6 text-white shadow-sm md:p-7 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/50">Frictionless</p>
                <p className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">Zero Logins Required for Participants</p>
              </div>
              <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#F5C451]">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 10V8a6 6 0 1 1 12 0v2"/><rect x="4" y="10" width="16" height="10" rx="2"/></svg>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Reveal className="rounded-3xl border border-[#0B2B22]/8 bg-white p-6 sm:p-8 md:p-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#1E634E]">Simple flow</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#0B2B22] sm:text-4xl">From invite to reveal in four steps.</h2>
            </div>
            <Link href="/login" className="group inline-flex items-center gap-2 self-start rounded-full bg-[#0B2B22] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#134637]">
              Start now
              <span className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">↗</span>
            </Link>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.05} className="rounded-2xl border border-[#0B2B22]/8 bg-[#FAFAF8] p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F5C451] text-sm font-semibold text-[#0B2B22]">{s.n}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0B2B22]/35">Step</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#0B2B22]">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#0B2B22]/68">{s.desc}</p>
              </Reveal>
            ))}
          </div>
        </Reveal>
      </section>

      <section id="why-free" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Reveal className="grid gap-4 rounded-3xl border border-[#0B2B22]/8 bg-[#F6F4EF] p-6 sm:p-8 md:grid-cols-[1.1fr_0.9fr] md:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#1E634E]">Why it’s free</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#0B2B22] sm:text-4xl">Premium experience. ₦0 price tag.</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#0B2B22]/70 sm:text-base">
              MistleMatch keeps things lightweight with manual WhatsApp sharing, smart text wishlists, and secure private links—so your group gets the magic without subscriptions or paywalls.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 md:justify-end">
            {["No ads clutter", "No participant caps", "WhatsApp-friendly", "Private match links"].map((pill) => (
              <span key={pill} className="rounded-full border border-[#0B2B22]/10 bg-white px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0B2B22]/70">{pill}</span>
            ))}
          </div>
        </Reveal>
      </section>

      <section id="faq" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#1E634E]">FAQ</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#0B2B22] sm:text-4xl">Questions, answered.</h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-[#0B2B22]/68">Everything organisers usually ask before launching their first room.</p>
          </Reveal>
          <div className="space-y-3">
            {faqs.map((item, i) => (
              <Reveal key={item.q} delay={i * 0.03}>
                <details className="group rounded-2xl border border-[#0B2B22]/10 bg-white p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[#0B2B22]">
                    <span className="pr-2 text-sm sm:text-base">{item.q}</span>
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0B2B22]/10 bg-[#FAFAF8] text-[#0B2B22]/60 transition-transform duration-200 group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-7 text-[#0B2B22]/68">{item.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
        <Reveal className="relative overflow-hidden rounded-3xl bg-[#0B2B22] px-6 py-10 text-white sm:px-10 md:py-12">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#F5C451]/15 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-[#8ee6c8]/10 blur-3xl" aria-hidden="true" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/55">Ready to play Santa?</p>
          <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">Start your free Secret Santa group in 30 seconds.</h2>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/72 sm:text-base">Create a room, share one WhatsApp link, and let MistleMatch handle the matching privately.</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/dashboard" className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#F5C451] px-6 py-3 text-sm font-semibold text-[#0B2B22] transition hover:brightness-105">
              Start Exchange
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0B2B22] text-[#F5C451] transition-transform duration-300 group-hover:rotate-45">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
              </span>
            </Link>
            <Link href="/login" className="inline-flex items-center justify-center rounded-full border border-white/20 px-6 py-3 text-sm font-medium text-white transition hover:bg-white/10">Organiser sign in</Link>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-[#0B2B22]/8 bg-[#FAFAFA]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-[#0B2B22]/65 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <p className="font-medium text-[#0B2B22]">MistleMatch</p>
            <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[#0B2B22]/45">Simple, private, and free gift exchanges.</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <a href="#how-it-works" className="hover:text-[#0B2B22]">How it works</a>
            <a href="#features" className="hover:text-[#0B2B22]">Features</a>
            <a href="#faq" className="hover:text-[#0B2B22]">FAQ</a>
            <Link href="/login" className="hover:text-[#0B2B22]">Sign in</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}




