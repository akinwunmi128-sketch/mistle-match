"use client";

export function FestiveBackdrop() {
  const particles = Array.from({ length: 30 }, (_, i) => {
    const tone = i % 3 === 0 ? "gold" : i % 3 === 1 ? "pine" : "snow";
    return { i, tone };
  });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      <div className="absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_top,rgba(245,196,81,0.18),transparent_68%)]" />
      <div className="absolute inset-x-0 bottom-0 h-52 bg-[radial-gradient(ellipse_at_bottom,rgba(30,99,78,0.10),transparent_70%)]" />
      <div className="absolute inset-0">
        {particles.map(({ i, tone }) => {
          const left = (i * 100) / 30;
          const size = tone === "snow" ? 6 + (i % 4) * 2 : 5 + (i % 3) * 2;
          const dur = 11 + (i % 7) * 1.6;
          const delay = (i % 10) * 0.7;
          const drift = (i % 2 === 0 ? 1 : -1) * (10 + (i % 5) * 6);
          return (
            <span
              key={i}
              className={`festive-particle festive-${tone}`}
              style={{
                left: `${left}%`,
                width: `${size}px`,
                height: `${size}px`,
                animationDuration: `${dur}s, ${3 + (i % 4)}s`,
                animationDelay: `${delay}s, ${delay / 2}s`,
                opacity: tone === "snow" ? 0.82 : 0.72,
                ["--drift" as string]: `${drift}px`,
              }}
            />
          );
        })}
      </div>
      <style jsx>{`
        .festive-particle {
          position: absolute;
          top: -8vh;
          border-radius: 999px;
          will-change: transform, opacity;
          animation-name: snowfall-drift, festive-twinkle;
          animation-timing-function: linear, ease-in-out;
          animation-iteration-count: infinite, infinite;
        }
        .festive-snow {
          background: rgba(255,255,255,0.98);
          box-shadow: 0 0 0 1px rgba(255,255,255,0.35), 0 0 10px rgba(255,255,255,0.55);
        }
        .festive-gold {
          background: radial-gradient(circle at 30% 30%, #ffe9a6, #f5c451 70%);
          box-shadow: 0 0 10px rgba(245,196,81,0.55), 0 0 2px rgba(120,78,10,0.25);
        }
        .festive-pine {
          background: radial-gradient(circle at 30% 30%, #7fd7b3, #1e634e 75%);
          box-shadow: 0 0 10px rgba(30,99,78,0.28);
        }
        @keyframes snowfall-drift {
          0% { transform: translate3d(0, -10vh, 0) scale(0.9); }
          25% { transform: translate3d(calc(var(--drift) * 0.35), 20vh, 0) scale(1); }
          50% { transform: translate3d(calc(var(--drift) * -0.2), 50vh, 0) scale(0.95); }
          75% { transform: translate3d(calc(var(--drift) * 0.5), 80vh, 0) scale(1); }
          100% { transform: translate3d(var(--drift), 112vh, 0) scale(0.92); }
        }
        @keyframes festive-twinkle {
          0%, 100% { filter: brightness(0.95); opacity: 0.55; }
          50% { filter: brightness(1.2); opacity: 0.9; }
        }
        @media (max-width: 640px) {
          .festive-particle:nth-child(3n) { display: none; }
          .festive-particle { opacity: 0.62 !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .festive-particle { animation: none !important; display: none; }
        }
      `}</style>
    </div>
  );
}
