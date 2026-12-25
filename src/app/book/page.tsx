"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Booking flow for a service — mirrors the reference "book" page:
 * eyebrow + title, change-service link, summary card with price, 3 steps,
 * "What you'll need" checklist, details form and continue-to-checkout.
 * Uses ?slug=<service-slug> (static-export friendly).
 */

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useServices, formatMoney, useCopy } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { playSfx } from "@/lib/sfx";

export default function BookServicePage() {
  return (
    <Suspense fallback={
      <main className="grid place-items-center py-28">
        <span className="size-9 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
      </main>
    }>
      <BookInner />
    </Suspense>
  );
}

function BookInner() {
  const params = useSearchParams();
  const slug = params.get("slug") || "";
  const services = useServices().services;
  const auth = useAuth();
  const copy = useCopy();
  const router = useRouter();
  const service = useMemo(() => services.find((s) => s.slug === slug), [services, slug]);

  const [form, setForm] = useState({ name: "", email: "", phone: "", requirements: "" });
  const [agreed, setAgreed] = useState(true);

  useEffect(() => {
    if (auth.profile) {
      setForm((f) => ({
        ...f,
        name: f.name || auth.profile?.name || "",
        email: f.email || auth.profile?.email || "",
        phone: f.phone || auth.profile?.phone || "",
      }));
    }
  }, [auth.profile]);

  if (services.length && !service) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center">
        <h1 className="page-title">{copy["book_notFound"]}</h1>
        <p className="mt-3 text-muted-foreground">This service may have been removed or renamed.</p>
        <Link href="/service" className="btn-cta mt-6 inline-flex">Browse all services</Link>
      </main>
    );
  }

  if (!service) {
    return (
      <main className="grid place-items-center py-28">
        <span className="size-9 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
      </main>
    );
  }

  const price = service.salePrice || service.price;

  const continueBooking = () => {
    playSfx("select");
    // stash booking details for after sign-in / checkout
    try {
      sessionStorage.setItem("mh-booking", JSON.stringify({ slug, ...form }));
    } catch {}
    if (!auth.user) {
      router.push(`/login?next=${encodeURIComponent(`/book/?slug=${slug}`)}`);
      return;
    }
    router.push(`/checkout?item=service:${service.slug}`);
  };

  const steps = [
    { k: auth.user ? "Step 01" : "After sign-in", t: copy["book_step1"] },
    { k: "Step 02", t: copy["book_step2"] },
    { k: "Step 03", t: copy["book_step3"] },
  ];

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
      <p className="eyebrow mb-2">Booking</p>
      <h1 className="page-title">{service.title}</h1>
      <hr className="hairline my-7" />

      <Link href="/service" onClick={() => playSfx("select")} className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground hover:text-foreground">
        <i className="bi-arrow-left" aria-hidden /> Change service
      </Link>

      {/* summary card */}
      <div className="frame-card card-glow flex items-center gap-4 p-4 sm:p-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(var(--cta-top),var(--cta-bottom))] text-xl text-white shadow">
          <i className={service.image?.startsWith("bi-") ? service.image : "bi-briefcase"} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-semibold leading-snug">{service.description}</p>
          {service.deliveryDays ? (
            <p className="mt-1 text-[12px] text-muted-foreground">
              <i className="bi-clock mr-1" aria-hidden /> {service.deliveryDays} days delivery
            </p>
          ) : null}
        </div>
        <div className="text-right">
          <p className="price-big !text-2xl">{formatMoney(price, "৳")}</p>
          <p className="text-[11px] text-muted-foreground">one-time fee</p>
        </div>
      </div>

      {/* steps */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <div key={i} className="frame-card-soft p-4">
            <p className="eyebrow !text-[10px]">{s.k}</p>
            <p className="mt-1.5 text-[13px] font-semibold leading-snug">{s.t}</p>
          </div>
        ))}
      </div>

      {/* what you'll need */}
      <div className="frame-card mt-5 p-5">
        <h2 className="font-display mb-3 text-[16px] font-bold">{copy["book_needTitle"]}</h2>
        <ul className="space-y-2.5 text-[13.5px] text-muted-foreground">
          <li className="flex gap-2.5">
            <i className="bi-check-circle-fill mt-0.5 text-[13px] text-[var(--signal)]" aria-hidden />
            <span><strong className="text-foreground">At booking</strong> — share your contact details and describe the scope, references and deadlines in the requirements box.</span>
          </li>
          <li className="flex gap-2.5">
            <i className="bi-check-circle-fill mt-0.5 text-[13px] text-[var(--signal)]" aria-hidden />
            <span><strong className="text-foreground">At payment</strong> — pay with Online Payment or a manual transfer and submit the transaction ID.</span>
          </li>
          <li className="flex gap-2.5">
            <i className="bi-check-circle-fill mt-0.5 text-[13px] text-[var(--signal)]" aria-hidden />
            <span><strong className="text-foreground">After verification</strong> — upload any required files from your dashboard and follow live progress until delivery.</span>
          </li>
        </ul>
      </div>

      {/* continue box */}
      <div className="frame-card mt-5 p-5 sm:p-6">
        <h2 className="font-display mb-1 text-[18px] font-bold">{copy["book_continueTitle"]}</h2>
        <p className="mb-4 text-[13px] text-muted-foreground">
          {auth.user ? "Your details are ready. Continue to payment to place this order." : "Use an account to place the order and track it live."}
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Full name *</label>
            <div className="field-icon">
              <span className="fi-glyph"><i className="bi-person" aria-hidden /></span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Email *</label>
            <div className="field-icon">
              <span className="fi-glyph"><i className="bi-envelope" aria-hidden /></span>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Phone / WhatsApp</label>
            <div className="field-icon">
              <span className="fi-glyph"><i className="bi-telephone" aria-hidden /></span>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01XXXXXXXXX" />
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-[12.5px] font-semibold text-muted-foreground">Requirements *</label>
            <textarea
              rows={4}
              value={form.requirements}
              onChange={(e) => setForm({ ...form, requirements: e.target.value })}
              placeholder={`Describe what you need for "${service.title}" — scope, features, references, deadline…`}
              className="w-full rounded-[13px] border border-[var(--input)] bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] px-4 py-3 text-[14px] outline-none transition-colors focus:border-[color-mix(in_srgb,var(--signal)_55%,var(--input))]"
            />
          </div>
        </div>

        <label className="mt-3 flex items-start gap-2.5 text-[12.5px] text-muted-foreground">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 accent-[var(--signal)]"
          />
          I agree to the terms &amp; conditions and refund policy.
        </label>

        {auth.user ? (
          <button
            type="button"
            onClick={continueBooking}
            disabled={!agreed}
            className="btn-cta mt-4 w-full justify-center"
          >
            Continue to payment — {formatMoney(price, "৳")} <i className="bi-arrow-right text-[13px]" aria-hidden />
          </button>
        ) : (
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <button type="button" onClick={continueBooking} disabled={!agreed} className="btn-cta flex-1 justify-center">
              Create account &amp; continue <i className="bi-arrow-right text-[13px]" aria-hidden />
            </button>
            <Link href={`/login?next=${encodeURIComponent(`/book/?slug=${slug}`)}`} onClick={() => playSfx("select")} className="btn-frame flex-1 justify-center">
              Sign in
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
