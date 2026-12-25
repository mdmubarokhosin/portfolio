"use client";

/**
 * Admin → Backup & Restore
 * - Export: downloads the complete Realtime Database as one JSON file
 *   (every top-level collection the site uses).
 * - Import: uploads a backup JSON and overwrites the database with it —
 *   per top-level key, so Realtime Database rules stay satisfied.
 */

import { useState } from "react";
import { useStoreSettings, dbGet, dbSet } from "@/lib/db";
import { confirmAction } from "@/components/ui/alert-dialog";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

/** Every top-level collection the application can own. */
const COLLECTIONS = [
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
  "couponUsage",
  "blog",
  "media",
  "messages",
  "users",
  "admins",
  "reviews",
  "settings",
  "sponsors-strip",
  "affiliates",
  "guide",
  "legal",
  "sponsor-plans",
  "sponsor-applications",
  "studio-sections",
  "notifications",
  "campaign-notifications",
  "paymentEvents",
] as const;

interface ExportRow {
  key: string;
  ok: boolean;
  bytes: number;
  items: number;
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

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

export default function AdminBackupPage() {
  const store = useStoreSettings();
  const [exporting, setExporting] = useState(false);
  const [rows, setRows] = useState<ExportRow[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState("");
  const [importSummary, setImportSummary] = useState<{ keys: string[]; bytes: number } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<Record<string, unknown> | null>(null);

  /* ── export ─────────────────────────────────────────────────────────── */
  const runExport = async () => {
    setExporting(true);
    setRows(null);
    const data: Record<string, unknown> = {};
    const out: ExportRow[] = [];
    try {
      for (const key of COLLECTIONS) {
        try {
          const v = await dbGet<unknown>(key);
          if (v !== null && v !== undefined) {
            data[key] = v;
            out.push({ key, ok: true, bytes: JSON.stringify(v).length, items: countItems(v) });
          } else {
            out.push({ key, ok: true, bytes: 0, items: 0 });
          }
        } catch (err) {
          // locked by rules (or transient) — keep going
          out.push({ key, ok: false, bytes: 0, items: 0 });
          console.warn(`backup: ${key}`, (err as Error).message);
        }
      }
      setRows(out);
      const payload = {
        meta: {
          app: "md-mubarok-hossain portfolio + marketplace",
          kind: "full-rtdb-backup",
          version: 2,
          exportedAt: new Date().toISOString(),
          store: store.storeName || "",
        },
        data,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mdmubarok-backup-${stamp()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      playSfx("success");
    } finally {
      setExporting(false);
    }
  };

  /* ── import ─────────────────────────────────────────────────────────── */
  const onFile = async (file: File | null) => {
    setImportMsg("");
    setImportSummary(null);
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as
        | { meta?: unknown; data?: Record<string, unknown> }
        | Record<string, unknown>;
      // accept both the wrapped export and a raw database dump
      const data =
        (parsed as { data?: Record<string, unknown> }).data &&
        typeof (parsed as { data?: Record<string, unknown> }).data === "object"
          ? (parsed as { data: Record<string, unknown> }).data
          : (parsed as Record<string, unknown>);
      const keys = Object.keys(data).filter((k) => data[k] !== null && typeof data[k] === "object");
      if (!keys.length) {
        setImportMsg("This file has no collections to restore.");
        return;
      }
      setPendingRestore(data);
      setImportSummary({ keys, bytes: text.length });
    } catch (err) {
      setImportMsg(`Could not read the backup: ${(err as Error).message}`);
      playSfx("error");
    }
  };

  const runRestore = async () => {
    if (!pendingRestore || !importSummary) return;
    const ok = await confirmAction({
      title: "Overwrite the database with this backup?",
      description: `${importSummary.keys.length} collections (${byteLabel(importSummary.bytes)}) will replace the current content of those keys. Orders, settings and content NOT included in the backup are kept; keys present in the backup are overwritten. This cannot be undone — download a fresh backup first if unsure.`,
      confirmLabel: "Restore database",
      cancelLabel: "Cancel",
      tone: "danger",
      icon: "bi-cloud-arrow-up-fill",
    });
    if (!ok) return;
    setImporting(true);
    setImportMsg("");
    try {
      let done = 0;
      for (const key of importSummary.keys) {
        try {
          await dbSet(key, pendingRestore[key]);
          done++;
        } catch (err) {
          console.warn(`restore: ${key}`, (err as Error).message);
        }
      }
      setImportMsg(`Restore complete — ${done}/${importSummary.keys.length} collections written. Refresh the website to see the restored content.`);
      playSfx("success");
      setPendingRestore(null);
      setImportSummary(null);
    } catch (err) {
      setImportMsg(`Restore failed: ${(err as Error).message}`);
      playSfx("error");
    } finally {
      setImporting(false);
    }
  };

  const totalBytes = rows ? rows.reduce((s, r) => s + r.bytes, 0) : 0;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">System</p>
        <h1 className="font-display text-xl font-bold sm:text-2xl">Backup &amp; Restore</h1>
        <p className="text-[13px] text-muted-foreground">
          Download the complete Firebase Realtime Database as one JSON file, or restore a backup into the live database.
        </p>
      </div>

      {/* export */}
      <div className="admin-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[16px] font-bold">
              <i className="bi-cloud-arrow-down text-[var(--signal)]" aria-hidden /> Download full backup
            </h2>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Reads every collection ({COLLECTIONS.length} known keys), packages it with metadata and saves <code className="rounded bg-muted px-1">mdmubarok-backup-&lt;date&gt;.json</code> to your device.
            </p>
          </div>
          <button type="button" className="btn-cta small" onClick={runExport} disabled={exporting}>
            {exporting ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden /> Collecting…
              </>
            ) : (
              <>
                <i className="bi-download" aria-hidden /> Download backup
              </>
            )}
          </button>
        </div>

        {rows && (
          <div className="overflow-hidden rounded-xl border border-[var(--frame-outline)]">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--frame-outline)] bg-accent/40 text-left">
                  <th className="px-3 py-2 font-semibold">Collection</th>
                  <th className="px-3 py-2 font-semibold">Items</th>
                  <th className="px-3 py-2 font-semibold">Size</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-b border-[var(--frame-outline)] last:border-0">
                    <td className="px-3 py-1.5 font-mono text-[12px]">{r.key}</td>
                    <td className="px-3 py-1.5 tabular-nums">{r.items}</td>
                    <td className="px-3 py-1.5 tabular-nums">{byteLabel(r.bytes)}</td>
                    <td className="px-3 py-1.5">
                      {r.ok ? (
                        <span className="status-pill" data-tone="green"><i className="bi-check2" aria-hidden /> included</span>
                      ) : (
                        <span className="status-pill" data-tone="amber"><i className="bi-lock" aria-hidden /> locked / skipped</span>
                      )}
                    </td>
                  </tr>
                ))}
                <tr className="bg-accent/30 font-semibold">
                  <td className="px-3 py-1.5">Total</td>
                  <td className="px-3 py-1.5" />
                  <td className="px-3 py-1.5 tabular-nums">{byteLabel(totalBytes)}</td>
                  <td className="px-3 py-1.5" />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* import */}
      <div className="admin-card space-y-4 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-[16px] font-bold">
          <i className="bi-cloud-arrow-up text-[var(--signal)]" aria-hidden /> Restore from backup
        </h2>
        <p className="text-[12.5px] text-muted-foreground">
          Pick a backup file, review the summary, then confirm. Collections in the backup are written straight into Firebase Realtime Database.
        </p>
        <label className="btn-frame small w-fit cursor-pointer">
          <i className="bi-file-earmark-arrow-up" aria-hidden /> Choose backup file (.json)
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void onFile(e.target.files?.[0] || null)}
          />
        </label>

        {importSummary && (
          <div className="rounded-xl border border-[color-mix(in_srgb,var(--gold)_40%,transparent)] bg-[color-mix(in_srgb,var(--gold)_7%,transparent)] p-4 text-[12.5px]">
            <p className="font-semibold">
              Backup ready: {importSummary.keys.length} collections · {byteLabel(importSummary.bytes)}
            </p>
            <p className="mt-1.5 flex flex-wrap gap-1.5">
              {importSummary.keys.map((k) => (
                <span key={k} className="rounded-md border border-[var(--frame-outline)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">{k}</span>
              ))}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn-danger small" onClick={runRestore} disabled={importing}>
                {importing ? (
                  <>
                    <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden /> Restoring…
                  </>
                ) : (
                  <>
                    <i className="bi-arrow-repeat" aria-hidden /> Restore now
                  </>
                )}
              </button>
              <button type="button" className="btn-frame small" onClick={() => { setPendingRestore(null); setImportSummary(null); }} disabled={importing}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {importMsg && (
          <p className={cn("rounded-xl border p-3 text-[12.5px]", importMsg.toLowerCase().includes("fail") || importMsg.toLowerCase().includes("could not") ? "border-[color-mix(in_srgb,var(--signal)_40%,transparent)] text-[var(--signal)]" : "border-emerald-500/30 text-emerald-400")}>
            {importMsg}
          </p>
        )}
        <p className="flex items-start gap-2 text-[11.5px] text-muted-foreground">
          <i className="bi-shield-exclamation mt-0.5" aria-hidden />
          Restore writes with your signed-in admin permissions — collections locked by the database rules are skipped and reported. Always keep at least one downloaded backup before restoring.
        </p>
      </div>
    </div>
  );
}
