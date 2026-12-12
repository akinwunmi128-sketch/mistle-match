import Link from "next/link";
import { Gift } from "lucide-react";
import { requireOrganizer } from "@/lib/auth/requireOrganizer";
import { FestiveLights } from "@/components/festive-lights";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireOrganizer();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-white/80 backdrop-blur-md">
        <FestiveLights className="opacity-90" />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pb-3 pt-5 sm:pt-6">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Gift className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-semibold tracking-tight">MistleMatch</span>
            </Link>
            <nav className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
              <Link href="/dashboard" className="rounded-lg px-2.5 py-1.5 hover:bg-muted hover:text-foreground">Dashboard</Link>
              <Link href="/dashboard/rooms/new" className="rounded-lg px-2.5 py-1.5 hover:bg-muted hover:text-foreground">New room</Link>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <p className="hidden max-w-[220px] truncate text-sm text-muted-foreground md:block" title={user.email ?? undefined}>
              {user.email ?? "Signed in"}
            </p>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="min-h-[44px] rounded-xl border bg-white px-3 py-2 text-sm font-medium hover:bg-muted"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4">
        {children}
      </div>
    </div>
  );
}
