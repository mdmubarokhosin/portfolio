"use client";

/**
 * DownloadsCard — the payment-gated file delivery panel.
 * Renders the digital deliverables of a paid order with secure download
 * buttons. Shown on the checkout success page and the order detail page
 * the moment the Online Payment verification completes.
 */

import { useState } from "react";
import { orderDownloads, trackDownload, type DownloadItem } from "@/lib/downloads";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

export function DownloadsCard({
  order,
  products,
  className,
  compact = false,
}: {
  order: import("@/lib/types").Order | null;
  products?: import("@/lib/types").Product[];
  className?: string;
  compact?: boolean;
}) {
  const files: DownloadItem[] = orderDownloads(order, products);
  const [grabbed, setGrabbed] = useState<Record<string, boolean>>({});
  if (files.length === 0) return null;

  const grab = (f: DownloadItem) => {
    playSfx("pop");
    setGrabbed((g) => ({ ...g, [f.key]: true }));
    void trackDownload(f);
  };

  return (
    <div
      className={cn(
        "frame-card overflow-hidden",
        "border-[color-mix(in_srgb,#10b981_35%,var(--frame-outline))]",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--frame-outline)] bg-[color-mix(in_srgb,#10b981_7%,transparent)] px-5 py-3.5">
        <h2 className="flex items-center gap-2 font-display text-[16px] font-bold">
          <i className="bi-download text-emerald-400" aria-hidden /> Your downloads
        </h2>
        <span className="badge-green !py-0.5 !text-[10.5px]">Payment verified</span>
      </div>
      <p className="px-5 pt-3 text-[12.5px] text-muted-foreground">
        Thank you for your purchase! These files are unlocked for your account — download now or any time later from your dashboard.
      </p>
      <ul className={cn("space-y-2.5 p-5", compact && "space-y-2 pt-3")}>
        {files.map((f) => (
          <li
            key={f.key}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--frame-outline)] bg-[var(--background)] p-3.5"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-500/12 text-[17px] text-emerald-400">
              <i className="bi-file-earmark-zip" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-semibold">{f.title}</p>
              <p className="truncate font-mono text-[11.5px] text-muted-foreground">{f.fileName}</p>
            </div>
            <a
              href={f.fileUrl}
              download={f.fileName}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => grab(f)}
              className="btn-cta small justify-center"
            >
              <i className={grabbed[f.key] ? "bi-check2" : "bi-download"} aria-hidden />
              {grabbed[f.key] ? "Downloaded" : "Download"}
            </a>
          </li>
        ))}
      </ul>
      {!compact && (
        <p className="border-t border-[var(--frame-outline)] px-5 py-3 text-[11.5px] text-muted-foreground">
          <i className="bi-shield-check text-emerald-400" aria-hidden /> Secure delivery — files stay available in{" "}
          <strong className="text-foreground">Dashboard → Downloads</strong> for your account.
        </p>
      )}
    </div>
  );
}
