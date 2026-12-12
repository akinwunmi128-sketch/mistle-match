"use client";

import { useMemo, useState } from "react";

type RoomInfo = { name: string; group_name: string; slug: string; currency: string; budget: number; exchange_date: string; join_deadline: string; rules: string | null; isOpen: boolean; };
type Prefill = { full_name: string; email: string; department: string; phone: string; };
type WishlistItem = { item_name: string; item_url: string; store_hint: string; estimated_price: string; };
type FormState = { full_name: string; phone: string; email: string; department: string; shirt_size: string; shoe_size: string; favourite_colours: string; favourite_scents: string; restrictions: string; wishlist: WishlistItem[]; };

const emptyWishlistItem = (): WishlistItem => ({ item_name: "", item_url: "", store_hint: "", estimated_price: "" });

function formatDate(value: string) { try { return new Date(value + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }); } catch { return value; } }
function formatBudget(amount: number, currency: string) { try { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount); } catch { return `${currency} ${Number(amount).toLocaleString()}`; } }
function splitTags(value: string): string[] { return value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 10); }

export function ClaimForm({ token, room, prefill }: { token: string; room: RoomInfo; prefill: Prefill }) {
  const [form, setForm] = useState<FormState>({ full_name: prefill.full_name, phone: prefill.phone, email: prefill.email, department: prefill.department, shirt_size: "", shoe_size: "", favourite_colours: "", favourite_scents: "", restrictions: "", wishlist: [emptyWishlistItem(), emptyWishlistItem(), emptyWishlistItem()] });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [success, setSuccess] = useState<{ roomName: string } | null>(null);
  const deadlinePassed = useMemo(() => room.join_deadline < new Date().toISOString().slice(0, 10), [room.join_deadline]);
  const closed = !room.isOpen || deadlinePassed;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) { setForm((prev) => ({ ...prev, [key]: value })); }
  function updateWishlist(index: number, key: keyof WishlistItem, value: string) {
    setForm((prev) => ({ ...prev, wishlist: prev.wishlist.map((item, i) => (i === index ? { ...item, [key]: value } : item)) }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setFieldErrors({});
    if (!form.full_name.trim()) { setError("Please enter your full name."); return; }
    if (!form.phone.trim()) { setError("Please enter your WhatsApp number."); return; }
    const wishlist = form.wishlist.map((item) => ({ item_name: item.item_name.trim(), item_url: item.item_url.trim(), store_hint: item.store_hint.trim(), estimated_price: item.estimated_price.trim() ? Number(item.estimated_price) : undefined })).filter((item) => item.item_name || item.item_url || item.store_hint || item.estimated_price !== undefined);
    if (wishlist.length === 0 || !wishlist.some((i) => i.item_name)) { setError("Please add at least one wishlist item (item name is required)."); return; }
    for (const item of wishlist) { if (item.item_url && !/^https?:\/\/.+/i.test(item.item_url)) { setError("Wishlist links must start with http:// or https://"); return; } }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/claim/${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ full_name: form.full_name, phone: form.phone, email: form.email || undefined, department: form.department || undefined, shirt_size: form.shirt_size || undefined, shoe_size: form.shoe_size || undefined, favourite_colours: splitTags(form.favourite_colours), favourite_scents: splitTags(form.favourite_scents), restrictions: form.restrictions || undefined, wishlist }) });
      const json = (await res.json().catch(() => null)) as { data?: { roomName?: string }; error?: { message?: string; details?: { fieldErrors?: Record<string, string[]> } } } | null;
      if (!res.ok) { setError(json?.error?.message || "Could not complete your registration. Please try again."); setFieldErrors(json?.error?.details?.fieldErrors ?? {}); return; }
      setSuccess({ roomName: json?.data?.roomName ?? room.name });
    } catch { setError("Network error. Please check your connection and try again."); } finally { setSubmitting(false); }
  }

  if (success) {
    return (
      <div className="mt-6 rounded-2xl border bg-white p-6">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-700"><svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.42 0l-3-3a1 1 0 111.42-1.42l2.29 2.29 6.79-6.79a1 1 0 011.42 0z" clipRule="evenodd" /></svg></div>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">You&apos;re in!</h2>
        <p className="mt-2 text-sm text-muted-foreground">Your registration for <span className="font-medium text-foreground">{success.roomName}</span> is complete and your wishlist has been saved.</p>
        <p className="mt-4 text-sm text-muted-foreground">Keep this device handy; after the draw you&apos;ll need your private match link from the organizer.</p>
      </div>
    );
  }

  return (
    <>
      <div className="mt-6 rounded-xl border bg-white p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Exchange details</p>
        <h2 className="mt-2 text-lg font-semibold">{room.name}</h2>
        <p className="text-sm text-muted-foreground">{room.group_name}</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Budget</dt><dd className="font-medium">{formatBudget(room.budget, room.currency)}</dd></div>
          <div><dt className="text-muted-foreground">Exchange date</dt><dd className="font-medium">{formatDate(room.exchange_date)}</dd></div>
          <div><dt className="text-muted-foreground">Join by</dt><dd className="font-medium">{formatDate(room.join_deadline)}</dd></div>
        </dl>
        {room.rules?.trim() && <div className="mt-4 border-t pt-4"><p className="text-sm font-medium">Group rules</p><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{room.rules}</p></div>}
      </div>

      {closed && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">{deadlinePassed ? "The joining deadline for this exchange has passed. New registrations are closed." : "This exchange is not currently accepting new participants."}</div>}

      <form onSubmit={onSubmit} className="mt-6 space-y-5 rounded-2xl border bg-white p-6">
        <h2 className="font-semibold">Your details</h2>
        {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</div>}
        <div>
          <label className="block text-sm font-medium" htmlFor="full_name">Full name *</label>
          <input id="full_name" name="full_name" required value={form.full_name} onChange={(e) => update("full_name", e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" autoComplete="name" disabled={closed || submitting} maxLength={120} />
          <FieldError errors={fieldErrors.full_name} />
        </div>
        <div>
          <label className="block text-sm font-medium" htmlFor="phone">WhatsApp number *</label>
          <input id="phone" name="phone" required value={form.phone} onChange={(e) => update("phone", e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" placeholder="+2348012345678" inputMode="tel" autoComplete="tel" disabled={closed || submitting} />
          <p className="mt-1 text-xs text-muted-foreground">Use an international format if possible. Nigerian numbers like 080... are also accepted.</p>
          <FieldError errors={fieldErrors.phone} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium" htmlFor="email">Email (optional)</label>
            <input id="email" name="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" autoComplete="email" disabled={closed || submitting} />
            <FieldError errors={fieldErrors.email} />
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="department">Department / group (optional)</label>
            <input id="department" name="department" value={form.department} onChange={(e) => update("department", e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} maxLength={120} />
          </div>
        </div>

        <div className="border-t pt-5">
          <h2 className="font-semibold">Wishlist</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add at least one item. Links and store hints are optional.</p>
          <div className="mt-3 space-y-3">
            {form.wishlist.map((item, index) => (
              <div key={index} className="rounded-lg border p-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">Item {index + 1}{index === 0 ? " *" : " (optional)"}</p>
                <input aria-label={`Item ${index + 1} name`} placeholder="Item name" value={item.item_name} onChange={(e) => updateWishlist(index, "item_name", e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} maxLength={200} required={index === 0} />
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <input aria-label={`Item ${index + 1} link`} placeholder="Link (optional, https://...)" value={item.item_url} onChange={(e) => updateWishlist(index, "item_url", e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} inputMode="url" />
                  <input aria-label={`Item ${index + 1} store`} placeholder="Store hint (optional)" value={item.store_hint} onChange={(e) => updateWishlist(index, "store_hint", e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} maxLength={200} />
                  <input aria-label={`Item ${index + 1} estimated price`} type="number" min="0" step="0.01" placeholder={`Est. price (${room.currency})`} value={item.estimated_price} onChange={(e) => updateWishlist(index, "estimated_price", e.target.value)} className="w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} />
                </div>
              </div>
            ))}
          </div>
          <FieldError errors={fieldErrors.wishlist} />
        </div>

        <div className="border-t pt-5">
          <h2 className="font-semibold">Preferences (optional)</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label className="block text-sm font-medium" htmlFor="shirt_size">Shirt size</label><input id="shirt_size" value={form.shirt_size} onChange={(e) => update("shirt_size", e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} maxLength={40} /></div>
            <div><label className="block text-sm font-medium" htmlFor="shoe_size">Shoe size</label><input id="shoe_size" value={form.shoe_size} onChange={(e) => update("shoe_size", e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} maxLength={40} /></div>
            <div><label className="block text-sm font-medium" htmlFor="favourite_colours">Favourite colours</label><input id="favourite_colours" value={form.favourite_colours} onChange={(e) => update("favourite_colours", e.target.value)} placeholder="e.g. blue, green" className="mt-1 w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} /><p className="mt-1 text-xs text-muted-foreground">Separate with commas.</p></div>
            <div><label className="block text-sm font-medium" htmlFor="favourite_scents">Favourite scents</label><input id="favourite_scents" value={form.favourite_scents} onChange={(e) => update("favourite_scents", e.target.value)} placeholder="e.g. vanilla, citrus" className="mt-1 w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} /><p className="mt-1 text-xs text-muted-foreground">Separate with commas.</p></div>
          </div>
          <div className="mt-3"><label className="block text-sm font-medium" htmlFor="restrictions">Allergies or things to avoid</label><textarea id="restrictions" rows={3} value={form.restrictions} onChange={(e) => update("restrictions", e.target.value)} className="mt-1 w-full rounded-md border px-3 py-2 text-sm" disabled={closed || submitting} maxLength={1000} placeholder="Allergies, dislikes, or anything your Santa should know" /></div>
        </div>

        <button type="submit" disabled={closed || submitting} className="w-full rounded-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-60">{submitting ? "Saving your registration..." : "Complete registration"}</button>
        <p className="text-xs text-muted-foreground">No account needed. Your details are only used for this exchange.</p>
      </form>
    </>
  );
}

function FieldError({ errors }: { errors?: string[] }) { if (!errors || errors.length === 0) return null; return <p className="mt-1 text-xs text-red-700">{errors[0]}</p>; }
