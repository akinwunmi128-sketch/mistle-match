import type { Metadata } from "next";
import "./globals.css";
import { FestiveBackdrop } from "@/components/festive-backdrop";

export const metadata: Metadata = {
  title: "MistleMatch - Free Secret Santa & Wishlist Matcher",
  description:
    "Organise Secret Santa exchanges, collect wishlists, and match participants privately. 100% free.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen overflow-x-hidden bg-[#FAFAFA] text-foreground antialiased">
        <FestiveBackdrop />
        <div className="relative z-10 flex min-h-screen flex-col">
          <div className="flex-1">{children}</div>
          <footer className="border-t border-emerald-900/10 bg-gradient-to-r from-primary/50 to-primary px-4 py-8 text-center text-sm text-primary-foreground">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-2">
              <p className="font-medium tracking-wide">© MistleMatch by Daniel Akinwunmi - 2026</p>
              <p className="text-xs text-primary-foreground/80">Simple, private, and free gift exchanges.</p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
