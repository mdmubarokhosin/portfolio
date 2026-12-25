"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Product detail page — framed gallery, price card, instant-buy flow and
 * customer reviews.
 */

import { useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useProducts, useCart, useStoreSettings, useReviews, formatMoney, dbPush, dbUpdate } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import type { Product } from "@/lib/types";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-[50vh] place-items-center px-6">
          <span className="size-9 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
        </main>
      }
    >
      <ProductDetailInner />
    </Suspense>
  );
}

function ProductDetailInner() {
  const search = useSearchParams();
  const router = useRouter();
  const slug = search.get("id") || search.get("slug") || "";
  const { products } = useProducts();
  const store = useStoreSettings();
  const cart = useCart();
  const auth = useAuth();

  const product = useMemo(
    () => products.find((p) => (p.slug === slug || p.id === slug) && p.status !== "draft"),
    [products, slug]
  );

  const [imgIdx, setImgIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewDone, setReviewDone] = useState(false);

  const reviews = useReviews();
  const productReviews = useMemo(
    () => Object.values(reviews).filter((r) => r.targetId === product?.id && r.approved !== false),
    [reviews, product]
  );

  if (!product) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-6 py-24 text-center">
        <span className="grid size-16 place-items-center rounded-3xl border border-[var(--frame-outline)] bg-[var(--surface)] text-3xl text-muted-foreground"><i className="bi-box-seam" aria-hidden /></span>
        <h1 className="font-display text-2xl font-bold">Product not found</h1>
        <Link href="/product" className="btn-frame">Back to store</Link>
      </main>
    );
  }

  const p = product as Product;
  const price = p.salePrice != null && p.salePrice > 0 ? p.salePrice : p.price;
  const onSale = p.price > price;
  const images = p.images?.length ? p.images : [""];
  const out = p.stock === "out";

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.user) {
      router.push("/login?next=" + encodeURIComponent(`/product/view/?slug=${p.slug || p.id}`));
      return;
    }
    if (!comment.trim()) return;
    await dbPush("reviews", {
      targetType: "product",
      targetId: p.id,
      userId: auth.user.uid,
      userName: auth.profile?.name || auth.user.email?.split("@")[0] || "Customer",
      rating,
      comment: comment.trim(),
      approved: true,
      createdAt: Date.now(),
    });
    if (p.id) await dbUpdate(`products/${p.id}`, { viewCount: (p.viewCount || 0) + 1 }).catch(() => {});
    setComment("");
    setReviewDone(true);
    playSfx("success");
  };

  const addToCart = (goCheckout = false) => {
    playSfx("success");
    setAdded(true);
    cart.add({ productId: p.id, type: "product", title: p.title, slug: p.slug, price, image: p.images?.[0] }, qty);
    if (goCheckout) router.push("/checkout");
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <Link href="/product" onClick={() => playSfx("select")} className="mb-5 inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground hover:text-foreground">
        <i className="bi-arrow-left" aria-hidden /> Back to store
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
        {/* gallery */}
        <div className="space-y-3">
          <div className="studio-frame-red">
            <div className="studio-canvas relative aspect-[4/3] overflow-hidden bg-[var(--surface)]">
              {images[imgIdx] ? (
                <img src={images[imgIdx]} alt={p.title} className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center" style={{ background: "radial-gradient(24rem 14rem at 50% 120%, rgb(237 53 55 / 0.3), transparent 70%)" }}>
                  <i className="bi-box-seam text-7xl text-white/90" aria-hidden />
                </div>
              )}
            </div>
          </div>
          {images.length > 1 && (
            <div className="flex gap-2">
              {images.map((im, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => { playSfx("swipe"); setImgIdx(i); }}
                  className={cn(
                    "size-16 overflow-hidden rounded-xl border transition-all",
                    i === imgIdx ? "border-[color-mix(in_srgb,var(--signal)_60%,transparent)]" : "border-[var(--frame-outline)] opacity-70 hover:opacity-100"
                  )}
                >
                  <img src={im} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* info */}
        <div className="flex flex-col">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {p.category ? <span className="status-pill">{p.category}</span> : null}
            {onSale ? <span className="badge-red">Sale</span> : null}
            {out ? <span className="status-pill" data-tone="red">Out of stock</span> : <span className="status-pill" data-tone="green">Instant delivery</span>}
          </div>
          <h1 className="page-title !text-[clamp(1.7rem,1.3rem+1.8vw,2.4rem)]">{p.title}</h1>
          <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">{p.description}</p>

          <div className="frame-card mt-5 p-5">
            <p className="flex items-baseline gap-2">
              <span className="price-big">{formatMoney(price, store.currencySymbol)}</span>
              {onSale ? <span className="text-[13px] text-muted-foreground line-through">{formatMoney(p.price, store.currencySymbol)}</span> : null}
            </p>
            <div className="mt-4 flex items-center gap-3">
              <div className="flex items-center rounded-xl border border-[var(--frame-outline)] bg-[var(--background)]">
                <button type="button" className="grid size-9 place-items-center text-muted-foreground hover:text-foreground" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">−</button>
                <span className="w-8 text-center text-[14px] font-bold tabular-nums">{qty}</span>
                <button type="button" className="grid size-9 place-items-center text-muted-foreground hover:text-foreground" onClick={() => setQty((q) => Math.min(10, q + 1))} aria-label="Increase quantity">+</button>
              </div>
              <button type="button" disabled={out} onClick={() => addToCart(true)} className="btn-cta flex-1 justify-center">
                {out ? "Out of stock" : `Buy now — ${formatMoney(price * qty, store.currencySymbol)}`}
              </button>
              <button type="button" disabled={out} onClick={() => addToCart(false)} className="btn-frame !px-3.5" aria-label="Add to cart">
                <i className={added ? "bi-check2" : "bi-cart-plus"} aria-hidden />
              </button>
            </div>
            <ul className="mt-4 space-y-2 text-[13px] text-muted-foreground">
              <li className="flex items-center gap-2"><i className="bi-lightning-charge text-[var(--signal)]" aria-hidden /> Instant download unlocked right after payment verification</li>
              <li className="flex items-center gap-2"><i className="bi-download text-[var(--signal)]" aria-hidden /> Files appear on the success page and in Dashboard → Downloads</li>
              <li className="flex items-center gap-2"><i className="bi-shield-check text-[var(--signal)]" aria-hidden /> Secure Online Payment checkout</li>
              <li className="flex items-center gap-2"><i className="bi-arrow-repeat text-[var(--signal)]" aria-hidden /> {p.fileName ? `Deliverable: ${p.fileName}` : "Source files included"}</li>
            </ul>
          </div>

          {p.longDescription ? (
            <div className="prose mt-6 max-w-none text-[14px]">
              <Markdown remarkPlugins={[remarkGfm]}>{p.longDescription}</Markdown>
            </div>
          ) : null}

          {(p.tags || []).length > 0 && (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {(p.tags || []).map((t) => (
                <span key={t} className="rounded-full border border-[var(--frame-outline)] px-2.5 py-1 text-[11.5px] text-muted-foreground">#{t}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* reviews */}
      <section className="mt-12">
        <h2 className="page-title hairline-title !text-[1.7rem]">Reviews</h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          {/* write */}
          <div className="frame-card p-5">
            <h3 className="font-display mb-3 text-[15.5px] font-bold">Write a review</h3>
            {auth.user ? (
              <form onSubmit={submitReview} className="space-y-3">
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => { playSfx("pop"); setRating(n); }}
                      aria-label={`${n} star${n > 1 ? "s" : ""}`}
                      className="text-xl leading-none transition-transform hover:scale-110"
                    >
                      <i className={n <= rating ? "bi-star-fill text-[var(--gold)]" : "bi-star text-muted-foreground/50"} aria-hidden />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience…"
                  className="w-full rounded-[13px] border border-[var(--input)] bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] px-4 py-3 text-[14px] outline-none focus:border-[color-mix(in_srgb,var(--signal)_55%,var(--input))]"
                  required
                />
                <button type="submit" className="btn-cta small w-full justify-center">Submit review</button>
                {reviewDone && <p className="text-[12.5px] text-emerald-500">Thank you! Your review is live.</p>}
              </form>
            ) : (
              <p className="text-[13px] text-muted-foreground">
                <Link href="/login" className="font-semibold text-[var(--signal)] underline underline-offset-2">Sign in</Link> to write a review.
              </p>
            )}
          </div>

          {/* list */}
          <div className="space-y-3">
            {productReviews.length === 0 ? (
              <div className="frame-card p-8 text-center text-[13.5px] text-muted-foreground">No reviews yet — be the first.</div>
            ) : (
              productReviews.map((r) => (
                <div key={r.id || r.userId + r.createdAt} className="frame-card p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[13.5px] font-bold">{r.userName}</p>
                    <span className="flex gap-0.5 text-[12px] text-[var(--gold)]">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <i key={n} className={n <= r.rating ? "bi-star-fill" : "bi-star opacity-40"} aria-hidden />
                      ))}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
