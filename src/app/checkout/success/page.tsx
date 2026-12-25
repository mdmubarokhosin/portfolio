"use client";

/**
 * Order confirmation page after checkout.
 * - Online Payment: auto-verifies the gateway transaction on return
 * - Manual transfer: shows the admin-configured channels and a TrxID form
 */

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatMoney, dbGet, dbUpdate, useStoreSettings, usePaymentSettings, useProducts, pushOrderEvent, statusMeta } from "@/lib/db";
import { verifyOrderPayment, retryOrderPayment } from "@/lib/gateway";
import { DownloadsCard } from "@/components/shop/downloads-card";
import { useAuth } from "@/lib/auth";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { confirmAction } from "@/components/ui/alert-dialog";

/** Error notice using the styled AlertDialog host (no native alert). */
async function notice(message: string) {
  await confirmAction({
    title: "Payment could not start",
    description: message,
    confirmLabel: "OK",
    cancelLabel: "Close",
    icon: "bi-exclamation-octagon",
  });
}
import type { Order } from "@/lib/types";

function SuccessInner() {
  const params = useSearchParams();
  const orderId = params.get("order");
  const payError = params.get("payerror");
  const auth = useAuth();
  const store = useStoreSettings();
  const pay = usePaymentSettings();
  const { products } = useProducts();
  const [order, setOrder] = useState<Order | null>(null);
  const [verifying, setVerifying] = useState(true);
  const [result, setResult] = useState<"completed" | "pending" | "failed" | null>(null);
  const [manualCheck, setManualCheck] = useState(false);
  const [attempts, setAttempts] = useState(0);

  // manual TrxID form
  const [channel, setChannel] = useState("");
  const [trx, setTrx] = useState("");
  const [sender, setSender] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [trxError, setTrxError] = useState("");

  const channels = (pay.manual.channels || []).filter((c) => c.enabled !== false);

  useEffect(() => {
    if (!orderId) return;
    (async () => {
      const o = await dbGet<Order>(`orders/${orderId}`);
      setOrder(o);
      if (o?.payment?.method === "manual") {
        setResult("pending");
        setVerifying(false);
        return;
      }
      try {
        const data = await verifyOrderPayment(orderId, true);
        if (data.completed) {
          setResult("completed");
          playSfx("success");
          setOrder((prev) =>
            prev
              ? {
                  ...prev,
                  status: "processing",
                  payment: { ...prev.payment, status: "completed", paidAt: Date.now() },
                }
              : prev
          );
        } else {
          setResult(
            data.status === "failed" || data.status === "cancelled" || data.status === "amount-mismatch"
              ? "failed"
              : "pending"
          );
        }
      } catch {
        setResult("pending");
      } finally {
        setVerifying(false);
      }
    })();
  }, [orderId, manualCheck]);

  const submitTrx = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrxError("");
    if (!orderId || !order) return;
    if (!channel) return setTrxError("Choose the channel you paid from.");
    if (trx.trim().length < 4) return setTrxError("Enter the transaction ID (TrxID) from your payment receipt.");
    setSubmitting(true);
    try {
      const ch = channels.find((c) => c.id === channel);
      await dbUpdate(`orders/${orderId}`, {
        status: "on-hold",
        "payment/status": "pending",
        "payment/transactionId": trx.trim(),
        "payment/channelLabel": ch?.name || "",
        "payment/sender": sender.trim(),
        "payment/submittedAt": Date.now(),
        "flow/channelLabel": ch?.name || "",
      });
      await pushOrderEvent(
        orderId,
        "Verifying payment",
        `Transaction ID ${trx.trim()} submitted for ${ch?.name || "manual"} verification.`,
        "customer"
      );
      setSubmitted(true);
      setResult("pending");
      playSfx("success");
    } catch (err) {
      setTrxError((err as Error).message || "Could not submit. Please try again.");
      playSfx("error");
    } finally {
      setSubmitting(false);
    }
  };

  if (verifying) {
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <span className="size-10 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
        <p className="font-semibold">Verifying your payment…</p>
        <p className="text-[13px] text-muted-foreground">Do not close this page.</p>
      </div>
    );
  }

  const paid = result === "completed";
  const failed = result === "failed";
  const manual = order?.payment?.method === "manual";
  const isTrxWaiting = manual && submitted;

  const recheck = async () => {
    if (!orderId) return;
    setVerifying(true);
    setAttempts((a) => a + 1);
    setManualCheck((v) => !v);
  };

  const payNow = async () => {
    if (!orderId || !order) return;
    setVerifying(true);
    try {
      const r = await retryOrderPayment({
        id: order.id,
        orderNumber: order.orderNumber,
        total: order.total,
        userName: order.userName,
        userEmail: order.userEmail,
        phone: order.phone,
      });
      if (r.ok && r.checkoutUrl) {
        window.location.href = r.checkoutUrl;
        return;
      }
      setVerifying(false);
      void notice(r.error || "Could not start the payment. Please try again from your dashboard.");
    } catch {
      setVerifying(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-14 sm:px-6">
      {/* status hero */}
      <div className="frame-card p-7 text-center sm:p-9">
        <span
          className={cn(
            "mx-auto grid size-16 place-items-center rounded-3xl text-3xl",
            paid
              ? "bg-emerald-500/15 text-emerald-400"
              : failed
                ? "bg-[color-mix(in_srgb,var(--signal)_15%,transparent)] text-[var(--signal)]"
                : "bg-[color-mix(in_srgb,var(--gold)_15%,transparent)] text-[var(--gold)]"
          )}
          aria-hidden
        >
          <i className={paid ? "bi-check2-circle" : failed ? "bi-x-circle" : manual ? "bi-hourglass-split" : "bi-arrow-repeat"} />
        </span>
        <h1 className="font-display mt-4 text-2xl font-bold sm:text-3xl">
          {paid
            ? "Payment verified!"
            : failed
              ? "Payment failed"
              : isTrxWaiting
                ? "Verifying your transaction"
                : manual
                  ? "Almost there — pay to confirm"
                  : "Order received"}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
          {paid
            ? "Thank you! Your payment is verified and the order is now in progress. Track live updates in your dashboard."
            : failed
              ? "The payment could not be verified. If you were charged, contact support with your order number."
              : isTrxWaiting
                ? "Your transaction ID is with the team. The order is confirmed right after verification — usually within a few hours."
                : manual
                  ? "Send the total amount to any channel below, then submit the transaction ID from your payment receipt."
                  : "Your order is placed. Complete the payment to start processing."}
        </p>
        {order?.orderNumber && (
          <p className="mt-4 text-[13px] text-muted-foreground">
            Order <strong className="font-mono text-foreground">{order.orderNumber}</strong>
          </p>
        )}
        {payError && (
          <p className="mx-auto mt-3 max-w-md rounded-xl border border-[color-mix(in_srgb,var(--gold)_40%,transparent)] bg-[color-mix(in_srgb,var(--gold)_8%,transparent)] p-3 text-[12.5px] text-[var(--gold)]">
            {decodeURIComponent(payError)} — you can still pay via manual transfer below.
          </p>
        )}
        {!paid && !failed && !manual && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-cta small" onClick={payNow}>
              <i className="bi-credit-card-2-front" aria-hidden /> Pay now
            </button>
            <button type="button" className="btn-frame small" onClick={recheck} disabled={verifying}>
              <i className="bi-arrow-clockwise" aria-hidden /> {attempts > 0 ? "Check again" : "I have paid — check now"}
            </button>
          </div>
        )}
      </div>

      {/* manual payment box */}
      {manual && !submitted && !paid && (
        <div className="frame-card mt-5 p-5 sm:p-6">
          <h2 className="font-display mb-1 text-[16.5px] font-bold">Pay via manual transfer</h2>
          <p className="mb-4 text-[12.5px] text-muted-foreground">
            {pay.manual.instructions || "Send the total amount to any channel below, then submit the transaction ID."}
          </p>
          <div className="mb-4 grid gap-2 sm:grid-cols-3">
            {channels.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { playSfx("swipe"); setChannel(c.id); }}
                className={cn(
                  "rounded-2xl border p-3.5 text-left transition-all",
                  channel === c.id
                    ? "border-[color-mix(in_srgb,var(--signal)_55%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)]"
                    : "border-[var(--frame-outline)] bg-[var(--background)] hover:bg-accent/40"
                )}
              >
                <p className="flex items-center gap-1.5 text-[13.5px] font-bold">
                  {c.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.logo} alt={c.name} className="h-5 w-auto max-w-[64px] rounded object-contain" />
                  ) : (
                    <i className="bi-phone" aria-hidden />
                  )}
                  {c.name}
                </p>
                <p className="mt-0.5 font-mono text-[12px] text-muted-foreground">{c.number}</p>
                {c.instructions ? <p className="mt-1 text-[11px] text-muted-foreground">{c.instructions}</p> : null}
                {c.qr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.qr} alt={`${c.name} QR`} className="mt-2 h-16 rounded-lg bg-white object-contain p-1" />
                ) : null}
              </button>
            ))}
          </div>

          <div className="mb-4 rounded-2xl border border-[var(--frame-outline)] bg-[var(--background)] p-4 text-[13.5px]">
            <p className="flex items-center justify-between">
              <span className="text-muted-foreground">Amount to send</span>
              <strong className="price-big !text-xl">{formatMoney(order.total, store.currencySymbol)}</strong>
            </p>
          </div>

          <form onSubmit={submitTrx} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-[12.5px] font-semibold text-muted-foreground">Paid from channel *</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full rounded-[13px] border border-[var(--input)] bg-[var(--surface)] px-3.5 py-3 text-[14px] outline-none focus:border-[color-mix(in_srgb,var(--signal)_55%,var(--input))]"
                  required
                >
                  <option value="">Select channel…</option>
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} — {c.number}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[12.5px] font-semibold text-muted-foreground">Sender number / name</label>
                <input
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                  placeholder="e.g. 01XXXXXXXXX"
                  className="w-full rounded-[13px] border border-[var(--input)] bg-[var(--surface)] px-3.5 py-3 text-[14px] outline-none focus:border-[color-mix(in_srgb,var(--signal)_55%,var(--input))]"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-semibold text-muted-foreground">Transaction ID (TrxID) *</label>
              <div className="field-icon">
                <span className="fi-glyph"><i className="bi-receipt" aria-hidden /></span>
                <input
                  value={trx}
                  onChange={(e) => setTrx(e.target.value)}
                  placeholder="e.g. 9F7HK2MA6B"
                  maxLength={40}
                  required
                />
              </div>
            </div>
            {trxError && <p className="text-[12.5px] text-[var(--signal)]">{trxError}</p>}
            <button type="submit" className="btn-cta w-full justify-center" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
                  Submitting…
                </>
              ) : (
                <>Submit transaction ID</>
              )}
            </button>
          </form>
        </div>
      )}

      {/* instant downloads — unlocked the moment payment is verified */}
      {paid && <DownloadsCard order={order} products={products} className="mt-5" />}

      {/* order summary */}
      {order && (
        <div className="frame-card mt-5 p-5 sm:p-6">
          <h2 className="font-display mb-3 text-[16.5px] font-bold">Order summary</h2>
          <div className="space-y-2.5 text-[13.5px]">
            {order.items?.map((it, i) => (
              <div key={i} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">{it.title} ×{it.qty}</span>
                <span className="tabular-nums text-muted-foreground">{formatMoney(it.price * it.qty, store.currencySymbol)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-[var(--frame-outline)] pt-2.5 font-bold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(order.total, store.currencySymbol)}</span>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/dashboard" onClick={() => playSfx("select")} className="btn-cta">
          Go to dashboard <i className="bi-arrow-right text-[13px]" aria-hidden />
        </Link>
        <Link href="/product" onClick={() => playSfx("select")} className="btn-frame">
          Continue shopping
        </Link>
      </div>
    </main>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="grid place-items-center py-24">
          <span className="size-8 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
        </div>
      }
    >
      <SuccessInner />
    </Suspense>
  );
}
