"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Sponsor — public plans, application form with manual payment TrxID
 * submission, and my-application status tracking (reference flow:
 * submitted → payment verification → admin review → live).
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSponsorPlans, useSponsorApplications, usePaymentSettings, useStoreSettings, formatMoney, dbSet, dbPush, dbUpdate, genId } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

export default function SponsorPage() {
  const plans = useSponsorPlans();
  const pay = usePaymentSettings();
  const store = useStoreSettings();
  const auth = useAuth();
  const apps = useSponsorApplications();

  const [form, setForm] = useState({ brand: "", name: "", email: "", website: "", message: "", logoUrl: "" });
  const [planId, setPlanId] = useState("");
  const [months, setMonths] = useState(1);
  const [method, setMethod] = useState<"manual" | "online">("manual");
  const [channel, setChannel] = useState("");
  const [trx, setTrx] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");

  const channels = (pay.manual.channels || []).filter((c) => c.enabled !== false);
  const selectedPlan = plans.find((p) => p.id === planId);
  const total = useMemo(
    () => (selectedPlan ? Math.round(selectedPlan.price * Math.max(1, months) * 0.9 * 100) / 100 : 0),
    [selectedPlan, months]
  );

  const myApps = useMemo(
    () => Object.values(apps).filter((a) => a.email === auth.user?.email).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    [apps, auth.user]
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!auth.user) {
      playSfx("error");
      setError("Sign in with your account first so we can attach the application to you.");
      return;
    }
    if (!selectedPlan) {
      setError("Choose a sponsorship plan.");
      return;
    }
    if (method === "manual" && (!channel || trx.trim().length < 4)) {
      setError("Pay via a channel below and submit the transaction ID.");
      return;
    }
    setBusy(true);
    try {
      const id = genId("sp-");
      const ch = channels.find((c) => c.id === channel);
      await dbSet(`sponsor-applications/${id}`, {
        id,
        userId: auth.user.uid,
        brand: form.brand,
        name: form.name || auth.profile?.name || "",
        email: form.email || auth.user.email || "",
        website: form.website,
        logo: form.logoUrl,
        message: form.message,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        months,
        amount: total,
        status: method === "online" ? "pending" : "paid",
        paymentStatus: method === "online" ? "unpaid" : "verifying",
        paymentMethod: method === "manual" ? ch?.name || "manual" : "online-payment",
        transactionId: method === "manual" ? trx.trim() : "",
        createdAt: Date.now(),
      });
      setDone(id);
      playSfx("success");
    } catch (err) {
      setError((err as Error).message);
      playSfx("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-8">
      <p className="eyebrow mb-2">Partnerships</p>
      <h1 className="page-title">
        Sponsor the <span className="title-accent">studio.</span>
      </h1>
      <p className="mt-3 max-w-xl text-[14.5px] text-muted-foreground">
        Put your brand in front of developers and founders. Applications are reviewed manually —
        approved sponsors appear live on the home strip and footer.
      </p>
      <hr className="hairline my-8" />

      {/* my applications */}
      {auth.user && myApps.length > 0 ? (
        <section className="mb-10">
          <h2 className="font-display mb-3 text-[17px] font-bold">Your applications</h2>
          <div className="space-y-2.5">
            {myApps.map((a) => (
              <div key={a.id} className="frame-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-[14px] font-bold">{a.brand}</p>
                  <p className="text-[12px] text-muted-foreground">{a.planName} · {a.months} mo · {formatMoney(a.amount, store.currencySymbol)} · {formatDate(a.createdAt)}</p>
                  {a.reviewNote ? <p className="mt-1 text-[12px] text-[var(--gold)]">Review note: {a.reviewNote}</p> : null}
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className="status-pill" data-tone={a.status === "approved" ? "green" : a.status === "rejected" ? "red" : "amber"}>
                    {a.status === "approved" ? "Approved — live" : a.status === "rejected" ? "Rejected" : a.status === "paid" ? "In review" : "Awaiting payment"}
                  </span>
                  <span className="status-pill" data-tone={a.paymentStatus === "paid" ? "green" : "amber"}>payment: {a.paymentStatus || "unpaid"}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* plans */}
      <section>
        <h2 className="font-display mb-4 text-[17px] font-bold">Plans</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => { playSfx("swipe"); setPlanId(p.id); setMonths(p.months || 1); }}
              className={cn(
                "frame-card relative p-5 text-left transition-transform hover:-translate-y-0.5",
                planId === p.id && "border-[color-mix(in_srgb,var(--signal)_55%,transparent)] bg-[color-mix(in_srgb,var(--signal)_6%,transparent)]"
              )}
            >
              {i === 0 ? <span className="badge-red absolute -top-3 left-5">Popular</span> : null}
              <h3 className="font-display text-[16px] font-bold">{p.name}</h3>
              <p className="mt-1 text-[12.5px] text-muted-foreground">{p.note}</p>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="price-big !text-[1.7rem]">{formatMoney(p.price, "৳")}</span>
                <span className="text-[12px] text-muted-foreground">/ {p.months} month{p.months > 1 ? "s" : ""}</span>
              </p>
              {planId === p.id ? (
                <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-[var(--signal)]">
                  <i className="bi-check2-circle" aria-hidden /> Selected
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </section>

      {/* application form */}
      <form onSubmit={submit} className="frame-card mt-8 space-y-4 p-5 sm:p-6">
        <h2 className="font-display text-[17px] font-bold">Apply</h2>

        {!auth.user ? (
          <p className="rounded-xl border border-[color-mix(in_srgb,var(--gold)_40%,transparent)] bg-[color-mix(in_srgb,var(--gold)_8%,transparent)] p-3 text-[13px] text-[var(--gold)]">
            <Link href="/login?next=/sponsor" className="font-bold underline underline-offset-2">Sign in</Link> to apply — your application is tracked in your account.
          </p>
        ) : null}

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Brand name *</label>
            <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} required className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none" />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Contact name *</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none" />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Email *</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none" />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Website</label>
            <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Logo URL (optional)</label>
            <input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://.../logo.png" className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Placement duration</label>
            <div className="flex gap-2">
              {[1, 3, 6].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={cn("pill-tab", months === m && "[&[data-active]]:border-[color-mix(in_srgb,var(--signal)_55%,transparent)]")}
                  data-active={months === m}
                  onClick={() => { playSfx("swipe"); setMonths(m); }}
                >
                  {m} month{m > 1 ? "s" : ""} {selectedPlan ? `· ${formatMoney(Math.round(selectedPlan.price * m * 0.9), "৳")}` : ""}
                </button>
              ))}
            </div>
            {months > 1 ? <p className="text-[11px] text-muted-foreground">Multi-month placements get 10% off automatically.</p> : null}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Message</label>
            <textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Tell us about your brand and audience…" className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none" />
          </div>
        </div>

        {/* payment */}
        <div className="rounded-2xl border border-[var(--frame-outline)] p-4">
          <p className="mb-2 flex items-center justify-between text-[13.5px]">
            <span className="font-bold">Sponsorship total</span>
            <strong className="price-big !text-xl">{formatMoney(total, store.currencySymbol)}</strong>
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={cn("pill-tab")} data-active={method === "manual"} onClick={() => { playSfx("swipe"); setMethod("manual"); }}>
              Pay via manual transfer
            </button>
            <button type="button" className="pill-tab" data-active={method === "online"} onClick={() => { playSfx("swipe"); setMethod("online"); }}>
              Online Payment
            </button>
          </div>

          {method === "manual" ? (
            <div className="mt-4 space-y-3">
              <p className="text-[12.5px] text-muted-foreground">{pay.manual.instructions}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {channels.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => { playSfx("swipe"); setChannel(c.id); }}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all",
                      channel === c.id ? "border-[color-mix(in_srgb,var(--signal)_55%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)]" : "border-[var(--frame-outline)]"
                    )}
                  >
                    <p className="text-[13px] font-bold">{c.name}</p>
                    <p className="font-mono text-[11.5px] text-muted-foreground">{c.number}</p>
                  </button>
                ))}
              </div>
              <div className="field-icon">
                <span className="fi-glyph"><i className="bi-receipt" aria-hidden /></span>
                <input value={trx} onChange={(e) => setTrx(e.target.value)} placeholder="Transaction ID (TrxID) from your payment receipt" maxLength={40} required />
              </div>
            </div>
          ) : (
            <p className="mt-3 text-[12.5px] text-muted-foreground">
              Submit the application first — an Online Payment invoice link will be shown right after.
            </p>
          )}
        </div>

        {error && <p className="text-[13px] text-[var(--signal)]">{error}</p>}

        <button type="submit" className="btn-cta w-full justify-center" disabled={busy || !planId}>
          {busy ? "Submitting…" : `Submit application — ${formatMoney(total, store.currencySymbol)}`}
        </button>
        <p className="text-center text-[11px] text-muted-foreground">
          Payments are reviewed manually — <strong>Approved</strong> applications go live on the website automatically.
        </p>
      </form>

      {done ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setDone(null)}>
          <div className="frame-card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto grid size-14 place-items-center rounded-3xl bg-emerald-500/15 text-2xl text-emerald-400" aria-hidden>
              <i className="bi-check2-circle" />
            </span>
            <h2 className="font-display mt-3 text-center text-xl font-bold">Application submitted</h2>
            <p className="mt-2 text-center text-[13.5px] leading-relaxed text-muted-foreground">
              Ref <strong className="font-mono">{done.slice(0, 8).toUpperCase()}</strong>. Your payment is
              awaiting admin verification — once verified and approved, your brand goes live on the site.
            </p>
            <button type="button" className="btn-cta mt-4 w-full justify-center" onClick={() => setDone(null)}>
              Done
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function formatDate(ts?: number): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}
