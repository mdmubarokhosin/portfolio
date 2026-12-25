"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Service detail page — signature design: framed hero panel, price card,
 * feature checklist, admin-controlled preview button and add-to-cart.
 */

import { useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useServices, useCart, useStoreSettings, formatMoney } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

export default function ServiceDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-[50vh] place-items-center px-6">
          <span className="size-9 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
        </main>
      }
    >
      <ServiceDetailInner />
    </Suspense>
  );
}

function ServiceDetailInner() {
  const search = useSearchParams();
  const slug = search.get("id") || search.get("slug") || "";
  const { services } = useServices();
  const store = useStoreSettings();
  const cart = useCart();
  const service = useMemo(
    () => services.find((s) => (s.slug === slug || s.id === slug) && s.status !== "draft"),
    [services, slug]
  );
  const [added, setAdded] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  if (!service) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-6 py-24 text-center">
        <span className="grid size-16 place-items-center rounded-3xl border border-[var(--frame-outline)] bg-[var(--surface)] text-3xl text-muted-foreground"><i className="bi-briefcase" aria-hidden /></span>
        <h1 className="font-display text-2xl font-bold">Service not found</h1>
        <Link href="/service" className="btn-frame">Back to services</Link>
      </main>
    );
  }

  const s = service;
  const price = s.salePrice || s.price;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <Link href="/service" onClick={() => playSfx("select")} className="mb-5 inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground hover:text-foreground">
        <i className="bi-arrow-left" aria-hidden /> Back to services
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
        {/* visual panel */}
        <div className="space-y-4">
          <div className="studio-frame-red">
            <div className="studio-canvas relative aspect-[4/3] overflow-hidden bg-[var(--surface)]">
              {s.image && !s.image.startsWith("bi-") ? (
                <img src={s.image} alt={s.title} className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center" style={{ background: "radial-gradient(24rem 14rem at 50% 120%, rgb(237 53 55 / 0.3), transparent 70%)" }}>
                  <i className={`${s.image?.startsWith("bi-") ? s.image : "bi-briefcase"} text-7xl text-white/90`} aria-hidden />
                </div>
              )}
            </div>
          </div>
          {s.previewEnabled && s.previewUrl ? (
            <button type="button" onClick={() => { playSfx("select"); setPreviewOpen(true); }} className="btn-frame w-full justify-center">
              <i className="bi-play-circle text-[16px]" aria-hidden /> {s.previewLabel || "Live preview"}
            </button>
          ) : null}
        </div>

        {/* info */}
        <div className="flex flex-col">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {s.category ? <span className="status-pill">{s.category}</span> : null}
            {s.deliveryDays ? (
              <span className="status-pill" data-tone="blue"><i className="bi-lightning-charge" aria-hidden /> {s.deliveryDays}-day delivery</span>
            ) : null}
          </div>
          <h1 className="page-title !text-[clamp(1.7rem,1.3rem+1.8vw,2.4rem)]">{s.title}</h1>
          <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">{s.description}</p>

          <div className="frame-card mt-5 p-5">
            <p className="flex items-baseline gap-2">
              <span className="price-big">{formatMoney(price, store.currencySymbol)}</span>
              {s.salePrice ? <span className="text-[13px] text-muted-foreground line-through">{formatMoney(s.price, store.currencySymbol)}</span> : null}
              {s.priceUnit ? <span className="text-[12px] text-muted-foreground">per {s.priceUnit}</span> : null}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/book/?slug=${s.slug}`} onClick={() => playSfx("select")} className="btn-cta flex-1 justify-center">
                Book this service <i className="bi-arrow-right text-[13px]" aria-hidden />
              </Link>
              <button
                type="button"
                className="btn-frame"
                onClick={() => {
                  playSfx("success");
                  setAdded(true);
                  cart.add({ productId: s.id, type: "service", title: s.title, slug: s.slug, price }, 1);
                }}
              >
                <i className={added ? "bi-check2" : "bi-cart-plus"} aria-hidden /> {added ? "Added" : "Add to cart"}
              </button>
            </div>
            <ul className="mt-4 space-y-2 text-[13px] text-muted-foreground">
              <li className="flex items-center gap-2"><i className="bi-shield-check text-[var(--signal)]" aria-hidden /> Secure Online Payment checkout</li>
              <li className="flex items-center gap-2"><i className="bi-activity text-[var(--signal)]" aria-hidden /> Live order tracking in your dashboard</li>
              <li className="flex items-center gap-2"><i className="bi-arrow-repeat text-[var(--signal)]" aria-hidden /> Verified manual transfers accepted</li>
            </ul>
          </div>

          {/* long description */}
          {s.longDescription ? (
            <div className="prose mt-6 max-w-none text-[14px]">
              <Markdown remarkPlugins={[remarkGfm]}>{s.longDescription}</Markdown>
            </div>
          ) : null}

          {/* features */}
          {(s.features || []).length > 0 ? (
            <div className="frame-card mt-6 p-5">
              <h2 className="font-display mb-3 text-[16px] font-bold">What&apos;s included</h2>
              <ul className="space-y-2.5 text-[13.5px]">
                {(s.features || []).map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <i className="bi-check-circle-fill mt-0.5 text-[13px] text-[var(--signal)]" aria-hidden />
                    <span className="text-muted-foreground">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {/* preview dialog */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setPreviewOpen(false)}>
          <div className="frame-card w-full max-w-3xl overflow-hidden bg-[var(--card)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--frame-outline)] px-4 py-3">
              <p className="text-[14px] font-bold">{s.previewLabel || "Live preview"} — {s.title}</p>
              <button onClick={() => setPreviewOpen(false)} className="btn-frame small !min-h-[32px] !px-2.5" aria-label="Close preview"><i className="bi-x-lg text-[13px]" aria-hidden /></button>
            </div>
            {s.previewUrl && /^https?:/.test(s.previewUrl) ? (
              <iframe src={s.previewUrl} title="Preview" className="h-[60vh] w-full bg-white" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
            ) : (
              <div className="px-6 py-10 text-center text-[14px] text-muted-foreground">
                Open the preview:{" "}
                <Link href={s.previewUrl || "#"} className="font-semibold text-[var(--signal)] underline underline-offset-2">
                  {s.previewUrl}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
