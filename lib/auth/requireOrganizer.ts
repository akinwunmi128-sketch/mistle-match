import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type OrganizerUser = {
  id: string;
  email: string | null;
};

/**
 * Returns the authenticated organizer or redirects to /login.
 * Use in server components and server actions.
 */
export async function requireOrganizer(): Promise<OrganizerUser> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return { id: user.id, email: user.email ?? null };
}

/**
 * Returns the authenticated organizer or null. Use in API routes where you want a 401 JSON response.
 */
export async function getOrganizer(): Promise<OrganizerUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;
  return { id: user.id, email: user.email ?? null };
}

export async function ensureProfile(user: OrganizerUser, fullName?: string | null) {
  const supabase = await createClient();
  const fallbackName = user.email?.split("@")[0] ?? "Organizer";
  const { error } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      email: user.email,
      full_name: fullName ?? fallbackName,
    },
    { onConflict: "id", ignoreDuplicates: false },
  );

  if (error) {
    // Non-fatal: profile may already exist or RLS may block if misconfigured.
    console.error("ensureProfile failed", { message: error.message, code: error.code });
  }
}
