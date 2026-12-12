import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashClaimToken } from "@/lib/tokens/claimToken";
import { ClaimForm } from "./ClaimForm";

interface ClaimPageProps { params: Promise<{ token: string }>; }

export const metadata = { title: "Complete your registration | MistleMatch", robots: { index: false, follow: false } };

export default async function ClaimPage({ params }: ClaimPageProps) {
  const { token } = await params;
  if (!token || token.length < 16) notFound();

  type ClaimRoom = { name: string; group_name: string; slug: string; currency: string; budget: number; exchange_date: string; join_deadline: string; rules: string | null; status: string };
  type ClaimParticipant = { full_name: string | null; email: string | null; department: string | null; phone: string | null; onboarding_status: string; room_id: string };
  let room: ClaimRoom | null = null;
  let participant: ClaimParticipant | null = null;
  let error: string | null = null;

  try {
    const admin = createAdminClient();
    const tokenHash = hashClaimToken(token);
    const { data: tokenRow } = await admin
      .from("participant_claim_tokens")
      .select("participant_id,expires_at,used_at,revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    const t = tokenRow as { participant_id: string; expires_at: string; used_at: string | null; revoked_at: string | null } | null;
    if (!t) error = "This claim link is invalid or was not found.";
    else if (t.revoked_at) error = "This claim link has been revoked. Ask the organizer for a new one.";
    else if (t.used_at) error = "This claim link has already been used.";
    else if (new Date(t.expires_at).getTime() <= Date.now()) error = "This claim link has expired. Ask the organizer for a new one.";
    else {
      const { data: p } = await admin.from("participants").select("full_name,email,department,phone,onboarding_status,room_id").eq("id", t.participant_id).maybeSingle();
      const pr = p as ClaimParticipant | null;
      if (!pr || pr.onboarding_status === "JOINED_READY") error = "This registration has already been completed.";
      else {
        const { data: r } = await admin.from("rooms").select("name,group_name,slug,currency,budget,exchange_date,join_deadline,rules,status").eq("id", pr.room_id).maybeSingle();
        room = r as ClaimRoom | null;
        participant = pr;
      }
    }
  } catch {
    error = "We couldn't load this claim link right now. Please try again.";
  }

  if (error || !room || !participant) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10">
        <p className="text-sm font-medium text-primary">MistleMatch</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Claim link unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error ?? "This claim link is invalid."}</p>
      </main>
    );
  }

  const isOpen = room.status === "OPEN" && room.join_deadline >= new Date().toISOString().slice(0, 10);
  const phonePrefill = typeof participant.phone === "string" && !participant.phone.startsWith("pending-email:") ? participant.phone : "";

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <p className="text-sm font-medium text-primary">MistleMatch</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Complete your registration</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your organizer added you to this exchange. Confirm your details and add your wishlist to complete your spot.
      </p>
      <div className="mt-4 rounded-md border bg-amber-50 px-3 py-2 text-sm text-amber-900">
        This private link is just for you. Don&apos;t share it.
      </div>
      <ClaimForm
        token={token}
        prefill={{ full_name: participant.full_name ?? "", email: participant.email ?? "", department: participant.department ?? "", phone: phonePrefill }}
        room={{ name: room.name, group_name: room.group_name, slug: room.slug, currency: room.currency, budget: Number(room.budget), exchange_date: room.exchange_date, join_deadline: room.join_deadline, rules: room.rules, isOpen }}
      />
    </main>
  );
}
