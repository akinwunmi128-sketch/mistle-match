"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";
  const errorParam = searchParams.get("error");

  const [error, setError] = useState<string | null>(errorParam);
  const [loading, setLoading] = useState(false);

  const supabase = useMemo(() => {
    try {
      return createClient();
    } catch {
      return null;
    }
  }, []);

  const redirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`
      : undefined;

  async function signInWithGoogle() {
    if (!supabase) {
      setError("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
      return;
    }
    setLoading(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (err) {
      setError(err.message);
      setLoading(false);
    }
    // On success, browser redirects to Google/Supabase callback flow.
  }

  return (
    <main className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-emerald-100/80 via-amber-50/40 to-transparent" />
      <Link href="/" className="mb-6 inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground">
        <span aria-hidden="true">←</span> Back to home
      </Link>

      <div className="rounded-3xl border bg-white/90 p-6 shadow-lg shadow-emerald-900/5 backdrop-blur sm:p-7">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Secure organiser sign-in
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Welcome back</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Sign in with Google to create and manage your gift exchange.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}

        <div className="mt-6 space-y-4">
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted disabled:opacity-60"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
              <path fill="#4285F4" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3-4.5 3-7.5Z"/>
              <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.4-2.6c-.9.6-2.1 1-3.2 1-2.5 0-4.6-1.7-5.4-4H3.1v2.7C4.8 19.8 8.1 22 12 22Z"/>
              <path fill="#FBBC05" d="M6.6 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.3H3.1A9.9 9.9 0 0 0 2 12c0 1.6.4 3.2 1.1 4.7L6.6 14Z"/>
              <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.8 4.2 3.1 7.3L6.6 10c.8-2.3 2.9-4 5.4-4Z"/>
            </svg>
            {loading ? "Redirecting to Google..." : "Continue with Google"}
          </button>

          <p className="text-xs leading-5 text-muted-foreground">
            You’ll be redirected to Google, then brought back here to continue.
          </p>
        </div>

        <p className="mt-5 text-xs leading-5 text-muted-foreground">
          By signing in, you agree to use MistleMatch for legitimate gift-exchange coordination.
        </p>
      </div>
    </main>
  );
}
