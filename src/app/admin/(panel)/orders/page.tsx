"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Admin order queue — reference-style workspace:
 * - queue tabs: UPI/TrxID waiting review · in-progress · delivered · all
 * - order panel: verify payment (gateway + manual approve), request a new
 *   transaction ID, cancel, progress meter + note, file requests, files
 * - webhook sync for Online Payment events
 */

import { useEffect, useMemo, useState } from "react";
import { useOrders, useStoreSettings, useCoupons, useSyncedState, formatMoney, formatDate, dbSet, dbUpdate, dbRemove, dbPush, pushOrderEvent, pushNotification, statusMeta } from "@/lib/db";
import { verifyOrderPayment } from "@/lib/gateway";
import { confirmAction } from "@/components/ui/alert-dialog";
import type { Order, OrderStatus } from "@/lib/types";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

const STATUSES: OrderStatus[] = ["pending", "on-hold", "processing", "completed", "cancelled", "refunded"];

type QueueTab = "awaiting" | "active" | "delivered" | "all";

const TABS: { id: QueueTab; label: string; test: (o: Order) => boolean }[] = [
  { id: "awaiting", label: "Waiting review", test: (o) => o.status === "pending" || (o.status === "on-hold" && !!o.payment?.transactionId) || (o.payment?.method === "online-payment" && o.payment?.status === "pending" && !!o.payment?.ppId) },
  { id: "active", label: "Confirmed & in-progress", test: (o) => o.status === "processing" || (o.status === "on-hold" && !o.payment?.transactionId) },
  { id: "delivered", label: "Delivered", test: (o) => o.status === "completed" },
  { id: "all", label: "All orders", test: () => true },
];

export default function AdminOrdersPage() {
  const ordersMap = useOrders();
  const store = useStoreSettings();
  const [tab, setTab] = useState<QueueTab>("awaiting");
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");

  // order controls state
  const [progress, setProgress] = useState(0);
  const [progressNote, setProgressNote] = useState("");
  const [fileReqLabel, setFileReqLabel] = useState("");
  const [statusPick, setStatusPick] = useState<OrderStatus>("processing");

  const orders = useMemo(
    () => Object.values(ordersMap).map((o) => ({ ...o, id: o.id || "" })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    [ordersMap]
  );

  const selected = useMemo(
    () => orders.find((o) => o.id === selectedId) || null,
    [orders, selectedId]
  );

  // auto-select the first order of the queue
  useEffect(() => {
    if (!selectedId) {
      const t = TABS.find((x) => x.id === tab)!;
      const first = orders.find(t.test);
      if (first) setSelectedId(first.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // eslint-disable-next-line react-hooks/set-state-in-effect -- default selection when a tab empties
  }, [orders, tab]);

  // sync control state from selected order
  // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors the selected order into the edit form
  useEffect(() => {
    if (selected) {
      setProgress(selected.flow?.progress ?? (selected.status === "processing" ? 45 : selected.status === "completed" ? 100 : 10));
      setProgressNote(selected.flow?.progressNote || "");
      setStatusPick(selected.status);
    }
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabOrders = useMemo(() => {
    const t = TABS.find((x) => x.id === tab)!;
    let out = orders.filter(t.test);
    if (q.trim()) {
      const s = q.toLowerCase();
      out = out.filter(
        (o) =>
          (o.orderNumber || "").toLowerCase().includes(s) ||
          o.id.toLowerCase().includes(s) ||
          (o.userName || "").toLowerCase().includes(s) ||
          (o.userEmail || "").toLowerCase().includes(s) ||
          (o.payment?.transactionId || "").toLowerCase().includes(s)
      );
    }
    return out;
  }, [orders, tab, q]);

  const files = useMemo(
    () => Object.entries(selected?.flow?.files || {}).map(([k, v]) => ({ ...v, key: k })).sort((a, b) => (b.at || 0) - (a.at || 0)),
    [selected]
  );
  const requests = Object.values(selected?.flow?.fileRequests || {});

  const setMsgFlash = (text: string, ok = true) => {
    setMsg(text);
    playSfx(ok ? "success" : "error");
    setTimeout(() => setMsg(""), 5000);
  };

  /** verify an Online Payment order through the gateway */
  const verifyGateway = async (o: Order) => {
    setBusy("verify");
    try {
      const data = await verifyOrderPayment(o.id, true);
      if (data.completed) {
        await dbUpdate(`orders/${o.id}`, {
          status: "processing",
          updatedAt: Date.now(),
          "payment/status": "completed",
          "payment/paidAt": Date.now(),
          "payment/transactionId": data.transaction_id || o.payment?.transactionId || "",
        });
        await pushOrderEvent(o.id, "Payment verified", `Gateway verification passed${data.transaction_id ? ` (Txn ${data.transaction_id})` : ""}.`, "admin");
        if (o.userId) await pushNotification(o.userId, { title: `Payment verified — ${o.orderNumber}`, body: "Your order is now in progress.", href: `/dashboard/order/?id=${o.id}`, tone: "green" });
        setMsgFlash("Payment verified — order moved to In progress.");
      } else {
        setMsgFlash(data.message || `Gateway says: ${data.status || "not completed"}`, false);
      }
    } catch (err) {
      setMsgFlash(`Verification failed: ${(err as Error).message}`, false);
    } finally {
      setBusy("");
    }
  };

  /** approve a manual (TrxID) payment */
  const approveManual = async (o: Order) => {
    setBusy("approve");
    try {
      await dbUpdate(`orders/${o.id}`, {
        status: "processing",
        updatedAt: Date.now(),
        "payment/status": "completed",
        "payment/verifiedAt": Date.now(),
        "payment/paidAt": Date.now(),
      });
      await pushOrderEvent(o.id, "Payment verified", `Manual transaction ${o.payment?.transactionId || ""} approved (${o.payment?.channelLabel || "manual"}).`, "admin");
      if (o.userId) await pushNotification(o.userId, { title: `Payment verified — ${o.orderNumber}`, body: "Your order is now in progress.", href: `/dashboard/order/?id=${o.id}`, tone: "green" });
      setMsgFlash("Manual payment approved — order moved to In progress.");
    } finally {
      setBusy("");
    }
  };

  /** ask the customer for a new/valid transaction reference */
  const requestNewTrx = async (o: Order) => {
    const note = prompt("Reason shown to the customer (e.g. UTR not found — please check and re-submit):");
    if (note === null) return;
    setBusy("request");
    try {
      await dbUpdate(`orders/${o.id}`, {
        status: "on-hold",
        updatedAt: Date.now(),
        "payment/status": "failed",
        "flow/channelLabel": o.payment?.channelLabel || "",
      });
      await pushOrderEvent(o.id, "Payment needs attention", note || "Transaction reference rejected — please re-submit.", "admin");
      if (o.userId) await pushNotification(o.userId, { title: `Payment needs attention — ${o.orderNumber}`, body: note || "Please re-submit your transaction ID.", href: `/dashboard/order/?id=${o.id}`, tone: "amber" });
      setMsgFlash("Order sent back to the customer for a new transaction ID.");
    } finally {
      setBusy("");
    }
  };

  const cancelOrder = async (o: Order) => {
    const ok = await confirmAction({
      title: `Cancel order ${o.orderNumber || o.id}?`,
      description: "The order is marked cancelled and the customer is notified. This cannot be undone.",
      confirmLabel: "Cancel order",
      cancelLabel: "Keep order",
      tone: "danger",
      icon: "bi-x-circle",
    });
    if (!ok) return;
    setBusy("cancel");
    try {
      await dbUpdate(`orders/${o.id}`, { status: "cancelled", updatedAt: Date.now() });
      await pushOrderEvent(o.id, "Cancelled", "Order cancelled by admin.", "admin");
      if (o.userId) await pushNotification(o.userId, { title: `Order cancelled — ${o.orderNumber}`, body: "Your order was cancelled. Contact support for details.", href: `/dashboard/order/?id=${o.id}` });
      setMsgFlash("Order cancelled.");
    } finally {
      setBusy("");
    }
  };

  const saveProgress = async () => {
    if (!selected) return;
    setBusy("progress");
    try {
      await dbUpdate(`orders/${selected.id}`, {
        "flow/progress": Math.min(100, Math.max(0, Number(progress) || 0)),
        "flow/progressNote": progressNote,
        updatedAt: Date.now(),
      });
      if (selected.userId) await pushNotification(selected.userId, { title: `Progress update — ${selected.orderNumber}`, body: progressNote || `${progress}% complete`, href: `/dashboard/order/?id=${selected.id}` });
      setMsgFlash("Progress saved.");
    } finally {
      setBusy("");
    }
  };

  const applyStatus = async () => {
    if (!selected) return;
    setBusy("status");
    try {
      const wasCompleted = selected.status === "completed";
      await dbUpdate(`orders/${selected.id}`, { status: statusPick, updatedAt: Date.now() });
      await pushOrderEvent(selected.id, statusMeta(statusPick).label, `Status updated by admin.`, "admin");
      if (!wasCompleted && statusPick === "completed" && selected.userId) {
        await pushNotification(selected.userId, { title: `Order completed — ${selected.orderNumber}`, body: "Delivery files are ready in your order.", href: `/dashboard/order/?id=${selected.id}`, tone: "green" });
      }
      setMsgFlash("Order status updated.");
    } finally {
      setBusy("");
    }
  };

  const addFileRequest = async () => {
    if (!selected || !fileReqLabel.trim()) return;
    setBusy("filereq");
    try {
      const key = await dbPush(`orders/${selected.id}/flow/fileRequests`, {
        label: fileReqLabel.trim(),
        note: "",
        createdAt: Date.now(),
      });
      await dbUpdate(`orders/${selected.id}/flow/fileRequests/${key}`, { id: key });
      await pushOrderEvent(selected.id, "File requested", `Admin requested: ${fileReqLabel.trim()}`, "admin");
      if (selected.userId) await pushNotification(selected.userId, { title: `File requested — ${selected.orderNumber}`, body: fileReqLabel.trim(), href: `/dashboard/order/?id=${selected.id}` });
      setFileReqLabel("");
      setMsgFlash("File request sent to the customer.");
    } finally {
      setBusy("");
    }
  };

  /** apply pending paymentEvents (from the webhook) to their orders */
  const syncPaymentEvents = async () => {
    setSyncing(true);
    setSyncMsg("");
    try {
      const res = await fetch("https://md-mubarok-hossain-default-rtdb.firebaseio.com/paymentEvents.json");
      const events = (await res.json()) || {};
      let applied = 0;
      for (const [eventId, evRaw] of Object.entries(events)) {
        const ev = evRaw as { ppId: string; status: string; amount: number; transactionId?: string; applied?: boolean };
        if (ev.applied || ev.status !== "completed") continue;
        const match = Object.values(ordersMap).find((o) => o.payment?.ppId && o.payment.ppId === ev.ppId);
        if (match) {
          const amountOk = !ev.amount || Math.abs(ev.amount - (match.total || 0)) < 0.01;
          if (amountOk) {
            await dbUpdate(`orders/${match.id}`, {
              status: "processing",
              updatedAt: Date.now(),
              "payment/status": "completed",
              "payment/paidAt": Date.now(),
              "payment/transactionId": ev.transactionId || "",
            });
            await pushOrderEvent(match.id, "Payment verified", "Verified via Online Payment webhook.", "system");
            await dbSet(`paymentEvents/${eventId}/applied`, true);
            applied++;
          }
        }
      }
      setSyncMsg(applied ? `${applied} payment event(s) applied — orders updated.` : "No new completed payment events to apply.");
    } catch (err) {
      setSyncMsg(`Sync failed: ${(err as Error).message}`);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Order queue</p>
          <h1 className="font-display text-xl font-bold sm:text-2xl">Orders</h1>
          <p className="text-[13px] text-muted-foreground">
            Verify payments, update progress and deliver — everything in one queue.
          </p>
        </div>
        <button type="button" onClick={syncPaymentEvents} disabled={syncing} className="btn-frame small">
          <i className={cn("bi-arrow-repeat", syncing && "animate-spin")} aria-hidden /> Sync webhooks
        </button>
      </div>
      {syncMsg && <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5 text-[13px] text-emerald-400">{syncMsg}</p>}
      {msg && <p className="rounded-xl border border-[color-mix(in_srgb,var(--signal)_35%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] p-2.5 text-[13px] text-[var(--signal)]">{msg}</p>}

      {/* queue tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => {
          const count = orders.filter(t.test).length;
          return (
            <button
              key={t.id}
              type="button"
              className="pill-tab"
              data-active={tab === t.id}
              onClick={() => { playSfx("swipe"); setTab(t.id); setSelectedId(null); }}
            >
              {t.label}
              <span className="ml-1 rounded-full bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)] px-1.5 text-[10.5px] font-bold tabular-nums">{count}</span>
            </button>
          );
        })}
        <div className="field-icon !min-h-[38px] ms-auto w-full max-w-xs">
          <span className="fi-glyph"><i className="bi-search" aria-hidden /></span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search orders, email or TrxID…" />
        </div>
      </div>

      {/* workspace: queue + detail */}
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        {/* queue list */}
        <div className="frame-card overflow-hidden">
          <div className="max-h-[70vh] overflow-y-auto">
            {tabOrders.length === 0 ? (
              <p className="p-10 text-center text-[13px] text-muted-foreground">Orders matching your filter or search will appear here.</p>
            ) : (
              tabOrders.map((o) => {
                const meta = statusMeta(o.status);
                const trxWaiting = o.status === "on-hold" && !!o.payment?.transactionId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => { playSfx("swipe"); setSelectedId(o.id); }}
                    className={cn(
                      "flex w-full flex-col gap-1.5 border-b border-[var(--frame-outline)] p-3.5 text-left transition-colors last:border-0",
                      selectedId === o.id ? "bg-accent/70" : "hover:bg-accent/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] text-muted-foreground">{o.orderNumber || o.id.slice(0, 8)}</span>
                      <span className="status-pill !py-0.5 !text-[10.5px]" data-tone={meta.tone}><i className={meta.icon} aria-hidden /> {meta.label}</span>
                    </div>
                    <p className="truncate text-[13.5px] font-semibold">{o.userName || o.userEmail}</p>
                    <p className="truncate text-[11.5px] text-muted-foreground">
                      {o.items?.[0]?.title || "Order"} · {formatDate(o.createdAt)} · {formatMoney(o.total, store.currencySymbol)}
                    </p>
                    {(o.payment?.transactionId || o.payment?.ppId) && (
                      <p className="truncate text-[11px] text-muted-foreground">
                        <i className="bi-receipt me-1" aria-hidden />
                        {o.payment?.method === "manual"
                          ? `TrxID ${o.payment?.transactionId} (${o.payment?.channelLabel || "manual"})`
                          : `Online Payment · ${o.payment?.ppId?.slice(0, 14)}…`}
                        {trxWaiting && <strong className="ms-1 text-[var(--gold)]">· awaiting review</strong>}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* detail */}
        <div className="min-w-0">
          {!selected ? (
            <div className="frame-card grid h-64 place-items-center text-[13.5px] text-muted-foreground">Select an order from the queue to review its details.</div>
          ) : (
            <div className="space-y-4">
              {/* detail card */}
              <div className="frame-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow">{selected.orderNumber || selected.id}</p>
                    <h2 className="font-display mt-1 text-lg font-bold">{selected.userName}</h2>
                    <p className="text-[12.5px] text-muted-foreground">{selected.userEmail} · {selected.phone || "no phone"}</p>
                    {selected.notes ? <p className="mt-2 max-w-md rounded-xl bg-accent/60 p-2.5 text-[12.5px] text-muted-foreground">Notes: {selected.notes}</p> : null}
                  </div>
                  <div className="text-right">
                    <span className="status-pill" data-tone={statusMeta(selected.status).tone}><i className={statusMeta(selected.status).icon} aria-hidden /> {statusMeta(selected.status).label}</span>
                    <p className="price-big mt-1.5">{formatMoney(selected.total, store.currencySymbol)}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {selected.payment?.method === "manual" ? "Manual transfer" : "Online Payment"}
                      {selected.payment?.channelLabel ? ` · ${selected.payment.channelLabel}` : ""}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-[13px]">
                  {selected.items?.map((it, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 border-b border-[var(--frame-outline)] pb-1.5 last:border-0">
                      <span className="min-w-0 truncate">{it.title} ×{it.qty}</span>
                      <span className="tabular-nums text-muted-foreground">{formatMoney(it.price * it.qty, store.currencySymbol)}</span>
                    </div>
                  ))}
                </div>

                {selected.couponCode ? (
                  <p className="mt-2 text-[12px] text-muted-foreground">Coupon: <strong>{selected.couponCode}</strong> · discount {formatMoney(selected.discount, store.currencySymbol)}</p>
                ) : null}

                {/* payment refs */}
                <div className="mt-3 grid gap-2 rounded-2xl border border-[var(--frame-outline)] bg-[var(--background)] p-3.5 text-[12.5px] sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Transaction</p>
                    <p className="break-all font-mono">{selected.payment?.transactionId || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Gateway ref</p>
                    <p className="break-all font-mono">{selected.payment?.ppId || "—"}</p>
                  </div>
                </div>

                {/* actions */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {selected.payment?.method === "online-payment" && selected.payment?.ppId && selected.payment?.status !== "completed" ? (
                    <button type="button" className="btn-cta small justify-center" onClick={() => verifyGateway(selected)} disabled={!!busy}>
                      <i className="bi-patch-check" aria-hidden /> Verify payment (gateway)
                    </button>
                  ) : null}
                  {selected.payment?.method === "manual" && selected.payment?.transactionId && selected.payment?.status !== "completed" ? (
                    <button type="button" className="btn-cta small justify-center" onClick={() => approveManual(selected)} disabled={!!busy}>
                      <i className="bi-patch-check" aria-hidden /> Approve Paid
                    </button>
                  ) : null}
                  {selected.payment?.transactionId && selected.status !== "completed" ? (
                    <button type="button" className="btn-frame small" onClick={() => requestNewTrx(selected)} disabled={!!busy}>
                      <i className="bi-arrow-counterclockwise" aria-hidden /> Request new TrxID
                    </button>
                  ) : null}
                  {selected.status !== "cancelled" && selected.status !== "completed" ? (
                    <button type="button" className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]" onClick={() => cancelOrder(selected)} disabled={!!busy}>
                      <i className="bi-x-circle" aria-hidden /> Cancel order
                    </button>
                  ) : null}
                </div>
              </div>

              {/* progress + status controls */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="frame-card p-5">
                  <h3 className="font-display mb-3 text-[15.5px] font-bold">Progress</h3>
                  <div className="progress-track mb-3">
                    <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, Number(progress) || 0))}%` }} />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={progress}
                      onChange={(e) => setProgress(Number(e.target.value))}
                      className="flex-1 accent-[var(--signal)]"
                    />
                    <span className="w-12 text-center text-[13px] font-bold tabular-nums">{progress}%</span>
                  </div>
                  <div className="field-icon mt-3 !min-h-[40px]">
                    <span className="fi-glyph"><i className="bi-chat-left-dots" aria-hidden /></span>
                    <input value={progressNote} onChange={(e) => setProgressNote(e.target.value)} placeholder="Progress note shown to the customer…" />
                  </div>
                  <button type="button" className="btn-cta small mt-3 w-full justify-center" onClick={saveProgress} disabled={!!busy}>
                    Save progress
                  </button>
                </div>

                <div className="frame-card p-5">
                  <h3 className="font-display mb-3 text-[15.5px] font-bold">Status</h3>
                  <select
                    value={statusPick}
                    onChange={(e) => setStatusPick(e.target.value as OrderStatus)}
                    className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2.5 text-[13.5px] outline-none"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{statusMeta(s).label}</option>
                    ))}
                  </select>
                  <button type="button" className="btn-frame mt-3 w-full justify-center" onClick={applyStatus} disabled={!!busy}>
                    Update order status
                  </button>

                  <h3 className="font-display mb-2 mt-5 text-[15.5px] font-bold">Request a file</h3>
                  <div className="flex gap-2">
                    <div className="field-icon flex-1 !min-h-[40px]">
                      <span className="fi-glyph"><i className="bi-file-earmark-arrow-up" aria-hidden /></span>
                      <input value={fileReqLabel} onChange={(e) => setFileReqLabel(e.target.value)} placeholder="e.g. Updated release bundle (.zip)" />
                    </div>
                    <button type="button" className="btn-frame small" onClick={addFileRequest} disabled={!!busy || !fileReqLabel.trim()}>
                      Send
                    </button>
                  </div>
                  {requests.length > 0 && (
                    <p className="mt-2 text-[12px] text-muted-foreground">
                      Pending requests: {requests.map((r) => r.label).join(", ")}
                    </p>
                  )}
                </div>
              </div>

              {/* files */}
              <div className="frame-card p-5">
                <h3 className="font-display mb-3 text-[15.5px] font-bold">Files</h3>
                {files.length === 0 ? (
                  <p className="text-[13px] text-muted-foreground">No files yet.</p>
                ) : (
                  <ul className="divide-y divide-[var(--frame-outline)]">
                    {files.map((f) => (
                      <li key={f.key} className="flex flex-wrap items-center gap-3 py-2.5 text-[13px]">
                        <i className={f.kind === "delivery" ? "bi-file-earmark-arrow-down text-emerald-400" : "bi-file-earmark-arrow-up text-[var(--signal)]"} aria-hidden />
                        <a href={f.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-semibold underline-offset-2 hover:underline">{f.name}</a>
                        <span className="text-[11px] text-muted-foreground">{f.kind === "delivery" ? "Delivery" : "Customer upload"} · {formatDate(f.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* timeline */}
              <div className="frame-card p-5">
                <h3 className="font-display mb-3 text-[15.5px] font-bold">Timeline</h3>
                <ol className="relative space-y-3 ps-6" style={{ borderLeft: "1px solid var(--frame-outline)" }}>
                  {Object.entries(selected.flow?.events || {})
                    .map(([k, v]) => ({ ...v, key: k }))
                    .sort((a, b) => (a.at || 0) - (b.at || 0))
                    .map((ev) => (
                      <li key={ev.key} className="relative text-[13px]">
                        <span className="absolute -left-[31px] top-0.5 grid size-6 place-items-center rounded-full border border-[var(--frame-outline)] bg-[var(--background)] text-[11px]">
                          <i className={statusMeta(ev.status)?.icon || "bi-activity"} aria-hidden />
                        </span>
                        <p className="font-semibold">{ev.status}</p>
                        {ev.note ? <p className="text-muted-foreground">{ev.note}</p> : null}
                        <p className="text-[11px] text-muted-foreground">{formatDate(ev.at)} · {ev.by || "system"}</p>
                      </li>
                    ))}
                </ol>
              </div>

              {/* danger */}
              <div className="flex justify-end">
                <button
                  type="button"
                  className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
                  onClick={async () => {
                    const ok = await confirmAction({
                      title: `Delete order ${selected.orderNumber || selected.id}?`,
                      description: "The order and its timeline are permanently removed from the database. This cannot be undone.",
                      confirmLabel: "Delete order",
                      tone: "danger",
                      icon: "bi-trash3",
                    });
                    if (!ok) return;
                    await dbRemove(`orders/${selected.id}`);
                    setSelectedId(null);
                  }}
                >
                  <i className="bi-trash3" aria-hidden /> Delete order
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
