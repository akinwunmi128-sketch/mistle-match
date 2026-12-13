"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Hides a layout-level element (e.g. the global footer) on the landing page,
 * which renders its own single footer landmark.
 */
export function HideOnHome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return <>{children}</>;
}
