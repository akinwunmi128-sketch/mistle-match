"use client";

import { useMemo, useState } from "react";

type RoomInfo = {
  name: string;
  group_name: string;
  slug: string;
  currency: string;
  budget: number;
  exchange_date: string;
  join_deadline: string;
  rules: string | null;
  isOpen: boolean;
};

type WishlistItem = {
  item_name: string;
  item_url: string;
  store_hint: string;
  estimated_price: string;
};

type FormState = {
  full_name: string;
  phone: string;
  email: string;
  department: string;
  shirt_size: string;
  shoe_size: string;
  favourite_colours: string;
  favourite_scents: string;
  restrictions: string;
  website_hp: string;
  wishlist: WishlistItem[];
};

const emptyWishlistItem = (): WishlistItem => ({ item_name: "", item_url: "", store_hint: "", estimated_price: "" });

const initial = (): FormState => ({
  full_name: "",
  phone: "",
  email: "",
  department: "",
  shirt_size: "",
  shoe_size: "",
  favourite_colours: "",
  favourite_scents: "",
  restrictions: "",
  website_hp: "",
  wishlist: [emptyWishlistItem(), emptyWishlistItem(), emptyWishlistItem()],
});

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

function formatBudget(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${Number(amount).toLocaleString()}`;
  }
}

export function JoinForm({ slug, room }: { slug: string; room: RoomInfo }) {
  const [form, setForm] = useState<FormState>(initial);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const budgetLabel = useMemo(() => formatBudget(room.budget, room.currency), [room.budget, room.currency]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateWishlist(index: number, key: keyof WishlistItem, value: string) {
    setForm((prev) => {
      const next = [...prev.wishlist];
      next[index] = { ...next[index], [key]: value };
      return { ...prev, wishlist: next };
    });
  }

  function addWishlistRow() {
    setForm((prev) => ({ ...prev, wishlist: [...prev.wishlist, emptyWishlistItem()].slice(0, 10) }));
  }

  function removeWishlistRow(index: number) {
    setForm((prev) => {
      const next = prev.wishlist.filter((_, i) => i !== index);
      return { ...prev, wishlist: next.length > 0 ? next : [emptyWishlistItem()] };
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!room.isOpen) {
      setError("This room is not accepting new participants right now.");
      return;
    }
    if (!form.full_name.trim() || !form.phone.trim()) {
      setError("Please enter your full name and WhatsApp number.");
      return;
    }

    const wishlist = form.wishlist
      .map((item) => ({
        item_name: item.item_name.trim(),
        item_url: item.item_url.trim() || undefined,
        store_hint: item.store_hint.trim() || undefined,
        estimated_price: item.estimated_price.trim() === "" ? undefined : Number(item.estimated_price),
      }))
      .filter((item) => item.item_name.length > 0);

    if (wishlist.length < 1) {
      setError("Please add at least one wishlist item so your Santa has a clue.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: form.full_name,
          phone: form.phone,
          email: form.email || undefined,
          department: form.department || undefined,
          shirt_size: form.shirt_size || undefined,
          shoe_size: form.shoe_size || undefined,
          favourite_colours: form.favourite_colours,
          favourite_scents: form.favourite_scents,
          restrictions: form.restrictions || undefined,
          website_hp: form.website_hp,
          wishlist,
        }),
      });

      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setError(json?.error?.message || "Could not submit your details. Please try again.");
        return;
      }

      setSuccess("You’re in! Your wishlist has been saved. The organizer will share your private match link after the draw.");
      setForm(initial());
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border bg-gradient-to-br from-white via-emerald-50/40 to-amber-50/40 p-5 shadow-sm sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">You&apos;re invited</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{room.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{room.group_name}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs sm:text-sm">
          <span className="rounded-full border bg-white px-3 py-1.5 font-medium">Budget: {budgetLabel}</span>
          <span className="rounded-full border bg-white px-3 py-1.5">Exchange: {formatDate(room.exchange_date)}</span>
          <span className="rounded-full border bg-white px-3 py-1.5">Join by: {formatDate(room.join_deadline)}</span>
          <span className={`rounded-full border px-3 py-1.5 font-medium ${room.isOpen ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-amber-50 text-amber-900 border-amber-200"}`}>
            {room.isOpen ? "Open for sign-ups" : "Sign-ups closed"}
          </span>
        </div>
        {room.rules?.trim() && (
          <div className="mt-4 rounded-2xl border bg-white/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Group rules</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{room.rules}</p>
          </div>
        )}
      </section>

      <form onSubmit={onSubmit} className="space-y-5 rounded-3xl border bg-white/95 p-5 shadow-sm sm:p-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700" role="alert">{error}</div>}
        {success && <div className="rounded-xl border border-green-200 bg-green-50 px-3 py-3 text-sm text-green-800" role="status">{success}</div>}

        {!room.isOpen && !success && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900" role="note">
            This room is not open for new sign-ups. If you think this is a mistake, contact the organizer.
          </div>
        )}

        <div className="space-y-1">
          <h2 className="text-base font-semibold">Your details</h2>
          <p className="text-sm text-muted-foreground">Just enough info so your Santa can get it right.</p>
        </div>

        <div className="absolute -left-[9999px] top-auto h-0 w-0 overflow-hidden" aria-hidden="true">
          <label htmlFor="website_hp">Website</label>
          <input id="website_hp" name="website_hp" tabIndex={-1} autoComplete="off" value={form.website_hp} onChange={(e) => update("website_hp", e.target.value)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium" htmlFor="full_name">Full name *</label>
            <input id="full_name" required value={form.full_name} onChange={(e) => update("full_name", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., Adaeze Okafor" maxLength={120} />
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="phone">WhatsApp number *</label>
            <input id="phone" required value={form.phone} onChange={(e) => update("phone", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., +234 801 234 5678" maxLength={40} />
            <p className="mt-1 text-xs text-muted-foreground">Used by the organizer to share your private match link.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium" htmlFor="email">Email (optional)</label>
            <input id="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., you@example.com" />
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="department">Team / Department (optional)</label>
            <input id="department" value={form.department} onChange={(e) => update("department", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., Marketing, Choir, Finance" maxLength={120} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium" htmlFor="shirt_size">Shirt size (optional)</label>
            <input id="shirt_size" value={form.shirt_size} onChange={(e) => update("shirt_size", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., M, L, XL" maxLength={30} />
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="shoe_size">Shoe size (optional)</label>
            <input id="shoe_size" value={form.shoe_size} onChange={(e) => update("shoe_size", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., 42, UK 8" maxLength={30} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium" htmlFor="favourite_colours">Favourite colours (optional)</label>
            <input id="favourite_colours" value={form.favourite_colours} onChange={(e) => update("favourite_colours", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., Emerald green, cream, navy" maxLength={500} />
            <p className="mt-1 text-xs text-muted-foreground">Separate with commas.</p>
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="favourite_scents">Favourite scents (optional)</label>
            <input id="favourite_scents" value={form.favourite_scents} onChange={(e) => update("favourite_scents", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., Vanilla, citrus, oud" maxLength={500} />
            <p className="mt-1 text-xs text-muted-foreground">Separate with commas.</p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium" htmlFor="restrictions">Allergies / things to avoid (optional)</label>
          <textarea id="restrictions" rows={3} value={form.restrictions} onChange={(e) => update("restrictions", e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 text-sm" placeholder="e.g., No perfumes, allergic to nuts, avoid mugs" maxLength={2000} />
        </div>

        <div className="border-t pt-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-base font-semibold">Wishlist</h2>
              <p className="mt-1 text-sm text-muted-foreground">Add at least one item. A link or store hint makes gifting much easier.</p>
            </div>
            <button type="button" onClick={addWishlistRow} disabled={form.wishlist.length >= 10} className="inline-flex min-h-[44px] items-center justify-center rounded-xl border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60">
              Add item
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {form.wishlist.map((item, index) => (
              <div key={index} className="rounded-2xl border bg-muted/10 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium">Item {index + 1}{index === 0 ? " *" : ""}</p>
                  {form.wishlist.length > 1 && (
                    <button type="button" onClick={() => removeWishlistRow(index)} className="min-h-[40px] rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                      Remove
                    </button>
                  )}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-muted-foreground" htmlFor={`item_name_${index}`}>Item name</label>
                    <input id={`item_name_${index}`} value={item.item_name} onChange={(e) => updateWishlist(index, "item_name", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-2.5 text-sm" placeholder={index === 0 ? "e.g., Stainless steel water bottle" : "e.g., Scented candle (vanilla)"} maxLength={200} required={index === 0} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground" htmlFor={`item_url_${index}`}>Link (optional)</label>
                    <input id={`item_url_${index}`} value={item.item_url} onChange={(e) => updateWishlist(index, "item_url", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-2.5 text-sm" placeholder="https://..." maxLength={1000} inputMode="url" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground" htmlFor={`store_hint_${index}`}>Store / where to find it (optional)</label>
                    <input id={`store_hint_${index}`} value={item.store_hint} onChange={(e) => updateWishlist(index, "store_hint", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-2.5 text-sm" placeholder="e.g., Jumia, Miniso, local supermarket" maxLength={200} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground" htmlFor={`estimated_price_${index}`}>Estimated price (optional)</label>
                    <input id={`estimated_price_${index}`} value={item.estimated_price} onChange={(e) => updateWishlist(index, "estimated_price", e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border px-3 py-2.5 text-sm" placeholder="e.g., 15000" inputMode="decimal" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="sticky bottom-3 z-10 -mx-1 rounded-2xl border bg-white/95 p-2 shadow-lg backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
          <button type="submit" disabled={submitting || !room.isOpen} className="inline-flex min-h-[52px] w-full items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-95 disabled:opacity-60 sm:w-auto sm:min-w-[220px]">
            {submitting ? "Submitting..." : "Join gift exchange"}
          </button>
          <p className="mt-2 px-1 text-xs text-muted-foreground">By submitting, you agree your details are shared with the organizer and your assigned Santa for this exchange.</p>
        </div>
      </form>
    </div>
  );
}
