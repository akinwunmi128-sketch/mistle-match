import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireOrganizer } from "@/lib/auth/requireOrganizer";
import { buildGroupInviteMessage, buildWhatsAppShareLink } from "@/lib/whatsapp/link";
import { CopyField } from "./CopyField";
import { ExclusionsManager } from "./ExclusionsManager";
import { DrawManager } from "./DrawManager";
import { ParticipantsCsvTools } from "./ParticipantsCsvTools";
import { ParticipantsTable, type ParticipantItem } from "./ParticipantsTable";
import { RoomSettingsManager } from "./RoomSettingsManager";

interface RoomPageProps {
  params: Promise<{ roomId: string }>;
}

type RoomRow = {
  id: string;
  name: string;
  group_name: string;
  slug: string;
  currency: string;
  budget: number;
  exchange_date: string;
  join_deadline: string;
  rules: string | null;
  organiser_participates: boolean;
  blind_mode: boolean;
  status: string;
  created_at: string;
};

function formatDate(value: string) {
  try {
    return new Date(value + "T00:00:00").toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

export default async function RoomPage({ params }: RoomPageProps) {
  const user = await requireOrganizer();
  const { roomId } = await params;
  const supabase = await createClient();

  const { data: room, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("id", roomId)
    .eq("organiser_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Load room failed", { message: error.message, code: error.code });
  }

  if (!room) {
    notFound();
  }

  const r = room as RoomRow;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  const invitePath = `/join/${r.slug}`;
  const inviteUrl = appUrl ? `${appUrl}${invitePath}` : invitePath;

  const { data: participants, error: participantsError } = await supabase
    .from("participants")
    .select("id,full_name,phone,email,department,onboarding_status,created_at")
    .eq("room_id", r.id)
    .order("created_at", { ascending: false });

  if (participantsError) {
    console.error("Load participants failed", { message: participantsError.message, code: participantsError.code });
  }

  const { data: exclusions, error: exclusionsError } = await supabase
    .from("exclusions")
    .select("id,participant_a,participant_b,created_at")
    .eq("room_id", r.id)
    .order("created_at", { ascending: false });

  if (exclusionsError) {
    console.error("Load exclusions failed", { message: exclusionsError.message, code: exclusionsError.code });
  }

  const participantRows = (participants ?? []) as ParticipantItem[];
  const exclusionRows = (exclusions ?? []) as Array<{ id: string; participant_a: string; participant_b: string; created_at: string }>;
  const readyCount = participantRows.filter((p) => p.onboarding_status === "JOINED_READY").length;
  const whatsAppInviteHref = buildWhatsAppShareLink(
    buildGroupInviteMessage({
      inviteUrl,
      roomName: r.name,
      groupName: r.group_name,
    }),
  );

  return (
    <main className="py-8 sm:py-10">
      <div className="mb-6">
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <span aria-hidden="true">←</span> Back to dashboard
        </Link>
      </div>

      <div className="flex flex-col gap-4 rounded-3xl border bg-gradient-to-br from-white via-emerald-50/30 to-amber-50/30 p-5 shadow-sm sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">{r.group_name}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{r.name}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {r.currency} {Number(r.budget).toLocaleString()} <span className="mx-1.5 text-muted-foreground/60">•</span> Exchange {formatDate(r.exchange_date)} <span className="mx-1.5 text-muted-foreground/60">•</span> Deadline {formatDate(r.join_deadline)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex rounded-full border bg-white px-3 py-1.5 text-xs font-medium shadow-sm">
            {r.status}
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="surface p-5 sm:p-6">
          <h2 className="font-semibold">Invite participants</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Share this private join link. Participants do not need an account.
          </p>
          <div className="mt-4">
            <CopyField label="Invitation link" value={inviteUrl} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <a
              href={whatsAppInviteHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 transition hover:bg-emerald-100"
            >
              Share on WhatsApp
            </a>
            <p className="text-xs text-muted-foreground">
              {appUrl ? "Uses NEXT_PUBLIC_APP_URL." : "Set NEXT_PUBLIC_APP_URL for a full absolute link."}
            </p>
          </div>
        </section>

        <section className="surface p-5 sm:p-6">
          <h2 className="font-semibold">Room settings</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-dashed pb-3">
              <dt className="text-muted-foreground">Organiser participates</dt>
              <dd className="font-medium">{r.organiser_participates ? "Yes" : "No"}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-dashed pb-3">
              <dt className="text-muted-foreground">Blind mode</dt>
              <dd className="font-medium">{r.blind_mode ? "On" : "Off"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Room ID</dt>
              <dd className="font-mono text-xs text-muted-foreground">{r.id}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="surface mt-6 p-5 sm:p-6">
        <h2 className="font-semibold">Rules</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
          {r.rules?.trim() ? r.rules : "No custom rules added."}
        </p>
      </section>

      <RoomSettingsManager
        room={{
          id: r.id,
          name: r.name,
          group_name: r.group_name,
          budget: Number(r.budget),
          currency: r.currency,
          exchange_date: r.exchange_date,
          join_deadline: r.join_deadline,
          rules: r.rules,
          status: r.status,
        }}
      />

      <ExclusionsManager
        roomId={r.id}
        roomStatus={r.status}
        participants={participantRows.map((p) => ({ id: p.id, full_name: p.full_name }))}
        initialExclusions={exclusionRows}
      />
      {exclusionsError && <p className="mt-2 text-sm text-red-700">Could not load exclusions.</p>}

      <DrawManager
        roomId={r.id}
        roomStatus={r.status}
        participantCount={participantRows.length}
        readyCount={readyCount}
        blindMode={r.blind_mode}
        organiserParticipates={r.organiser_participates}
        participants={participantRows.map((p) => ({ id: p.id, full_name: p.full_name, phone: p.phone }))}
        exclusions={exclusionRows.map((e) => ({ participant_a: e.participant_a, participant_b: e.participant_b }))}
      />

      <ParticipantsCsvTools roomId={r.id} roomStatus={r.status} />

      <ParticipantsTable
        roomId={r.id}
        roomName={r.name}
        roomStatus={r.status}
        inviteUrl={inviteUrl}
        blindMode={r.blind_mode}
        organiserParticipates={r.organiser_participates}
        participants={participantRows}
        participantsError={Boolean(participantsError)}
      />

      <section className="surface mt-6 p-5 sm:p-6">
        <h2 className="font-semibold">Next steps</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Share the invite link with your group.</li>
          <li>Add exclusions if needed, then choose Auto-Match or Manual Match when everyone is ready.</li>
          <li>Copy each private match link and send it only to that participant.</li>
          <li>Do not share match links publicly; each match link is private.</li>
        </ul>
      </section>
    </main>
  );
}


