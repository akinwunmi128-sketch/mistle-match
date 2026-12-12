import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-12">
      <Link href="/" className="mb-8 inline-flex w-fit text-sm text-muted-foreground hover:text-foreground">
        ← Back to home
      </Link>
      <div className="rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Privacy</h1>
        <div className="mt-4 space-y-3 text-sm text-muted-foreground">
          <p>
            MistleMatch collects only the information needed to run a Secret Santa exchange:
            organiser sign-in details, room settings, and participant names, contact details,
            wishlists, and exclusion rules.
          </p>
          <p>
            Invite and match links use private tokens and should only be shared with the intended
            participants. Match assignments are kept private to each participant (and visible to
            the organiser only when blind mode is disabled).
          </p>
          <p>
            Data is stored solely to operate your active gift exchanges and is not sold or shared
            with third parties for advertising.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-4 border-t pt-4 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
          <Link href="/login" className="hover:text-foreground">
            Organiser login
          </Link>
        </div>
      </div>
    </main>
  );
}
