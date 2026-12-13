import type { Metadata } from "next";
import "./globals.css";
import { FestiveBackdrop } from "@/components/festive-backdrop";
import { HideOnHome } from "@/components/hide-on-home";

const SITE_URL = "https://mistle-match-4kus.vercel.app";
const SITE_TITLE = "MistleMatch - Free Secret Santa & Wishlist Matcher";
const SITE_DESCRIPTION =
  "Organise Secret Santa exchanges, collect wishlists, and match participants privately. 100% free.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "MistleMatch",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen overflow-x-hidden bg-[#FAFAFA] text-foreground antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[#0B2B22] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[#F5C451] focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#F5C451]"
        >
          Skip to main content
        </a>
        <FestiveBackdrop />
        <div className="relative z-10 flex min-h-screen flex-col">
          <div id="main-content" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </div>
          <HideOnHome>
            <footer className="border-t border-emerald-900/10 bg-gradient-to-r from-primary/50 to-primary px-4 py-8 text-center text-sm text-primary-foreground">
              <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-2">
                <p className="font-medium tracking-wide">© MistleMatch by Daniel Akinwunmi - 2026</p>
                <p className="text-xs text-primary-foreground/80">Simple, private, and free gift exchanges.</p>
              </div>
            </footer>
          </HideOnHome>
        </div>
      </body>
    </html>
  );
}
