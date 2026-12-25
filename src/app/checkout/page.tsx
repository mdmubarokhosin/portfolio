"use client";

/**
 * Checkout — billing details, payment method (Online Payment gateway or
 * manual channel + TrxID), coupon support and order summary.
 * Supports "buy now" single items via ?item=product|service:<slug>.
 */

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCart, useCoupons, useStoreSettings, usePaymentSettings, formatMoney, dbPush, dbUpdate, dbGet, dbSet, pushOrderEvent, genId, useCopy } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { createPayment, pingBridge } from "@/lib/gateway";
import { useServices, useProducts } from "@/lib/db";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import type { CartLineLite } from "@/lib/db";

export default function CheckoutPage() {
  return (
    <Suspense>
      <CheckoutInner />
    </Suspense>
  );
}

function CheckoutInner() {
  const cart = useCart();
  const copy = useCopy();
  const store = useStoreSettings();
  const pay = usePaymentSettings();
  const auth = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const coupons = useCoupons();
  const services = useServices().services;
  const products = useProducts().products;

  // buy-now single item (?item=service:web-development)
  const buyNow = params.get("item");
  useEffect(() => {
    if (!buyNow) return;
    const [type, slug] = buyNow.split(":");
    const src = type === "service" ? services.find((s) => s.slug === slug) : products.find((p) => p.slug === slug);
    if (!src) return;
    const line: CartLineLite = {
      productId: src.id,
      type: (type === "service" ? "service" : "product") as "service" | "product",
      title: src.title,
      slug: src.slug,
      price: (src as { salePrice?: number | null; price: number }).salePrice || src.price,
      qty: 1,
      image: (src as { images?: string[]; image?: string }).images?.[0] || (src as { image?: string }).image || "",
    };
    cart.clear();
    cart.add(line, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buyNow, services.length, products.length]);

  const [form, setForm] = useState({ name: "", email: "", phone: "", address: "", notes: "" });
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [method, setMethod] = useState<"online-payment" | "manual">("online-payment");
  const [channelId, setChannelId] = useState<string>("");
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [bridgeReady, setBridgeReady] = useState<boolean | null>(null);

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

  const channels = useMemo(
    () => (pay.manual.channels || []).filter((c) => c.enabled !== false),
    [pay]
  );

  useEffect(() => {
    if (method === "manual" && channels.length && !channelId) setChannelId(channels[0].id);
  }, [method, channels, channelId]);

  const manualAllowed = pay.manual.enabled && !pay.manual.paused && channels.length > 0;
  const onlineAllowed = pay.onlineEnabled !== false;

  // probe the same-origin payment bridge once — drives the "secure checkout
  // ready" hint under the Online Payment option (null stays silent)
  useEffect(() => {
    if (!onlineAllowed) return;
    let alive = true;
    pingBridge().then((h) => {
      if (alive) setBridgeReady(!!h);
    });
    return () => {
      alive = false;
    };
  }, [onlineAllowed]);

  useEffect(() => {
    if (!onlineAllowed && manualAllowed) setMethod("manual");
  }, [onlineAllowed, manualAllowed]);

  const taxRate = store.taxRate || 0;
  const discount = appliedCoupon?.discount || 0;
  const taxable = Math.max(0, cart.subtotal - discount);
  const tax = Math.round(taxable * (taxRate / 100) * 100) / 100;
  const total = Math.round((taxable + tax) * 100) / 100;

  const applyCoupon = () => {
    setCouponMsg("");
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const coupon = Object.values(coupons).find((c) => c.code?.toUpperCase() === code && c.active !== false);
    if (!coupon) return setCouponMsg("Invalid or inactive coupon code."), setAppliedCoupon(null);
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now())
      return setCouponMsg("This coupon has expired."), setAppliedCoupon(null);
    if (coupon.minOrder && cart.subtotal < coupon.minOrder)
      return setCouponMsg(`Minimum order of ${formatMoney(coupon.minOrder, store.currencySymbol)} required.`), setAppliedCoupon(null);
    if (coupon.usageLimit && (coupon.usedCount || 0) >= coupon.usageLimit)
      return setCouponMsg("This coupon has reached its usage limit."), setAppliedCoupon(null);
    const disc =
      coupon.type === "percent"
        ? Math.round(((cart.subtotal * coupon.amount) / 100) * 100) / 100
        : Math.min(coupon.amount, cart.subtotal);
    setAppliedCoupon({ code, discount: disc });
    setCouponMsg(`Coupon applied — you saved ${formatMoney(disc, store.currencySymbol)}.`);
    playSfx("success");
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!auth.user) {
      router.push("/login?next=" + encodeURIComponent("/checkout" + (buyNow ? `?item=${buyNow}` : "")));
      return;
    }
    if (!form.name || !form.email) {
      setError("Please fill in your name and email.");
      playSfx("error");
      return;
    }
    if (method === "manual" && !channelId) {
      setError("Choose a manual payment channel.");
      return;
    }
    setPlacing(true);
    try {
      const orderNumber = `${store.orderPrefix || "ORD-"}${Date.now().toString(36).toUpperCase().slice(-6)}${Math.floor(Math.random() * 900 + 100)}`;
      const channel = channels.find((c) => c.id === channelId);
      // Snapshot each product's digital deliverable into the order so the file
      // the customer paid for is exactly the file they can download later.
      const itemsWithFiles = cart.lines.map((l) => {
        if (l.type !== "product") return l;
        const p = products.find((x) => x.id === l.productId || x.slug === l.slug);
        return {
          ...l,
          fileName: p?.fileName || "",
          fileUrl: p?.fileUrl || "",
        };
      });
      const orderData = {
        userId: auth.user.uid,
        userEmail: form.email,
        userName: form.name,
        phone: form.phone,
        address: form.address,
        notes: form.notes,
        items: itemsWithFiles,
        subtotal: cart.subtotal,
        discount,
        total,
        currency: store.currency,
        couponCode: appliedCoupon?.code || "",
        status: "pending",
        payment: {
          method,
          gateway: method === "online-payment" ? "Online Payment" : "Manual",
          status: "unpaid",
          channelLabel: method === "manual" ? channel?.name || "" : "",
        },
        createdAt: Date.now(),
      };
      const key = await dbPush("orders", orderData);
      await dbUpdate(`orders/${key}`, { id: key, orderNumber });
      await pushOrderEvent(key, "Order placed", `Order ${orderNumber} created (${method === "manual" ? channel?.name : "Online Payment"}).`, "customer");

      if (appliedCoupon) {
        const couponId = Object.entries(coupons).find(([, c]) => c.code?.toUpperCase() === appliedCoupon.code)?.[0];
        try {
          if (couponId) await dbUpdate(`coupons/${couponId}`, { usedCount: (coupons[couponId].usedCount || 0) + 1 });
        } catch {
          try {
            const usageKey = (appliedCoupon.code || "code").replace(/[.#$/[\]]/g, "_");
            const prev = await dbGet<number>(`couponUsage/${usageKey}`);
            await dbSet(`couponUsage/${usageKey}`, (prev || 0) + 1);
          } catch {}
        }
      }

      if (method === "online-payment") {
        const res = await createPayment({
          orderId: key,
          orderNumber,
          amount: total,
          customerName: form.name,
          customerEmail: form.email,
          customerMobile: form.phone,
        });
        if (res.ok && res.checkout_url) {
          await dbUpdate(`orders/${key}`, {
            "payment/ppId": res.pp_id || "",
            "payment/checkoutUrl": res.checkout_url,
            "payment/status": "pending",
          });
          cart.clear();
          window.location.href = res.checkout_url;
          return;
        }
        if (res.ok && res.via === "form") {
          // the form POST already navigated the browser to the gateway
          cart.clear();
          return;
        }
        // fall back to the success page where the customer can pay manually
        await dbUpdate(`orders/${key}`, { "payment/status": "failed" }).catch(() => {});
        cart.clear();
        router.push(`/checkout/success?order=${key}&payerror=${encodeURIComponent(res.error || "Payment initialization failed")}`);
        return;
      }

      cart.clear();
      router.push(`/checkout/success?order=${key}`);
    } catch (err) {
      console.error(err);
      setError("Something went wrong while placing your order. Please try again.");
      playSfx("error");
      setPlacing(false);
    }
  };

  if (cart.count === 0) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-6 py-24 text-center">
        <span className="grid size-16 place-items-center rounded-3xl border border-[var(--frame-outline)] bg-[var(--surface)] text-3xl text-muted-foreground">
          <i className="bi-cart-x" aria-hidden />
        </span>
        <h1 className="font-display text-2xl font-bold">{copy["checkout_emptyTitle"]}</h1>
        <p className="text-[14px] text-muted-foreground">{copy["checkout_emptyNote"]}</p>
        <div className="flex gap-2.5">
          <Link href="/product" onClick={() => playSfx("select")} className="btn-frame">{copy["checkout_shopProducts"]}</Link>
          <Link href="/service" onClick={() => playSfx("select")} className="btn-cta">{copy["checkout_exploreServices"]}</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <p className="eyebrow mb-2">Checkout</p>
      <h1 className="page-title mb-8">
        {copy["checkout_title"]} <span className="title-accent">{copy["checkout_titleAccent"]}</span>
      </h1>

      {!auth.user && (
        <div className="frame-card mb-6 flex flex-wrap items-center justify-between gap-3 p-4 text-[13.5px]">
          <p>
            You need an account to place an order. Already registered?{" "}
            <Link href="/login?next=/checkout" className="font-semibold text-[var(--signal)] underline underline-offset-2">
              Sign in
            </Link>{" "}
            or{" "}
            <Link href="/register?next=/checkout" className="font-semibold text-[var(--signal)] underline underline-offset-2">
              create an account
            </Link>
            .
          </p>
        </div>
      )}

      <form onSubmit={placeOrder} className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          {/* billing */}
          <section className="frame-card p-5 sm:p-6">
            <h2 className="font-display mb-4 text-[17px] font-bold">{copy["checkout_billing"]}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { id: "co-name", label: "Full name *", icon: "bi-person", key: "name", type: "text" },
                { id: "co-email", label: "Email *", icon: "bi-envelope", key: "email", type: "email" },
                { id: "co-phone", label: "Phone / WhatsApp", icon: "bi-telephone", key: "phone", type: "tel" },
                { id: "co-address", label: "Address (optional)", icon: "bi-geo-alt", key: "address", type: "text" },
              ].map((f) => (
                <div key={f.id} className="space-y-1.5">
                  <label htmlFor={f.id} className="text-[12.5px] font-semibold text-muted-foreground">{f.label}</label>
                  <div className="field-icon">
                    <span className="fi-glyph"><i className={f.icon} aria-hidden /></span>
                    <input
                      id={f.id}
                      type={f.type}
                      value={form[f.key as keyof typeof form]}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                      required={f.label.includes("*")}
                      placeholder={f.key === "phone" ? "01XXXXXXXXX" : ""}
                    />
                  </div>
                </div>
              ))}
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="co-notes" className="text-[12.5px] font-semibold text-muted-foreground">
                  Order notes / requirements
                </label>
                <textarea
                  id="co-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Share package names, references, links or any special instructions…"
                  className="w-full rounded-[13px] border border-[var(--input)] bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] px-4 py-3 text-[14px] outline-none transition-colors focus:border-[color-mix(in_srgb,var(--signal)_55%,var(--input))]"
                />
              </div>
            </div>
          </section>

          {/* payment */}
          <section className="frame-card p-5 sm:p-6">
            <h2 className="font-display mb-4 text-[17px] font-bold">{copy["checkout_payment"]}</h2>
            <div className="space-y-2.5">
              {onlineAllowed && (
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all",
                    method === "online-payment"
                      ? "border-[color-mix(in_srgb,var(--signal)_55%,transparent)] bg-[color-mix(in_srgb,var(--signal)_6%,transparent)]"
                      : "border-[var(--frame-outline)] hover:bg-accent/40"
                  )}
                >
                  <input
                    type="radio"
                    name="pm"
                    className="mt-1 accent-[var(--signal)]"
                    checked={method === "online-payment"}
                    onChange={() => { playSfx("swipe"); setMethod("online-payment"); }}
                  />
                  <div className="flex-1">
                    <p className="flex items-center gap-2 font-semibold text-[14.5px]">
                      Online Payment
                      <span className="badge-red !py-0.5 !text-[10px]">Secure</span>
                    </p>
                    <p className="mt-1 text-[12.5px] text-muted-foreground">
                      {pay.onlineNote || "Pay with the hosted secure checkout. Verification is automatic."}
                    </p>
                    {bridgeReady === true && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-emerald-500">
                        <i className="bi-shield-check" aria-hidden /> Secure server checkout ready — you will be redirected to the hosted payment page.
                      </p>
                    )}
                    {(pay.logos || []).filter((l) => l.enabled !== false).length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {(pay.logos || [])
                          .filter((l) => l.enabled !== false)
                          .slice(0, 6)
                          .map((l) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={l.id}
                              src={l.image}
                              alt={l.name}
                              title={l.name}
                              className="h-6 w-auto max-w-[72px] rounded-md border border-[var(--frame-outline)] bg-white object-contain px-1"
                            />
                          ))}
                      </div>
                    )}
                  </div>
                  <i className="bi-credit-card-2-front mt-1 text-xl text-muted-foreground" aria-hidden />
                </label>
              )}

              {manualAllowed && (
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all",
                    method === "manual"
                      ? "border-[color-mix(in_srgb,var(--signal)_55%,transparent)] bg-[color-mix(in_srgb,var(--signal)_6%,transparent)]"
                      : "border-[var(--frame-outline)] hover:bg-accent/40"
                  )}
                >
                  <input
                    type="radio"
                    name="pm"
                    className="mt-1 accent-[var(--signal)]"
                    checked={method === "manual"}
                    onChange={() => { playSfx("swipe"); setMethod("manual"); }}
                  />
                  <div className="flex-1">
                    <p className="flex items-center gap-2 font-semibold text-[14.5px]">
                      Manual transfer <span className="text-[12px] font-medium text-muted-foreground">({channels.map((c) => c.name).join(" / ")})</span>
                    </p>
                    <p className="mt-1 text-[12.5px] text-muted-foreground">
                      Send the amount to any channel and submit the transaction ID (TrxID). The order is confirmed after verification.
                    </p>
                    {method === "manual" && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-3">
                        {channels.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); playSfx("swipe"); setChannelId(c.id); }}
                            className={cn(
                              "rounded-xl border px-3 py-2 text-left transition-all",
                              channelId === c.id
                                ? "border-[color-mix(in_srgb,var(--signal)_55%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)]"
                                : "border-[var(--frame-outline)] bg-[var(--background)]"
                            )}
                          >
                            <p className="flex items-center gap-2 text-[13px] font-bold">
                              {c.logo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={c.logo} alt={c.name} className="h-5 w-auto max-w-[64px] rounded object-contain" />
                              ) : (
                                <i className="bi-phone" aria-hidden />
                              )}
                              {c.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{c.number}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <i className="bi-phone mt-1 text-xl text-muted-foreground" aria-hidden />
                </label>
              )}
            </div>
            {pay.manual.paused && (
              <p className="mt-3 rounded-xl border border-[color-mix(in_srgb,var(--gold)_40%,transparent)] bg-[color-mix(in_srgb,var(--gold)_8%,transparent)] p-3 text-[12.5px] text-[var(--gold)]">
                {pay.manual.pausedNote || "Manual payments are temporarily paused — please use Online Payment."}
              </p>
            )}
          </section>
        </div>

        {/* summary */}
        <div className="lg:col-span-2">
          <section className="frame-card sticky top-24 space-y-4 p-5 sm:p-6">
            <h2 className="font-display text-[17px] font-bold">{copy["checkout_yourOrder"]}</h2>
            <div className="space-y-3">
              {cart.lines.map((l) => (
                <div key={l.productId} className="flex items-center gap-3 text-[13.5px]">
                  {l.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.image} alt="" className="size-9 rounded-lg border border-[var(--frame-outline)] object-cover" />
                  ) : (
                    <span className="grid size-9 place-items-center rounded-lg border border-[var(--frame-outline)] bg-accent/50 text-[14px]">
                      <i className={l.type === "service" ? "bi-briefcase" : "bi-box-seam"} aria-hidden />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate">{l.title}</span>
                  <span className="tabular-nums text-muted-foreground">×{l.qty}</span>
                  <span className="tabular-nums font-semibold">{formatMoney(l.price * l.qty, store.currencySymbol)}</span>
                </div>
              ))}
            </div>

            {store.enableCoupons !== false && (
              <div className="space-y-2 border-t border-[var(--frame-outline)] pt-4">
                <label className="flex items-center gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
                  <i className="bi-tag" aria-hidden /> Coupon code
                </label>
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder={copy["checkout_couponPlaceholder"]}
                    className="field-icon !flex-1 [&>input]:w-full"
                  />
                  <button type="button" className="btn-frame small" onClick={applyCoupon}>{copy["checkout_apply"]}</button>
                </div>
                {couponMsg && (
                  <p className={cn("text-[12px]", appliedCoupon ? "text-emerald-500" : "text-destructive")}>{couponMsg}</p>
                )}
              </div>
            )}

            <div className="space-y-1.5 border-t border-[var(--frame-outline)] pt-4 text-[13.5px]">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{formatMoney(cart.subtotal, store.currencySymbol)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-500">
                  <span>Discount {appliedCoupon ? `(${appliedCoupon.code})` : ""}</span>
                  <span className="tabular-nums">-{formatMoney(discount, store.currencySymbol)}</span>
                </div>
              )}
              {tax > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax ({taxRate}%)</span>
                  <span className="tabular-nums">{formatMoney(tax, store.currencySymbol)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-[var(--frame-outline)] pt-2.5">
                <span className="font-bold">Total</span>
                <span className="price-big !text-2xl">{formatMoney(total, store.currencySymbol)}</span>
              </div>
            </div>

            {error && <p className="rounded-xl border border-[color-mix(in_srgb,var(--signal)_40%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] p-3 text-[13px] text-[var(--signal)]">{error}</p>}

            <button
              type="submit"
              className="btn-cta w-full justify-center"
              disabled={placing || (!onlineAllowed && !manualAllowed)}
            >
              {placing ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
                  Initializing…
                </>
              ) : (
                <>
                  {method === "online-payment" ? copy["checkout_pay"] : copy["checkout_placeOrder"]} — {formatMoney(total, store.currencySymbol)}
                </>
              )}
            </button>
            <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
              By placing an order you agree to the terms of service. Payments are processed
              through <strong>Online Payment</strong> or verified manual transfers.
            </p>
          </section>
        </div>
      </form>
    </main>
  );
}
