"use client";

/**
 * Order detail — the reference-style order hub:
 * status hero with progress meter, payment panel (Online Payment recheck /
 * manual TrxID), file uploads (GitHub-backed), admin file requests,
 * delivery downloads and the full activity timeline.
 */

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import {
  useStoreSettings,
  usePaymentSettings,
  statusMeta,
  formatMoney,
  formatDate,
  dbGet,
  dbUpdate,
  dbPush,
  pushOrderEvent,
  pushNotification as notify,
} from "@/lib/db";
import { verifyOrderPayment, uploadMediaFile, retryOrderPayment } from "@/lib/gateway";
import { DownloadsCard } from "@/components/shop/downloads-card";
import { useProducts } from "@/lib/db";
import { playSfx } from "@/lib/sfx";
import { confirmAction } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { Order, OrderStatus } from "@/lib/types";

const STEPS = [
  { key: "placed", label: "Order placed", icon: "bi-receipt", when: () => true },
  { key: "paid", label: "Payment verified", icon: "bi-patch-check" },
  { key: "progress", label: "In progress", icon: "bi-arrow-repeat" },
  { key: "done", label: "Completed", icon: "bi-check2-circle" },
];

export default function OrderDetailPage() {
  return (
    <Suspense>
      <OrderDetailInner />
    </Suspense>
  );
}

function OrderDetailInner() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  const auth = useAuth();
  const store = useStoreSettings();
  const pay = usePaymentSettings();
  const { products } = useProducts();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  // manual resubmit
  const [trx, setTrx] = useState("");
  const [channel, setChannel] = useState("");

  // file upload
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const channels = (pay.manual.channels || []).filter((c) => c.enabled !== false);

  const load = async () => {
    const o = await dbGet<Order>(`orders/${id}`);
    setOrder(o);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const events = useMemo(() => {
    const evs = Object.entries(order?.flow?.events || {}).map(([k, v]) => ({ ...v, key: k }));
    return evs.sort((a, b) => (a.at || 0) - (b.at || 0));
  }, [order]);

  const files = useMemo(() => {
    const fl = Object.entries(order?.flow?.files || {}).map(([k, v]) => ({ ...v, key: k }));
    return fl.sort((a, b) => (b.at || 0) - (a.at || 0));
  }, [order]);

  const requests = Object.values(order?.flow?.fileRequests || {});

  if (loading) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <span className="size-9 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="frame-card p-10 text-center">
        <h1 className="font-display text-xl font-bold">Order unavailable</h1>
        <p className="mt-2 text-[13px] text-muted-foreground">This order does not exist or was removed.</p>
        <Link href="/dashboard/orders" className="btn-frame mt-4 inline-flex">Back to my orders</Link>
      </div>
    );
  }

  const meta = statusMeta(order.status);
  const pct = order.flow?.progress ?? (order.status === "processing" ? 45 : order.status === "completed" ? 100 : order.status === "pending" ? 12 : 8);
  const paid = order.payment?.status === "completed" || order.status === "processing" || order.status === "completed";
  const canPay = order.status === "pending" || order.payment?.status === "unpaid";
  const stepDone = (k: string) => {
    if (k === "placed") return true;
    if (k === "paid") return paid;
    if (k === "progress") return order.status === "processing" || order.status === "completed";
    if (k === "done") return order.status === "completed";
    return false;
  };

  const payNow = async () => {
    setBusy("pay");
    setMsg("");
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
        playSfx("select");
        window.location.href = r.checkoutUrl;
        return;
      }
      setMsg(r.error || "Could not start the payment. Please try again.");
      playSfx("error");
    } finally {
      setBusy("");
    }
  };

  const recheckPayment = async () => {
    setBusy("verify");
    setMsg("");
    try {
      const r = await verifyOrderPayment(order.id, true);
      if (r.completed) {
        setMsg("Payment verified! Your order is now in progress.");
        playSfx("success");
        await pushOrderEvent(order.id, "Payment verified", "Verified via Online Payment gateway.", "system");
        if (order.userId) await notify(order.userId, { title: `Payment verified — ${order.orderNumber}`, body: "Your order is now in progress.", href: `/dashboard/order/?id=${order.id}`, tone: "green" });
      } else {
        setMsg(r.message || `Status: ${r.status}. Try again shortly or contact support.`);
        playSfx("error");
      }
      await load();
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy("");
    }
  };

  const resubmitTrx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trx.trim() || trx.trim().length < 4) return setMsg("Enter a valid transaction ID.");
    setBusy("trx");
    try {
      const ch = channels.find((c) => c.id === channel) || channels[0];
      await dbUpdate(`orders/${id}`, {
        status: "on-hold" as OrderStatus,
        "payment/status": "pending",
        "payment/transactionId": trx.trim(),
        "payment/channelLabel": ch?.name || "",
        "payment/submittedAt": Date.now(),
      });
      await pushOrderEvent(id, "Verifying payment", `Transaction ID ${trx.trim()} submitted (${ch?.name}).`, "customer");
      setMsg("Transaction ID submitted — verification usually completes within a few hours.");
      setTrx("");
      playSfx("success");
      await load();
    } catch (err) {
      setMsg((err as Error).message);
      playSfx("error");
    } finally {
      setBusy("");
    }
  };

  const cancelOrder = async () => {
    if (!(await confirmAction({
      title: "Cancel this order?",
      description: "The order is cancelled permanently and cannot be restored.",
      confirmLabel: "Cancel order",
      cancelLabel: "Keep order",
      tone: "danger",
      icon: "bi-x-circle",
    }))) return;
    setBusy("cancel");
    try {
      await dbUpdate(`orders/${id}`, { status: "cancelled" as OrderStatus });
      await pushOrderEvent(id, "Cancelled", "Cancelled by customer.", "customer");
      playSfx("pop");
      await load();
    } finally {
      setBusy("");
    }
  };

  const uploadFile = async () => {
    if (!file) return;
    setUploading(true);
    setMsg("");
    try {
      const res = await uploadMediaFile(file, `orders/${id}`);
      if (!res.ok || !res.url) throw new Error(res.error || "Upload failed");
      await dbPush(`orders/${id}/flow/files`, {
        name: file.name,
        url: res.url,
        size: file.size,
        kind: "upload",
        at: Date.now(),
        by: "customer",
      });
      await pushOrderEvent(id, "File uploaded", `${file.name} shared for this order.`, "customer");
      if (order.userId) await notify(order.userId, { title: `File uploaded — ${order.orderNumber}`, body: file.name, href: `/dashboard/order/?id=${order.id}` });
      setFile(null);
      playSfx("success");
      await load();
    } catch (err) {
      setMsg((err as Error).message || "Upload failed. The site owner must configure the GitHub media credential in Admin → Credentials.");
      playSfx("error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Link href="/dashboard/orders" onClick={() => playSfx("select")} className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground hover:text-foreground">
        <i className="bi-arrow-left" aria-hidden /> Back to my orders
      </Link>

      {/* status hero */}
      <div className="frame-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Order <span className="font-mono">{order.orderNumber || order.id.slice(0, 8).toUpperCase()}</span></p>
            <h1 className="font-display mt-1 text-xl font-bold sm:text-2xl">
              {order.items?.[0]?.title || "Order"}{order.items && order.items.length > 1 ? ` +${order.items.length - 1} more` : ""}
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <i className={meta.icon} aria-hidden /> {meta.blurb}
            </p>
          </div>
          <div className="text-right">
            <span className="status-pill" data-tone={meta.tone}><i className={meta.icon} aria-hidden /> {meta.label}</span>
            <p className="price-big mt-1.5">{formatMoney(order.total, store.currencySymbol)}</p>
            <p className="text-[11px] text-muted-foreground">{formatDate(order.createdAt)}</p>
          </div>
        </div>

        {/* progress meter */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-[11.5px] text-muted-foreground">
            <span>Order progress</span>
            <span className="tabular-nums font-semibold text-foreground">{pct}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(6, pct))}%` }} />
          </div>
          {order.flow?.progressNote ? (
            <p className="mt-1.5 text-[12px] text-muted-foreground">{order.flow.progressNote}</p>
          ) : null}
        </div>

        {/* step chips */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          {STEPS.map((s) => (
            <div key={s.key} className="flex flex-col items-center gap-1.5 text-center">
              <span className={cn("tl-dot", stepDone(s.key) && "bi-check")} data-done={stepDone(s.key)}>
                <i className={s.icon} aria-hidden />
              </span>
              <span className={cn("text-[10.5px] leading-tight", stepDone(s.key) ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {msg && (
        <p className={cn(
          "rounded-xl border p-3 text-[13px]",
          msg.toLowerCase().includes("verified") || msg.toLowerCase().includes("submitted")
            ? "border-emerald-500/30 bg-emerald-500/8 text-emerald-400"
            : "border-[color-mix(in_srgb,var(--signal)_40%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] text-[var(--signal)]"
        )}>
          {msg}
        </p>
      )}

      {/* payment panel */}
      {canPay && (
        <div className="frame-card p-5">
          <h2 className="font-display mb-1 text-[16px] font-bold">Complete payment</h2>
          {order.payment?.method === "manual" ? (
            <>
              <p className="mb-3 text-[12.5px] text-muted-foreground">
                Pay {formatMoney(order.total, store.currencySymbol)} to any channel below, then submit the transaction ID.
                {order.payment?.channelLabel ? ` (Selected: ${order.payment.channelLabel})` : ""}
              </p>
              <div className="mb-4 grid gap-2 sm:grid-cols-3">
                {channels.map((c) => (
                  <div key={c.id} className={cn("rounded-2xl border p-3", channel === c.id ? "border-[color-mix(in_srgb,var(--signal)_55%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)]" : "border-[var(--frame-outline)]")}>
                    <p className="flex items-center gap-1.5 text-[13px] font-bold"><i className="bi-phone" aria-hidden /> {c.name}</p>
                    <p className="mt-0.5 font-mono text-[12px] text-muted-foreground">{c.number}</p>
                    <button
                      type="button"
                      onClick={() => { playSfx("swipe"); setChannel(c.id); }}
                      className="mt-1.5 text-[11.5px] font-semibold text-[var(--signal)] hover:underline"
                    >
                      {channel === c.id ? "Selected" : "Use this channel"}
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={resubmitTrx} className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <div className="field-icon">
                  <span className="fi-glyph"><i className="bi-receipt" aria-hidden /></span>
                  <input
                    value={trx}
                    onChange={(e) => setTrx(e.target.value)}
                    placeholder="Transaction ID (TrxID)"
                    maxLength={40}
                    required
                  />
                </div>
                <button type="submit" className="btn-cta justify-center" disabled={busy === "trx"}>
                  {busy === "trx" ? "Submitting…" : "Submit"}
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="mb-3 text-[12.5px] text-muted-foreground">
                {order.payment?.checkoutUrl
                  ? "You started the Online Payment checkout. Resume it below — verification is automatic after payment."
                  : "Pay securely with the Online Payment hosted checkout."}
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={payNow} className="btn-cta justify-center" disabled={busy === "pay" || busy === "verify"}>
                  {busy === "pay" ? (
                    <>
                      <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
                      Starting…
                    </>
                  ) : (
                    <>
                      <i className="bi-credit-card-2-front" aria-hidden /> Pay now
                    </>
                  )}
                </button>
                {order.payment?.checkoutUrl ? (
                  <a href={order.payment.checkoutUrl} className="btn-frame justify-center" onClick={() => playSfx("select")}>
                    Resume previous checkout <i className="bi-arrow-up-right text-[13px]" aria-hidden />
                  </a>
                ) : null}
                <button type="button" onClick={recheckPayment} className="btn-frame justify-center" disabled={busy === "verify" || busy === "pay"}>
                  <i className="bi-arrow-clockwise" aria-hidden /> {busy === "verify" ? "Verifying…" : "I have paid — check status"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* delivery downloads — unlocked after payment verification */}
      {!canPay && <DownloadsCard order={order} products={products} />}

      {/* admin file requests */}
      {requests.length > 0 && (
        <div className="frame-card p-5">
          <h2 className="font-display mb-2 text-[16px] font-bold">Requested files</h2>
          <p className="mb-3 text-[12.5px] text-muted-foreground">The team requested these files for your order — upload them below.</p>
          <ul className="space-y-2 text-[13px]">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--gold)_40%,transparent)] bg-[color-mix(in_srgb,var(--gold)_7%,transparent)] px-3.5 py-2.5">
                <i className="bi-file-earmark-arrow-up text-[var(--gold)]" aria-hidden />
                <span className="font-semibold">{r.label}</span>
                {r.note ? <span className="text-muted-foreground">— {r.note}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* uploads + delivery */}
      <div className="frame-card p-5">
        <h2 className="font-display mb-2 text-[16px] font-bold">Files</h2>
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <input
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="hidden"
            id="order-file-input"
          />
          <label htmlFor="order-file-input" className="btn-frame small cursor-pointer">
            <i className="bi-paperclip" aria-hidden /> Choose file
          </label>
          {file ? <span className="text-[12.5px] text-muted-foreground">{file.name} ({Math.round((file.size || 0) / 1024)} KB)</span> : null}
          <button type="button" className="btn-cta small justify-center" onClick={uploadFile} disabled={!file || uploading}>
            {uploading ? "Uploading…" : "Upload"}
          </button>
        </div>
        {files.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">No files yet. Upload requirements, screenshots or assets — delivered files will also appear here.</p>
        ) : (
          <ul className="divide-y divide-[var(--frame-outline)]">
            {files.map((f) => (
              <li key={f.key} className="flex flex-wrap items-center gap-3 py-2.5">
                <i className={f.kind === "delivery" ? "bi-file-earmark-arrow-down text-emerald-400" : "bi-file-earmark-arrow-up text-[var(--signal)]"} aria-hidden />
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[13px] font-semibold underline-offset-2 hover:underline">
                  {f.name}
                </a>
                <span className="text-[11px] text-muted-foreground">
                  {f.kind === "delivery" ? "Delivery" : "Your upload"} · {formatDate(f.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* order summary + actions */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="frame-card p-5">
          <h2 className="font-display mb-3 text-[16px] font-bold">Order details</h2>
          <div className="space-y-2 text-[13px]">
            {order.items?.map((it, i) => (
              <div key={i} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">{it.title} ×{it.qty}</span>
                <span className="tabular-nums text-muted-foreground">{formatMoney(it.price * it.qty, store.currencySymbol)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-[var(--frame-outline)] pt-2 font-bold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(order.total, store.currencySymbol)}</span>
            </div>
          </div>
          {order.payment?.method === "manual" && order.payment?.transactionId ? (
            <p className="mt-3 rounded-xl bg-accent/60 px-3 py-2 text-[12px] text-muted-foreground">
              TrxID <strong className="font-mono text-foreground">{order.payment.transactionId}</strong>
              {order.payment.channelLabel ? ` · ${order.payment.channelLabel}` : ""}
            </p>
          ) : null}
        </div>

        <div className="frame-card p-5">
          <h2 className="font-display mb-3 text-[16px] font-bold">Actions</h2>
          <div className="flex flex-wrap gap-2">
            {canPay && order.payment?.method !== "manual" && (
              <button type="button" onClick={payNow} className="btn-cta small" disabled={busy === "pay" || busy === "verify"}>
                <i className="bi-credit-card-2-front" aria-hidden /> {busy === "pay" ? "Starting…" : "Pay now"}
              </button>
            )}
            {canPay && order.payment?.method !== "manual" && (
              <button type="button" onClick={recheckPayment} className="btn-frame small" disabled={busy === "verify" || busy === "pay"}>
                <i className="bi-arrow-clockwise" aria-hidden /> Verify payment
              </button>
            )}
            {canPay && (
              <button type="button" onClick={cancelOrder} className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]" disabled={busy === "cancel"}>
                <i className="bi-x-circle" aria-hidden /> Cancel order
              </button>
            )}
            <Link href="/contact?tab=contact" onClick={() => playSfx("select")} className="btn-frame small">
              <i className="bi-life-preserver" aria-hidden /> Get support
            </Link>
          </div>
        </div>
      </div>

      {/* timeline */}
      <div className="frame-card p-5">
        <h2 className="font-display mb-4 text-[16px] font-bold">Activity timeline</h2>
        <ol className="relative space-y-4 ps-6" style={{ borderLeft: "1px solid var(--frame-outline)" }}>
          <span className="absolute -left-[7px] top-1 size-3 rounded-full bg-[var(--signal)]" style={{ marginLeft: -3 }} aria-hidden />
          {events.length === 0 ? (
            <li className="text-[13px] text-muted-foreground">Order placed — updates appear here.</li>
          ) : (
            events.map((ev) => {
              const em = statusMeta(ev.status);
              return (
                <li key={ev.key} className="relative">
                  <span className="absolute -left-[31px] top-0.5 grid size-6 place-items-center rounded-full border border-[var(--frame-outline)] bg-[var(--background)] text-[11px]">
                    <i className={em?.icon || "bi-activity"} aria-hidden />
                  </span>
                  <p className="text-[13.5px] font-semibold">{ev.status}</p>
                  {ev.note ? <p className="text-[12.5px] text-muted-foreground">{ev.note}</p> : null}
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{formatDate(ev.at)} · {ev.by || "system"}</p>
                </li>
              );
            })
          )}
        </ol>
      </div>
    </div>
  );
}
