import { NewRoomForm } from "./NewRoomForm";

export default function NewRoomPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">New room</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Create a gift exchange</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Set up your event details. You can invite participants after saving.
      </p>
      <NewRoomForm />
    </main>
  );
}
