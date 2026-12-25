"use client";

/**
 * My downloads — every digital product the customer owns, unlocked by a
 * verified Online Payment (or admin-confirmed manual transfer). Files are
 * grouped newest-first with the source order attached for reference.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useMyOrders, useProducts, useStoreSettings, formatMoney, formatDate } from "@/lib/db";
import { collectDownloads, trackDownload, type DownloadItem } from "@/lib/downloads";
import { playSfx } from "@/lib/sfx";

export default function DashboardDownloadsPage() {
  const auth = useAuth();
  const store = useStoreSettings();
  const { products } = useProducts();
  const orders = useMyOrders(auth.user?.uid);
  const [grabbed, setGrabbed] = useState<Record<string, boolean>>({});
  const [q, setQ] = useState("");

  const files = useMemo(() => collectDownloads(orders, products), [orders, products]);
  const list = useMemo(() => {
    if (!q.trim()) return files;
    const s = q.toLowerCase();
    return files.filter(
      (f) =>
        f.title.toLowerCase().includes(s) ||
        f.fileName.toLowerCase().includes(s) ||
        f.orderNumber.toLowerCase().includes(s)
    );
  }, [files, q]);

  const grab = (f: DownloadItem) => {
    playSfx("pop");
    setGrabbed((g) => ({ ...g, [f.key]: true }));
    void trackDownload(f);
  };

  // spending on unlocked digital goods (for the stats row)
  const totalSpent = useMemo(() => {
    const ids = new Set(files.map((f) => f.orderId));
    return orders.filter((o) => ids.has(o.id)).reduce((s, o) => s + (o.total || 0), 0);
  }, [files, orders]);

  return (
    <div className="space-y-4">
      {/* header stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: "bi-collection-play", label: "Unlocked files", value: String(files.length), tone: "text-emerald-400" },
          { icon: "bi-bag-check", label: "Paid orders with files", value: String(new Set(files.map((f) => f.orderId)).size), tone: "text-[var(--signal)]" },
          { icon: "bi-wallet2", label: "Total invested", value: formatMoney(totalSpent, store.currencySymbol), tone: "text-[var(--gold)]" },
        ].map((s) => (
          <div key={s.label} className="frame-card flex items-center gap-3 p-4">
            <span className="grid size-10 place-items-center rounded-2xl bg-accent text-[16px]">
              <i className={`${s.icon} ${s.tone}`} aria-hidden />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{s.label}</p>
              <p className="font-display text-[17px] font-bold tabular-nums">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="field-icon !min-h-[40px]">
        <span className="fi-glyph"><i className="bi-search" aria-hidden /></span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search your files, products or order number…"
        />
      </div>

      {list.length === 0 ? (
        <div className="frame-card p-10 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-3xl bg-accent text-2xl text-muted-foreground">
            <i className="bi-download" aria-hidden />
          </span>
          <p className="mt-3 text-[14.5px] font-semibold">
            {files.length === 0 ? "No downloads yet" : "No matching files"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-muted-foreground">
            {files.length === 0
              ? "Purchase any digital product and your files unlock here automatically the moment the payment is verified."
              : "Try a different product or order number."}
          </p>
          <Link href="/product" onClick={() => playSfx("select")} className="btn-cta mt-4 inline-flex">
            Browse digital products <i className="bi-arrow-right text-[13px]" aria-hidden />
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((f) => (
            <div key={f.key} className="frame-card flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl text-[18px] text-white" style={{ background: "linear-gradient(var(--cta-top), var(--cta-bottom))" }}>
                  <i className="bi-file-earmark-zip" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{f.title}</p>
                  <p className="truncate font-mono text-[11.5px] text-muted-foreground">{f.fileName}</p>
                </div>
                <span className="badge-green !py-0.5 !text-[10px]">Unlocked</span>
              </div>
              <p className="text-[11.5px] text-muted-foreground">
                Order <span className="font-mono">{f.orderNumber}</span> · {formatDate(f.purchasedAt)}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={f.fileUrl}
                  download={f.fileName}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => grab(f)}
                  className="btn-cta small flex-1 justify-center"
                >
                  <i className={grabbed[f.key] ? "bi-check2" : "bi-download"} aria-hidden />
                  {grabbed[f.key] ? "Downloaded" : "Download file"}
                </a>
                <Link href={`/dashboard/order/?id=${f.orderId}`} onClick={() => playSfx("select")} className="btn-frame small">
                  Order details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="rounded-2xl border border-[var(--frame-outline)] bg-accent/40 px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">
        <i className="bi-shield-check text-emerald-400" aria-hidden /> Download access is tied to verified payments —
        files unlock automatically after the Online Payment gateway confirms your transaction, and stay available for your account permanently.
      </p>
    </div>
  );
}
