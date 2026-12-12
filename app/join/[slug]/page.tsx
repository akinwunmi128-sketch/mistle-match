import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { JoinForm } from "./JoinForm";

interface JoinPageProps {
  params: Promise<{ slug: string }>;
}

type PublicRoomRow = {
  name: string;
  group_name: string;
  slug: string;
  currency: string;
  budget: number;
  exchange_date: string;
  join_deadline: string;
  rules: string | null;
  status: string;
};

export const metadata = {
  title: "Join Secret Santa | MistleMatch",
  robots: { index: false, follow: false },
};

function isMissingRpc(error: { message?: string; code?: string }) {
  const msg = (error.message || "").toLowerCase();
  return error.code === "PGRST202" || (msg.includes("function") && msg.includes("does not exist"));
}

export default async function JoinPage({ params }: JoinPageProps) {
  const { slug } = await params;

  let room: PublicRoomRow | null = null;
  let loadError: { kind: "not_found" | "lookup_failed" | "config"; detail?: string } | null = null;

  try {
    const admin = createAdminClient();

    // Preferred path: SECURITY DEFINER RPC that returns only safe public room fields.
    const rpc = await admin.rpc("get_public_room_by_slug", { p_slug: slug });
    if (!rpc.error) {
      const row = Array.isArray(rpc.data) ? rpc.data[0] : rpc.data;
      room = (row as PublicRoomRow | null) ?? null;
    } else if (isMissingRpc(rpc.error)) {
      // Fallback for environments where 0010 hasn't been applied yet.
      const { data, error } = await admin
        .from("rooms")
        .select("name,group_name,slug,currency,budget,exchange_date,join_deadline,rules,status")
        .eq("slug", slug)
        .maybeSingle();
      if (error) {
        console.error("Join page room lookup failed (table fallback)", { slug, message: error.message, code: error.code, details: error.details, hint: error.hint });
        loadError = { kind: "lookup_failed", detail: error.message };
      } else {
        room = (data as PublicRoomRow | null) ?? null;
      }
    } else {
      console.error("Join page room lookup failed (rpc)", { slug, message: rpc.error.message, code: rpc.error.code, details: rpc.error.details, hint: rpc.error.hint });
      loadError = { kind: "lookup_failed", detail: rpc.error.message };
    }
  } catch (err) {
    console.error("Join page config/admin-client error", { slug, error: err instanceof Error ? err.message : String(err) });
    loadError = { kind: "config", detail: "Server configuration error" };
  }

  if (!room && !loadError) {
    notFound();
  }

  if (loadError || !room) {
    const title = loadError?.kind === "config" ? "Invitation temporarily unavailable" : "Unable to load invitation";
    const body =
      loadError?.kind === "config"
        ? "This invite link is valid, but the server is missing configuration needed to load it. Please try again shortly."
        : "We couldn't load this exchange right now. Please check the link and try again.";
    return (
      <main className="mx-auto max-w-2xl px-4 py-8 sm:py-10">
        <p className="text-sm font-medium text-primary">MistleMatch</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{body}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          If this keeps happening, the organizer can confirm the invite link and that Supabase migration <code>0010_public_join_access.sql</code> has been applied.
        </p>
        <Link href="/" className="mt-6 inline-flex min-h-[44px] items-center rounded-xl border bg-white px-4 py-2 text-sm font-medium hover:bg-muted">
          ← Back to home
        </Link>
      </main>
    );
  }

  const isOpen = room.status === "OPEN" && room.join_deadline >= new Date().toISOString().slice(0, 10);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <p className="text-sm font-medium text-primary">MistleMatch</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Fill in your details and wishlist so your Secret Santa knows what to get you.
      </p>
      <div className="mt-4">
        <JoinForm
          slug={slug}
          room={{
            name: room.name,
            group_name: room.group_name,
            slug: room.slug,
            currency: room.currency,
            budget: Number(room.budget),
            exchange_date: room.exchange_date,
            join_deadline: room.join_deadline,
            rules: room.rules,
            isOpen,
          }}
        />
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        If your organizer already added your name, use the private claim link they sent you instead of registering again.
      </p>
    </main>
  );
}
