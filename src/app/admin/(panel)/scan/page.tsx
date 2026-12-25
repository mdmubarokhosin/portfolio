"use client";

/**
 * Admin → Full Scan Loader
 * Probes the Realtime Database for sources the website no longer reads:
 * orphan/legacy collections, empty collections and oversized logs. Every
 * finding can be deleted right here — with an AlertDialog confirmation.
 */

import { useMemo, useState } from "react";
import { dbGet, dbRemove } from "@/lib/db";
import { confirmAction } from "@/components/ui/alert-dialog";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

type Status = "active" | "system" | "orphan" | "empty" | "locked" | "gone";

interface ScanRow {
  key: string;
  status: Status;
  items: number;
  bytes: number;
  note: string;
}

/** Keys the public site + admin panel actually read. */
const ACTIVE_KEYS = new Set([
  "site",
  "skills",
  "experiences",
  "education",
  "projects",
  "testimonials",
  "products",
  "services",
  "orders",
  "coupons",
  "blog",
  "media",
  "reviews",
  "settings",
  "sponsors-strip",
  "guide",
  "legal",
  "sponsor-plans",
  "studio-sections",
]);

/** Keys that exist as plumbing (queues, counters, events) — needed, not shown on pages. */
const SYSTEM_KEYS = new Set([
  "admins",
  "users",
  "messages",
  "notifications",
  "couponUsage",
  "paymentEvents",
  "campaign-notifications",
  "sponsor-applications",
  "affiliates",
]);

/**
 * Candidate keys to probe: the known ones + legacy/typo names that older
 * versions of this site or manual edits may have left behind.
 */
const CANDIDATES = [
  ...ACTIVE_KEYS,
  ...SYSTEM_KEYS,
  // legacy / historical names worth sweeping
  "credentials",
  "payment-logos",
  "paymentEvents-archive",
  "orders-archive",
  "products-archive",
  "site-content",
  "sections",
  "pages",
  "posts",
  "drafts",
  "bookings",
  "subscribers",
  "newsletter",
  "contact-messages",
  "home",
  "downloads",
  "campaign",
  "announcement",
  "payme",
  "store",
  "copy",
  "content",
  "messages-archive",
  "test",
  "temp",
  "debug",
  "logs",
  "webhooks",
];

function byteLabel(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function countItems(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (Array.isArray(v)) return v.length;
  if (typeof v === "object") return Object.keys(v as object).length;
  return 1;
}

const STATUS_META: Record<Status, { label: string; tone: string; icon: string; blurb: string }> = {
  active: { label: "Active", tone: "green", icon: "bi-check2-circle", blurb: "Rendered by the live website or admin panel." },
  system: { label: "System", tone: "blue", icon: "bi-hdd-network", blurb: "Plumbing data — queues, profiles, counters." },
  orphan: { label: "Orphan", tone: "amber", icon: "bi-file-earmark-x", blurb: "Not read by any page of this site — likely a leftover from an older build." },
  empty: { label: "Empty", tone: "gray", icon: "bi-folder2", blurb: "Collection exists but holds no records." },
  locked: { label: "Locked", tone: "amber", icon: "bi-lock", blurb: "Exists but blocked by database rules — could not be inspected." },
  gone: { label: "Not present", tone: "gray", icon: "bi-dash", blurb: "No node at this path." },
};

export default function AdminScanPage() {
  const [scanning, setScanning] = useState(false);
  const [rows, setRows] = useState<ScanRow[] | null>(null);
  const [progress, setProgress] = useState(0);
  const [customKey, setCustomKey] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [note, setNote] = useState("");

  const findings = useMemo(() => {
    if (!rows) return null;
    const orphans = rows.filter((r) => r.status === "orphan");
    const empties = rows.filter((r) => r.status === "empty");
    const waste = [...orphans, ...empties];
    return {
      orphans,
      empties,
      waste,
      wasteBytes: waste.reduce((s, r) => s + r.bytes, 0),
      totalBytes: rows.reduce((s, r) => s + r.bytes, 0),
    };
  }, [rows]);

  const scan = async () => {
    setScanning(true);
    setNote("");
    setProgress(0);
    const out: ScanRow[] = [];
    try {
      for (let i = 0; i < CANDIDATES.length; i++) {
        const key = CANDIDATES[i];
        try {
          const v = await dbGet<unknown>(key);
          if (v === null || v === undefined) {
            out.push({ key, status: "gone", items: 0, bytes: 0, note: STATUS_META.gone.blurb });
          } else if (typeof v === "object" && countItems(v) === 0) {
            out.push({ key, status: "empty", items: 0, bytes: JSON.stringify(v).length, note: STATUS_META.empty.blurb });
          } else {
            const status: Status = ACTIVE_KEYS.has(key) ? "active" : SYSTEM_KEYS.has(key) ? "system" : "orphan";
            out.push({
              key,
              status,
              items: countItems(v),
              bytes: JSON.stringify(v).length,
              note: status === "orphan" ? STATUS_META.orphan.blurb : STATUS_META[status].blurb,
            });
          }
        } catch {
          out.push({ key, status: "locked", items: 0, bytes: 0, note: STATUS_META.locked.blurb });
        }
        setProgress(Math.round(((i + 1) / CANDIDATES.length) * 100));
      }
      setRows(out);
      playSfx("success");
    } finally {
      setScanning(false);
    }
  };

  const probeCustom = async () => {
    const key = customKey.trim().replace(/^\/+|\/+$/g, "");
    if (!key) return;
    setScanning(true);
    try {
      let row: ScanRow;
      try {
        const v = await dbGet<unknown>(key);
        if (v === null || v === undefined) {
          row = { key, status: "gone", items: 0, bytes: 0, note: STATUS_META.gone.blurb };
        } else if (typeof v === "object" && countItems(v) === 0) {
          row = { key, status: "empty", items: 0, bytes: JSON.stringify(v).length, note: STATUS_META.empty.blurb };
        } else {
          const status: Status = ACTIVE_KEYS.has(key) ? "active" : SYSTEM_KEYS.has(key) ? "system" : "orphan";
          row = { key, status, items: countItems(v), bytes: JSON.stringify(v).length, note: STATUS_META[status].blurb };
        }
      } catch {
        row = { key, status: "locked", items: 0, bytes: 0, note: STATUS_META.locked.blurb };
      }
      setRows((prev) => {
        const base = prev ? prev.filter((r) => r.key !== key) : [];
        return [...base, row];
      });
    } finally {
      setScanning(false);
    }
  };

  const deleteKey = async (key: string) => {
    const ok = await confirmAction({
      title: `Delete "${key}" from the database?`,
      description: "The whole collection is permanently removed from Firebase Realtime Database. Download a backup first if this key might matter.",
      confirmLabel: "Delete collection",
      tone: "danger",
      icon: "bi-trash3",
    });
    if (!ok) return;
    setBusyKey(key);
    try {
      await dbRemove(key);
      setRows((prev) => prev?.map((r) => (r.key === key ? { ...r, status: "gone" as Status, items: 0, bytes: 0, note: STATUS_META.gone.blurb } : r)) ?? null);
      playSfx("success");
    } catch (err) {
      setNote(`Could not delete ${key}: ${(err as Error).message}`);
      playSfx("error");
    } finally {
      setBusyKey("");
    }
  };

  const deleteAllWaste = async () => {
    if (!findings || !findings.waste.length) return;
    const ok = await confirmAction({
      title: `Delete ${findings.waste.length} unused collections?`,
      description: `Removes every orphan and empty collection found by the scan (${byteLabel(findings.wasteBytes)}). Active and system collections are untouched.`,
      confirmLabel: "Delete all unused",
      tone: "danger",
      icon: "bi-trash3",
    });
    if (!ok) return;
    for (const r of findings.waste) {
      try {
        await dbRemove(r.key);
        setRows((prev) => prev?.map((x) => (x.key === r.key ? { ...x, status: "gone" as Status, items: 0, bytes: 0, note: STATUS_META.gone.blurb } : x)) ?? null);
      } catch (err) {
        console.warn(`sweep: ${r.key}`, (err as Error).message);
      }
    }
    playSfx("success");
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">System</p>
        <h1 className="font-display text-xl font-bold sm:text-2xl">Full Scan Loader</h1>
        <p className="text-[13px] text-muted-foreground">
          Scans the Realtime Database for sources the website does not use — orphan collections, empty folders and leftovers — and lets you delete them from here.
        </p>
      </div>

      <div className="admin-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[16px] font-bold">
              <i className="bi-search text-[var(--signal)]" aria-hidden /> Database scan
            </h2>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Probes {CANDIDATES.length} candidate keys — active features, system plumbing and legacy names.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="field-icon !min-h-[38px] w-44">
              <span className="fi-glyph"><i className="bi-plus-slash-minus" aria-hidden /></span>
              <input
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                placeholder="probe custom key…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void probeCustom();
                }}
              />
            </div>
            <button type="button" className="btn-frame small" onClick={probeCustom} disabled={scanning || !customKey.trim()}>
              Probe
            </button>
            <button type="button" className="btn-cta small" onClick={scan} disabled={scanning}>
              {scanning ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden /> Scanning {progress}%
                </>
              ) : (
                <>
                  <i className="bi-radar" aria-hidden /> Run full scan
                </>
              )}
            </button>
          </div>
        </div>

        {scanning && (
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${Math.max(6, progress)}%` }} />
          </div>
        )}

        {findings && (
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "Unused found", value: findings.waste.length, icon: "bi-file-earmark-x", tone: "text-[var(--gold)]" },
              { label: "Orphans", value: findings.orphans.length, icon: "bi-branch", tone: "text-[var(--signal)]" },
              { label: "Empty", value: findings.empties.length, icon: "bi-folder2", tone: "text-muted-foreground" },
              { label: "Wasted size", value: byteLabel(findings.wasteBytes), icon: "bi-database-dash", tone: "text-muted-foreground" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-[var(--frame-outline)] p-3.5">
                <p className={cn("flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider", s.tone)}>
                  <i className={s.icon} aria-hidden /> {s.label}
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums">{s.value}</p>
              </div>
            ))}
          </div>
        )}

        {findings && findings.waste.length > 0 && (
          <button type="button" className="btn-danger small" onClick={deleteAllWaste} disabled={scanning}>
            <i className="bi-trash3" aria-hidden /> Delete all unused ({findings.waste.length})
          </button>
        )}

        {rows && (
          <div className="overflow-hidden rounded-xl border border-[var(--frame-outline)]">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--frame-outline)] bg-accent/40 text-left">
                  <th className="px-3 py-2 font-semibold">Key</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Items</th>
                  <th className="px-3 py-2 font-semibold">Size</th>
                  <th className="px-3 py-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice()
                  .sort((a, b) => {
                    const order: Status[] = ["orphan", "empty", "locked", "active", "system", "gone"];
                    return order.indexOf(a.status) - order.indexOf(b.status) || a.key.localeCompare(b.key);
                  })
                  .map((r) => {
                    const m = STATUS_META[r.status];
                    const deletable = r.status === "orphan" || r.status === "empty" || r.status === "locked" || r.status === "active" || r.status === "system";
                    return (
                      <tr key={r.key} className="border-b border-[var(--frame-outline)] last:border-0">
                        <td className="px-3 py-1.5 font-mono text-[12px]">{r.key}</td>
                        <td className="px-3 py-1.5">
                          <span className="status-pill" data-tone={m.tone}>
                            <i className={m.icon} aria-hidden /> {m.label}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 tabular-nums">{r.items}</td>
                        <td className="px-3 py-1.5 tabular-nums">{r.bytes ? byteLabel(r.bytes) : "—"}</td>
                        <td className="px-3 py-1.5 text-right">
                          {deletable ? (
                            <button
                              type="button"
                              className="btn-frame small !min-h-[28px] !px-2 !text-[11px] !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
                              onClick={() => deleteKey(r.key)}
                              disabled={busyKey === r.key}
                              title={m.blurb}
                            >
                              <i className="bi-trash3" aria-hidden /> Delete
                            </button>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">{r.status === "gone" ? "nothing to delete" : "—"}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {note && (
          <p className="rounded-xl border border-[color-mix(in_srgb,var(--signal)_40%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] p-3 text-[12.5px] text-[var(--signal)]">
            {note}
          </p>
        )}

        <p className="flex items-start gap-2 text-[11.5px] text-muted-foreground">
          <i className="bi-info-circle mt-0.5" aria-hidden />
          Orphan keys are paths the current build never reads. Locked keys exist but are hidden by the database rules — deleting them is safe only if you know what created them. The scan never deletes anything without a confirmation dialog.
        </p>
      </div>
    </div>
  );
}
