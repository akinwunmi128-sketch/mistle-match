"use client";

export function FestiveLights({ className = "" }: { className?: string }) {
  const bulbs = [
    { color: "#F5C451", glow: "rgba(245,196,81,0.9)" },
    { color: "#C83E4D", glow: "rgba(200,62,77,0.85)" },
    { color: "#2E8B57", glow: "rgba(46,139,87,0.85)" },
    { color: "#F5C451", glow: "rgba(245,196,81,0.9)" },
    { color: "#C83E4D", glow: "rgba(200,62,77,0.85)" },
    { color: "#2E8B57", glow: "rgba(46,139,87,0.85)" },
    { color: "#F5C451", glow: "rgba(245,196,81,0.9)" },
    { color: "#C83E4D", glow: "rgba(200,62,77,0.85)" },
  ];
  // repeat to fill width
  const items = Array.from({ length: 32 }, (_, i) => ({ ...bulbs[i % bulbs.length], i }));

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 z-20 overflow-hidden ${className}`}>
      <svg className="block h-8 w-full sm:h-9" viewBox="0 0 1200 36" preserveAspectRatio="none">
        <path d="M0,10 C80,34 160,34 240,18 C320,2 400,2 480,18 C560,34 640,34 720,18 C800,2 880,2 960,18 C1040,34 1120,34 1200,14" fill="none" stroke="rgba(245,196,81,0.28)" strokeWidth="1.5" />
      </svg>
      <div className="absolute inset-x-0 top-0 flex justify-between px-2 sm:px-4">
        {items.map((b) => (
          <span
            key={b.i}
            className="festive-bulb"
            style={{
              background: b.color,
              boxShadow: `0 0 8px ${b.glow}, 0 0 16px ${b.glow}`,
              animationDelay: `${(b.i % 6) * 0.18}s`,
              marginTop: `${6 + (b.i % 2) * 6}px`,
            }}
          />
        ))}
      </div>
      <style jsx>{`
        .festive-bulb {
          width: 7px;
          height: 10px;
          border-radius: 50% 50% 45% 45%;
          flex: 0 0 auto;
          opacity: 0.85;
          transform-origin: top center;
          animation: bulb-pulse 1.8s ease-in-out infinite;
        }
        @media (min-width: 640px) {
          .festive-bulb { width: 8px; height: 11px; }
        }
        @keyframes bulb-pulse {
          0%, 100% { transform: scale(0.92); filter: brightness(0.75) saturate(0.9); opacity: 0.55; }
          50% { transform: scale(1.08); filter: brightness(1.25) saturate(1.1); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .festive-bulb { animation: none !important; opacity: 0.8; filter: none; }
        }
        @media (max-width: 640px) {
          .festive-bulb:nth-child(2n) { display: none; }
        }
      `}</style>
    </div>
  );
}
