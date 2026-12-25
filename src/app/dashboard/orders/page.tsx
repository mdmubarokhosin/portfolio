"use client";

/**
 * My orders — searchable list with status filter chips, matching the
 * reference "Track your order" experience.
 */

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useMyOrders, useStoreSettings, useProducts, statusMeta, formatMoney, formatDate } from "@/lib/db";
import { orderDownloads } from "@/lib/downloads";
import { playSfx } from "@/lib/sfx";
import type { Order } from "@/lib/types";

const FILTERS = [
  { id: "active", label: "Active", test: (o: Order) => ["pending", "on-hold", "processing"].includes(o.status) },
  { id: "all", label: "All orders", test: () => true },
  { id: "pending", label: "Awaiting payment", test: (o: Order) => o.status === "pending" },
  { id: "processing", label: "In progress", test: (o: Order) => o.status === "processing" },
  { id: "completed", label: "Completed", test: (o: Order) => o.status === "completed" },
  { id: "cancelled", label: "Cancelled / Refunded", test: (o: Order) => ["cancelled", "refunded"].includes(o.status) },
];

function OrdersInner() {
  const auth = useAuth();
  const store = useStoreSettings();
  const { products } = useProducts();
  const orders = useMyOrders(auth.user?.uid);
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(params.get("status") || "active");

  const list = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter) || FILTERS[0];
    let out = orders.filter(f.test);
    if (q.trim()) {
      const s = q.toLowerCase();
      out = out.filter(
        (o) =>
          (o.orderNumber || o.id).toLowerCase().includes(s) ||
          (o.items || []).some((i) => i.title.toLowerCase().includes(s)) ||
          (o.payment?.transactionId || "").toLowerCase().includes(s) ||
          (o.payment?.ppId || "").toLowerCase().includes(s)
      );
    }
    return out;
  }, [orders, filter, q]);

  return (
    <div className="space-y-4">
      <div className="frame-card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="pill-tab !py-1.5 !text-[12.5px]"
              data-active={filter === f.id}
              onClick={() => { playSfx("swipe"); setFilter(f.id); }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="field-icon !min-h-[40px]">
          <span className="fi-glyph"><i className="bi-search" aria-hidden /></span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search app, service or transaction ID…" />
        </div>
      </div>

      {list.length === 0 ? (
        <div className="frame-card p-10 text-center">
          <p className="text-[14px] font-semibold">No matching orders</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Orders you place will appear here with real-time status updates.
          </p>
          <div className="mt-4 flex justify-center gap-2.5">
            <Link href="/service" onClick={() => playSfx("select")} className="btn-cta small">Book a service</Link>
            <Link href="/product" onClick={() => playSfx("select")} className="btn-frame small">Shop products</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((o) => {
            const meta = statusMeta(o.status);
            const unpaid = o.status === "pending" || o.payment?.status === "unpaid";
            const hasFiles = orderDownloads(o, products).length > 0;
            return (
              <Link
                key={o.id}
                href={`/dashboard/order/?id=${o.id}`}
                onClick={() => playSfx("select")}
                className="frame-card flex flex-wrap items-center gap-3 p-4 transition-transform hover:-translate-y-0.5"
              >
                <span
                  className="grid size-11 shrink-0 place-items-center rounded-2xl text-[17px] text-white"
                  style={{ background: "linear-gradient(var(--cta-top), var(--cta-bottom))" }}
                >
                  <i className={(o.items?.[0]?.type === "service" ? "bi-briefcase" : "bi-box-seam")} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[14px] font-semibold">{o.items?.[0]?.title || "Order"}{o.items && o.items.length > 1 ? ` +${o.items.length - 1}` : ""}</p>
                    <span className="status-pill" data-tone={meta.tone}><i className={meta.icon} aria-hidden /> {meta.label}</span>
                    {hasFiles && (
                      <span className="badge-green !py-0.5 !text-[10px]">
                        <i className="bi-download" aria-hidden /> Files ready
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                    <span className="font-mono">{o.orderNumber || o.id.slice(0, 8)}</span> · {formatDate(o.createdAt)}
                    {o.payment?.transactionId ? ` · TrxID ${o.payment.transactionId}` : ""}
                    {o.payment?.ppId ? ` · Online Payment` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[14.5px] font-bold tabular-nums">{formatMoney(o.total, store.currencySymbol)}</p>
                  {unpaid ? (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--signal)]">
                      Complete payment <i className="bi-arrow-right text-[10px]" aria-hidden />
                    </span>
                  ) : hasFiles ? (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-bold text-emerald-400">
                      <i className="bi-download text-[10px]" aria-hidden /> Download files
                    </span>
                  ) : (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11.5px] text-muted-foreground">
                      View details <i className="bi-arrow-right text-[10px]" aria-hidden />
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DashboardOrdersPage() {
  return (
    <Suspense>
      <OrdersInner />
    </Suspense>
  );
}
