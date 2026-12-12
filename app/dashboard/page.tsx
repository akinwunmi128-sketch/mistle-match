import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireOrganizer } from "@/lib/auth/requireOrganizer";

type RoomRow = {
  id: string;
  name: string;
  group_name: string;
  slug: string;
  currency: string;
  budget: number;
  exchange_date: string;
  join_deadline: string;
  status: string;
  created_at: string;
};

type ParticipantSummaryRow = {
  room_id: string;
  onboarding_status: string;
};

function formatDate(value: string) {
  try {
    return new Date(value + "T00:00:00").toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

function statusClasses(status: string) {
  switch (status) {
    case "DRAWN":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "LOCKED":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "CANCELLED":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-white text-foreground border-border";
  }
}

export default async function DashboardPage() {
  const user = await requireOrganizer();
  const supabase = await createClient();

  const { data: rooms, error } = await supabase
    .from("rooms")
    .select("id,name,group_name,slug,currency,budget,exchange_date,join_deadline,status,created_at")
    .eq("organiser_id", user.id)
    .order("created_at", { ascending: false });

  const roomRows = (rooms ?? []) as RoomRow[];
  const roomIds = roomRows.map((r) => r.id);

  let participantRows: ParticipantSummaryRow[] = [];
  let participantSummaryError = false;
  if (roomIds.length > 0) {
    const { data: participants, error: participantsError } = await supabase
      .from("participants")
      .select("room_id,onboarding_status")
      .in("room_id", roomIds);

    if (participantsError) {
      console.error("Load participant summary failed", { message: participantsError.message, code: participantsError.code });
      participantSummaryError = true;
    } else {
      participantRows = (participants ?? []) as ParticipantSummaryRow[];
    }
  }

  const summaryByRoom = new Map<string, { total: number; ready: number }>();
  for (const row of participantRows) {
    const current = summaryByRoom.get(row.room_id) ?? { total: 0, ready: 0 };
    current.total += 1;
    if (row.onboarding_status === "JOINED_READY") current.ready += 1;
    summaryByRoom.set(row.room_id, current);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Organizer dashboard</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Your gift exchanges</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Create rooms, share invite links, and manage draws from your phone or desktop.
          </p>
        </div>
        <Link
          href="/dashboard/rooms/new"
          className="cta-shimmer inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-95 sm:w-auto"
        >
          Create new room
        </Link>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <p className="font-medium">Could not load rooms.</p>
          <p className="mt-1">{error.message || "Please refresh and try again."}</p>
        </div>
      )}

      {!error && roomRows.length === 0 && (
        <div className="mt-8 rounded-3xl border bg-white/90 p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 text-xl">✦</div>
          <h2 className="mt-4 text-lg font-semibold">No rooms yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Start your first Secret Santa in a minute. Add an event name, invite your group, and we&apos;ll handle the private matching.
          </p>
          <Link
            href="/dashboard/rooms/new"
            className="cta-shimmer mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-95 sm:w-auto"
          >
            Create your first room
          </Link>
        </div>
      )}

      {!error && roomRows.length > 0 && (
        <div className="mt-8 grid gap-4">
          {roomRows.map((room) => {
            const summary = summaryByRoom.get(room.id) ?? { total: 0, ready: 0 };
            const deadlinePassed = room.join_deadline < new Date().toISOString().slice(0, 10);
            return (
              <Link
                key={room.id}
                href={`/dashboard/rooms/${room.id}`}
                className="group block rounded-2xl border bg-white/95 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{room.group_name}</p>
                    <h2 className="mt-1 truncate text-lg font-semibold tracking-tight group-hover:text-emerald-800">{room.name}</h2>
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <span>{room.currency} {Number(room.budget).toLocaleString()}</span>
                      <span className="text-muted-foreground/50">•</span>
                      <span>Exchange {formatDate(room.exchange_date)}</span>
                      <span className="text-muted-foreground/50">•</span>
                      <span className={deadlinePassed ? "text-amber-700" : ""}>Deadline {formatDate(room.join_deadline)}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${statusClasses(room.status)}`}>{room.status}</span>
                    <span className="text-sm font-medium text-emerald-800 sm:hidden">Open →</span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-4 text-xs">
                  <span className="rounded-full bg-muted px-3 py-1.5 text-muted-foreground">
                    {summary.total} participant{summary.total === 1 ? "" : "s"}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800">
                    {summary.ready} ready
                  </span>
                  {participantSummaryError && <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-800">Summary unavailable</span>}
                  <span className="ml-auto hidden rounded-full px-1 py-1.5 font-medium text-emerald-800 sm:inline">Manage room →</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}

