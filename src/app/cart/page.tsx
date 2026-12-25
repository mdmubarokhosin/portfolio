"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCart, formatMoney, useStoreSettings, useCopy } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

export default function CartPage() {
  const cart = useCart();
  const store = useStoreSettings();
  const copy = useCopy();

  if (cart.count === 0) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-6 py-24 text-center">
        <span className="grid size-16 place-items-center rounded-3xl border border-[var(--frame-outline)] bg-[var(--surface)] text-3xl text-muted-foreground"><i className="bi-cart-x" aria-hidden /></span>
        <h1 className="font-display text-2xl font-bold">{copy["cart_emptyTitle"]}</h1>
        <p className="text-[14px] text-muted-foreground">{copy["cart_emptyNote"]}</p>
        <div className="flex gap-3">
          <Link href="/product" onClick={() => playSfx("select")} className="btn-frame">{copy["cart_browseProducts"]}</Link>
          <Link href="/service" onClick={() => playSfx("select")} className="btn-cta">{copy["cart_browseServices"]}</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-8">
      <p className="eyebrow mb-2">{copy["cart_eyebrow"]}</p>
      <h1 className="page-title mb-8">
        {copy["cart_title"]} <span className="title-accent">{copy["cart_titleAccent"]}</span>
      </h1>

      <div className="frame-card overflow-hidden">
        {cart.lines.map((line) => (
          <div key={line.productId} className="flex flex-wrap items-center gap-4 border-b border-[var(--frame-outline)] p-4 last:border-b-0 sm:p-5">
            {line.image ? (
              <img src={line.image} alt="" className="size-14 rounded-xl border border-[var(--frame-outline)] object-cover" />
            ) : (
              <span className="grid size-14 place-items-center rounded-xl border border-[var(--frame-outline)] bg-accent/50 text-xl">
                <i className={line.type === "service" ? "bi-briefcase" : "bi-box-seam"} aria-hidden />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">
                {line.type === "service" ? (
                  <Link href={`/service/view?slug=${line.slug}`} className="hover:underline">{line.title}</Link>
                ) : (
                  <Link href={`/product/view?slug=${line.slug}`} className="hover:underline">{line.title}</Link>
                )}
              </p>
              <p className="text-[12px] text-muted-foreground">
                {formatMoney(line.price, store.currencySymbol)} · {line.type === "service" ? "Service" : "Digital product"}
              </p>
            </div>
            <div className="flex items-center rounded-xl border border-[var(--frame-outline)] bg-[var(--background)]">
              <button
                type="button"
                className="grid size-8 place-items-center text-muted-foreground hover:text-foreground"
                onClick={() => { playSfx("swipe"); cart.setQty(line.productId, line.qty - 1); }}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span className="w-8 text-center text-[13.5px] font-bold tabular-nums">{line.qty}</span>
              <button
                type="button"
                className="grid size-8 place-items-center text-muted-foreground hover:text-foreground"
                onClick={() => { playSfx("swipe"); cart.setQty(line.productId, line.qty + 1); }}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
            <span className="w-20 text-right text-[14px] font-bold tabular-nums">
              {formatMoney(line.price * line.qty, store.currencySymbol)}
            </span>
            <button
              type="button"
              className="grid size-9 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-[color-mix(in_srgb,var(--signal)_10%,transparent)] hover:text-[var(--signal)]"
              onClick={() => { playSfx("pop"); cart.remove(line.productId); }}
              aria-label={`Remove ${line.title}`}
            >
              <i className="bi-trash3 text-[15px]" aria-hidden />
            </button>
          </div>
        ))}
      </div>

      <div className="frame-card mt-5 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-[12.5px] text-muted-foreground">{copy["cart_subtotal"]} ({cart.count} item{cart.count > 1 ? "s" : ""})</p>
          <p className="price-big mt-0.5">{formatMoney(cart.subtotal, store.currencySymbol)}</p>
          <p className="mt-1 text-[11.5px] text-muted-foreground">Taxes, coupons and payment method are selected at checkout.</p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            className="btn-frame small"
            onClick={() => { playSfx("pop"); cart.clear(); }}
          >
            Clear cart
          </button>
          <Link href="/checkout" onClick={() => playSfx("select")} className="btn-cta">
            {copy["cart_checkout"]} <i className="bi-arrow-right text-[13px]" aria-hidden />
          </Link>
        </div>
      </div>
    </main>
  );
}
