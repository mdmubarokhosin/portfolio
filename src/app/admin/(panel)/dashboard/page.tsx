"use client";

/**
 * Admin dashboard — live overview: revenue, queue health, charts (local
 * Chart.js), top sellers and the latest orders.
 */

import { useMemo } from "react";
import Link from "next/link";
import { AdminChart } from "@/components/admin/chart";
import { useOrders, useProducts, useServices, useUsers, useSponsorApplications, useStoreSettings, formatMoney, formatDate, statusMeta } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

const STATUS_COLORS: Record<string, string> = {
  completed: "#22c55e",
  processing: "#386ac9",
  pending: "#f4c56e",
  "on-hold": "#ff8a4c",
  cancelled: "#8b8b93",
  refunded: "#ed3537",
};

export default function AdminDashboardPage() {
  const ordersMap = useOrders();
  const { products } = useProducts();
  const { services } = useServices();
  const users = useUsers();
  const sponsors = useSponsorApplications();
  const store = useStoreSettings();

  const orders = useMemo(
    () => Object.values(ordersMap).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    [ordersMap]
  );

  const revenue = orders.filter((o) => o.status === "completed" || o.status === "processing").reduce((s, o) => s + (o.total || 0), 0);
  const pendingRevenue = orders.filter((o) => o.status === "pending" || o.status === "on-hold").reduce((s, o) => s + (o.total || 0), 0);
  const toVerify = orders.filter(
    (o) => o.status === "pending" || (o.status === "on-hold" && !!o.payment?.transactionId)
  ).length;

  const days = useMemo(() => {
    const out: { label: string; revenue: number; count: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayOrders = orders.filter((o) => new Date(o.createdAt || 0).toISOString().slice(0, 10) === key);
      out.push({
        label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        revenue: dayOrders.reduce((s, o) => s + (o.total || 0), 0),
        count: dayOrders.length,
      });
    }
    return out;
  }, [orders]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of orders) counts[o.status || "pending"] = (counts[o.status || "pending"] || 0) + 1;
    return counts;
  }, [orders]);

  const topProducts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of orders) {
      for (const it of o.items || []) counts[it.title] = (counts[it.title] || 0) + it.qty;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [orders]);

  const stats = [
    { label: "Verified revenue", value: formatMoney(revenue, store.currencySymbol), icon: "bi-cash-stack", href: "/admin/orders", hot: true },
    { label: "Awaiting payment", value: formatMoney(pendingRevenue, store.currencySymbol), icon: "bi-hourglass-split", href: "/admin/orders" },
    { label: "To verify", value: String(toVerify), icon: "bi-patch-check", href: "/admin/orders", hot: toVerify > 0 },
    { label: "Total orders", value: String(orders.length), icon: "bi-receipt", href: "/admin/orders" },
    { label: "Customers", value: String(Object.keys(users).length), icon: "bi-people", href: "/admin/users" },
    { label: "Catalog", value: `${products.length}+${services.length}`, icon: "bi-box-seam", href: "/admin/products" },
    { label: "Sponsor leads", value: String(Object.keys(sponsors).length), icon: "bi-megaphone", href: "/admin/sponsors" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Workspace overview</p>
        <h1 className="font-display text-xl font-bold sm:text-2xl">Dashboard</h1>
        <p className="text-[13px] text-muted-foreground">Live from Firebase Realtime Database — every number updates in real time.</p>
      </div>

      {/* stat cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-7">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            onClick={() => playSfx("select")}
            className="admin-card p-4 transition-transform hover:-translate-y-0.5"
          >
            <span className="grid size-8 place-items-center rounded-lg border border-[var(--frame-outline)] bg-accent/60 text-[14px]" style={{ color: s.hot ? "var(--signal)" : "var(--muted-foreground)" }}>
              <i className={s.icon} aria-hidden />
            </span>
            <p className="mt-2.5 font-display text-[1.35rem] font-extrabold leading-none tabular-nums">{s.value}</p>
            <p className="mt-1 text-[10.5px] leading-tight text-muted-foreground">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="admin-card p-5">
          <h2 className="mb-3 text-[15px] font-bold">Revenue — last 14 days</h2>
          <AdminChart
            type="line"
            height={280}
            data={{
              labels: days.map((d) => d.label),
              datasets: [
                {
                  label: "Revenue",
                  data: days.map((d) => d.revenue),
                  borderColor: "#ed3537",
                  backgroundColor: "rgba(237,53,55,0.12)",
                  fill: true,
                  tension: 0.35,
                  pointRadius: 3,
                },
                {
                  label: "Orders",
                  data: days.map((d) => d.count),
                  borderColor: "#f4c56e",
                  backgroundColor: "rgba(244,197,110,0.10)",
                  fill: true,
                  tension: 0.35,
                  pointRadius: 3,
                  yAxisID: "y1",
                },
              ],
            }}
            options={{
              scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, ticks: { precision: 0 } },
                y1: { beginAtZero: true, position: "right", grid: { display: false }, ticks: { precision: 0 } },
              },
            }}
          />
        </div>

        <div className="admin-card p-5">
          <h2 className="mb-3 text-[15px] font-bold">Orders by status</h2>
          <AdminChart
            type="doughnut"
            height={280}
            data={{
              labels: Object.keys(statusCounts).map((s) => statusMeta(s).label),
              datasets: [
                {
                  data: Object.values(statusCounts),
                  backgroundColor: Object.keys(statusCounts).map((s) => STATUS_COLORS[s] || "#8b8b93"),
                  borderWidth: 0,
                },
              ],
            }}
            options={{ cutout: "62%", plugins: { legend: { position: "bottom" } } }}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="admin-card p-5">
          <h2 className="mb-3 text-[15px] font-bold">Top selling items</h2>
          {topProducts.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">No sales yet.</p>
          ) : (
            <AdminChart
              type="bar"
              height={260}
              data={{
                labels: topProducts.map(([t]) => (t.length > 18 ? t.slice(0, 18) + "…" : t)),
                datasets: [
                  {
                    label: "Units sold",
                    data: topProducts.map(([, c]) => c),
                    backgroundColor: "#ed3537",
                    borderRadius: 6,
                    maxBarThickness: 32,
                  },
                ],
              }}
            />
          )}
        </div>

        <div className="admin-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold">Latest orders</h2>
            <Link href="/admin/orders" onClick={() => playSfx("select")} className="btn-frame small !min-h-[32px]">
              View all
            </Link>
          </div>
          <div className="space-y-2">
            {orders.slice(0, 6).map((o) => {
              const meta = statusMeta(o.status);
              return (
                <div key={o.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--frame-outline)] bg-[var(--background)] px-3 py-2 text-[13px]">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[11px]">{o.orderNumber || o.id}</p>
                    <p className="truncate text-[11.5px] text-muted-foreground">{o.userName} · {formatDate(o.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="status-pill !py-0.5 !text-[10px]" data-tone={meta.tone}><i className={meta.icon} aria-hidden /> {meta.label}</span>
                    <span className="font-semibold tabular-nums">{formatMoney(o.total, store.currencySymbol)}</span>
                  </div>
                </div>
              );
            })}
            {orders.length === 0 && (
              <p className="py-8 text-center text-[13px] text-muted-foreground">No orders yet — share the store link to get started.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
