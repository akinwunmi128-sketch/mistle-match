import Link from "next/link";

export default function AuthCodeErrorPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Sign-in could not be completed</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The Google sign-in attempt could not be completed. It may have been cancelled, expired, or the callback URL is not configured.
          Please try again.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
