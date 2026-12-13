import { ImageResponse } from "next/og";

export const alt = "MistleMatch - Free Secret Santa & Wishlist Matcher";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0B2B22 0%, #134637 58%, #1E634E 100%)",
          color: "#FAFAFA",
          padding: "72px",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -120,
            right: -80,
            width: 420,
            height: 420,
            borderRadius: 999,
            background: "rgba(245,196,81,0.14)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -160,
            left: 120,
            width: 360,
            height: 360,
            borderRadius: 999,
            background: "rgba(142,230,200,0.10)",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 84,
              height: 84,
              borderRadius: 22,
              background: "#F5C451",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#0B2B22",
              fontSize: 46,
              fontWeight: 700,
            }}
          >
            M
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>MistleMatch</div>
            <div style={{ fontSize: 20, color: "rgba(250,250,250,0.72)" }}>
              Free Secret Santa & Wishlist Matcher
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
            Make gift giving
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 72,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: -2,
              color: "#F5C451",
            }}
          >
            more exciting.
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "rgba(250,250,250,0.78)", maxWidth: 820 }}>
            Organise your exchange, collect wishlists, and reveal matches privately - 100% free.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {["No participant logins", "Private match links", "Blind mode"].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                border: "1px solid rgba(245,196,81,0.5)",
                borderRadius: 999,
                padding: "10px 22px",
                fontSize: 20,
                color: "#F5C451",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
