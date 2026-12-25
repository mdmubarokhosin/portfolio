"use client";

/**
 * Dashboard overview — stats cards, active order progress cards,
 * recent notifications and quick actions.
 */

import Link from "next/link";
import { useMemo } from "react";
import {
  useAuth,
} from "@/lib/auth";
import {
  useMyOrders,
  useStoreSettings,
  useNotifications,
  useProducts,
  statusMeta,
  formatMoney,
  formatDate,
} from "@/lib/db";
import { collectDownloads } from "@/lib/downloads";
import { playSfx } from "@/lib/sfx";

export default function DashboardOverview() {
  const auth = useAuth();
  const store = useStoreSettings();
  const { products } = useProducts();
  const orders = useMyOrders(auth.user?.uid);
  const notifications = useNotifications(auth.user?.uid);
  const downloadCount = useMemo(() => collectDownloads(orders, products).length, [orders, products]);

  const stats = useMemo(() => {
    const active = orders.filter((o) => o.status === "processing" || o.status === "pending" || o.status === "on-hold").length;
    const done = orders.filter((o) => o.status === "completed").length;
    const spent = orders
      .filter((o) => o.status === "completed" || o.status === "processing")
      .reduce((s, o) => s + (o.total || 0), 0);
    const awaiting = orders.filter((o) => o.status === "pending" || o.payment?.status === "unpaid").length;
    return { active, done, spent, awaiting };
  }, [orders]);

  const activeOrders = orders
    .filter((o) => o.status === "processing" || o.status === "pending" || o.status === "on-hold")
    .slice(0, 4);

  return (
    <div className="space-y-5">
      {/* stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Active orders", value: stats.active, icon: "bi-arrow-repeat", href: "/dashboard/orders" },
          { label: "My files", value: downloadCount, icon: "bi-download", href: "/dashboard/downloads" },
          { label: "Awaiting payment", value: stats.awaiting, icon: "bi-hourglass-split", href: "/dashboard/orders?status=pending" },
          { label: "Completed", value: stats.done, icon: "bi-check2-circle", href: "/dashboard/orders?status=completed" },
          { label: "Total paid", value: formatMoney(stats.spent, store.currencySymbol), icon: "bi-wallet2", href: "/dashboard/orders" },
        ].map((s) => (
          <Link
            key={s.label}
            href={s.href}
            onClick={() => playSfx("select")}
            className="frame-card group p-4 transition-transform hover:-translate-y-0.5"
          >
            <span className="grid size-9 place-items-center rounded-xl border border-[var(--frame-outline)] bg-accent/60 text-[15px] text-[var(--signal)]">
              <i className={s.icon} aria-hidden />
            </span>
            <p className="mt-3 font-display text-[1.5rem] font-extrabold leading-none tabular-nums">{s.value}</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* active orders with progress */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[16.5px] font-bold">Active orders</h2>
          <Link href="/dashboard/orders" onClick={() => playSfx("select")} className="text-[12.5px] font-semibold text-muted-foreground hover:text-foreground">
            View all <i className="bi-arrow-right text-[11px]" aria-hidden />
          </Link>
        </div>
        {activeOrders.length === 0 ? (
          <div className="frame-card p-8 text-center">
            <p className="text-[13.5px] text-muted-foreground">No active orders right now.</p>
            <div className="mt-4 flex justify-center gap-2.5">
              <Link href="/service" onClick={() => playSfx("select")} className="btn-cta small">Book a service</Link>
              <Link href="/product" onClick={() => playSfx("select")} className="btn-frame small">Shop products</Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {activeOrders.map((o) => {
              const meta = statusMeta(o.status);
              const pct = o.flow?.progress ?? (o.status === "processing" ? 45 : o.status === "pending" ? 12 : 8);
              return (
                <Link
                  key={o.id}
                  href={`/dashboard/order/?id=${o.id}`}
                  onClick={() => playSfx("select")}
                  className="frame-card p-4 transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[12px] font-bold text-muted-foreground">{o.orderNumber || o.id.slice(0, 8)}</p>
                    <span className="status-pill" data-tone={meta.tone}>
                      <i className={meta.icon} aria-hidden /> {meta.label}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-[13.5px] font-semibold">{o.items?.[0]?.title || "Order"}</p>
                  <div className="progress-track mt-3">
                    <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(6, pct))}%` }} />
                  </div>
                  <p className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                    <span>{o.flow?.progressNote || meta.blurb}</span>
                    <span className="tabular-nums">{formatMoney(o.total, store.currencySymbol)}</span>
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* recent activity */}
      <section>
        <h2 className="font-display mb-3 text-[16.5px] font-bold">Recent activity</h2>
        {notifications.length === 0 ? (
          <div className="frame-card p-6 text-center text-[13px] text-muted-foreground">
            Updates about your orders, payments and deliveries appear here.
          </div>
        ) : (
          <div className="frame-card divide-y divide-[var(--frame-outline)]">
            {notifications.slice(0, 6).map((n) => (
              <Link key={n.id} href={n.href || "/dashboard/orders"} onClick={() => playSfx("select")} className="flex items-start gap-3 px-4 py-3.5 hover:bg-accent/40">
                <i className={`${n.tone === "green" ? "bi-check2-circle text-emerald-400" : "bi-activity text-[var(--signal)]"} mt-0.5 text-[14px]`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold">{n.title}</p>
                  {n.body ? <p className="text-[12px] text-muted-foreground">{n.body}</p> : null}
                </div>
                <span className="text-[11px] text-muted-foreground">{formatDate(n.at)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
