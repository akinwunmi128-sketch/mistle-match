"use client";

import { useMemo, useState } from "react";
import { buildReminderMessage, buildWhatsAppLink } from "@/lib/whatsapp/link";
import { ClaimLinkButton } from "./ClaimLinkButton";
import { RecoverLinkButton } from "./RecoverLinkButton";

export type ParticipantItem = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  department: string | null;
  onboarding_status: string;
  created_at: string;
};

function formatDateTime(value: string) {
  try {
    return new Date(value).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

function statusLabel(status: string) {
  switch (status) {
    case "JOINED_READY":
      return "Joined & ready";
    case "JOINED_MISSING_WISHLIST":
      return "Joined – missing wishlist";
    case "PENDING":
      return "Pending";
    default:
      return status;
  }
}

function statusClasses(status: string) {
  switch (status) {
    case "JOINED_READY":
      return "bg-green-50 text-green-700 border-green-200";
    case "JOINED_MISSING_WISHLIST":
      return "bg-amber-50 text-amber-800 border-amber-200";
    default:
      return "bg-gray-50 text-gray-700 border-gray-200";
  }
}

export function ParticipantsTable({
  roomId,
  roomName,
  roomStatus,
  inviteUrl,
  blindMode,
  organiserParticipates,
  participants,
  participantsError,
}: {
  roomId: string;
  roomName: string;
  roomStatus: string;
  inviteUrl: string;
  blindMode: boolean;
  organiserParticipates: boolean;
  participants: ParticipantItem[];
  participantsError: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"ALL" | "JOINED_READY" | "JOINED_MISSING_WISHLIST" | "PENDING">("ALL");

  const readyCount = participants.filter((p) => p.onboarding_status === "JOINED_READY").length;
  const missingWishlistCount = participants.filter((p) => p.onboarding_status === "JOINED_MISSING_WISHLIST").length;
  const pendingCount = participants.filter((p) => p.onboarding_status === "PENDING").length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (filter !== "ALL" && p.onboarding_status !== filter) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        (p.department ?? "").toLowerCase().includes(q) ||
        (p.email ?? "").toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
      );
    });
  }, [participants, search, filter]);

  return (
    <section className="mt-6 rounded-2xl border bg-white">
      <div className="border-b px-6 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Participants</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              People invited/imported or registered through the invite link.
            </p>
          </div>
          <div className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{participants.length}</span> total
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={`rounded-full border px-2.5 py-1 font-medium ${filter === "ALL" ? "border-primary bg-primary text-primary-foreground" : "bg-white text-muted-foreground hover:text-foreground"}`}
            >
              All: {participants.length}
            </button>
            <button
              type="button"
              onClick={() => setFilter("JOINED_READY")}
              className={`rounded-full border px-2.5 py-1 font-medium ${filter === "JOINED_READY" ? "border-green-700 bg-green-700 text-white" : "bg-green-50 text-green-700"}`}
            >
              Ready: {readyCount}
            </button>
            <button
              type="button"
              onClick={() => setFilter("JOINED_MISSING_WISHLIST")}
              className={`rounded-full border px-2.5 py-1 font-medium ${filter === "JOINED_MISSING_WISHLIST" ? "border-amber-700 bg-amber-700 text-white" : "bg-amber-50 text-amber-800"}`}
            >
              Missing wishlist: {missingWishlistCount}
            </button>
            <button
              type="button"
              onClick={() => setFilter("PENDING")}
              className={`rounded-full border px-2.5 py-1 font-medium ${filter === "PENDING" ? "border-gray-700 bg-gray-700 text-white" : "bg-gray-50 text-gray-700"}`}
            >
              Pending: {pendingCount}
            </button>
          </div>

          {participants.length > 0 && (
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, dept, phone..."
              aria-label="Search participants"
              className="w-full rounded-md border px-3 py-1.5 text-sm sm:w-56"
            />
          )}
        </div>
      </div>

      {participantsError && (
        <div className="px-6 py-4 text-sm text-red-700">Could not load participants.</div>
      )}

      {!participantsError && participants.length === 0 && (
        <div className="px-6 py-8 text-sm text-muted-foreground">
          No participants yet. Share the invite link to get started.
        </div>
      )}

      {!participantsError && participants.length > 0 && filtered.length === 0 && (
        <div className="px-6 py-8 text-sm text-muted-foreground">
          No participants match your search or status filter.
        </div>
      )}

      {filtered.length > 0 && (
        <div className="overflow-x-auto">
          {roomStatus === "DRAWN" && blindMode && organiserParticipates && (
            <div className="border-b bg-amber-50 px-6 py-3 text-sm text-amber-900">
              This room was drawn in blind mode with a participating organizer. Replacement match links cannot be shown here
              because there is no private participant delivery channel and no automated WhatsApp/email sending.
            </div>
          )}
          <table className="min-w-full text-left text-sm">
            <thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-6 py-3 font-medium">Name</th>
                <th className="px-6 py-3 font-medium">Contact</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Joined</th>
                <th className="px-6 py-3 font-medium">Action / link</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((p) => {
                const hasPhone = Boolean(p.phone && !p.phone.startsWith("pending-email:"));
                return (
                  <tr key={p.id}>
                    <td className="px-6 py-3 align-top">
                      <div className="font-medium text-foreground">{p.full_name}</div>
                      {p.department && <div className="text-xs text-muted-foreground">{p.department}</div>}
                    </td>
                    <td className="px-6 py-3 align-top text-muted-foreground">
                      <div>
                        {!hasPhone ? (
                          <span className="italic text-muted-foreground">No phone (email invite)</span>
                        ) : (
                          p.phone
                        )}
                      </div>
                      {p.email && <div className="text-xs">{p.email}</div>}
                    </td>
                    <td className="px-6 py-3 align-top">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusClasses(p.onboarding_status)}`}>
                        {statusLabel(p.onboarding_status)}
                      </span>
                    </td>
                    <td className="px-6 py-3 align-top text-muted-foreground">{formatDateTime(p.created_at)}</td>
                    <td className="px-6 py-3 align-top">
                      {roomStatus === "DRAWN" ? (
                        blindMode && organiserParticipates ? (
                          <span className="text-xs text-muted-foreground">Unavailable in strict blind mode</span>
                        ) : (
                          <RecoverLinkButton
                            roomId={roomId}
                            roomName={roomName}
                            participantId={p.id}
                            participantName={p.full_name}
                            participantPhone={p.phone}
                          />
                        )
                      ) : p.onboarding_status === "JOINED_READY" ? (
                        <span className="text-xs text-muted-foreground">Ready for draw</span>
                      ) : (
                        <div className="flex flex-wrap items-start gap-2">
                          {blindMode && organiserParticipates ? (
                            <span className="text-xs text-muted-foreground">Unavailable in strict blind mode</span>
                          ) : (
                            <ClaimLinkButton roomId={roomId} participantId={p.id} participantName={p.full_name} />
                          )}
                          {hasPhone && (
                            <a
                              href={buildWhatsAppLink(
                                p.phone,
                                buildReminderMessage({
                                  name: p.full_name,
                                  linkUrl: inviteUrl,
                                  roomName,
                                }),
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                            >
                              Remind on WhatsApp
                            </a>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
