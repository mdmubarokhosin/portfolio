"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Sponsors workspace — plans editor + application review queue.
 * Approved sponsors go live in the hero/footer sponsor strip automatically.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  useSponsorPlans,
  useSponsorApplications,
  useStoreSettings,
  formatMoney,
  formatDate,
  dbSet,
  dbUpdate,
  dbRemove,
  dbPush,
  useSyncedState,
} from "@/lib/db";
import { playSfx } from "@/lib/sfx";
import { confirmAction } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { SponsorApplication, SponsorPlan } from "@/lib/types";

const TABS = [
  { id: "queue", label: "Applications", icon: "bi-inbox" },
  { id: "plans", label: "Plans & pricing", icon: "bi-tags" },
  { id: "strip", label: "Live placements", icon: "bi-award" },
];

export default function AdminSponsorsPage() {
  const [tab, setTab] = useState("queue");
  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Partnerships</p>
        <h1 className="font-display text-xl font-bold sm:text-2xl">Sponsors</h1>
        <p className="text-[13px] text-muted-foreground">
          Review applications, verify payments and publish placements to the home strip.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} type="button" className="pill-tab" data-active={tab === t.id} onClick={() => { playSfx("swipe"); setTab(t.id); }}>
            <i className={t.icon} aria-hidden /> {t.label}
          </button>
        ))}
      </div>

      {tab === "queue" && <QueueTab />}
      {tab === "plans" && <PlansTab />}
      {tab === "strip" && <StripTab />}
    </div>
  );
}

/* ─── applications queue ────────────────────────────────────────────────── */

function QueueTab() {
  const apps = useSponsorApplications();
  const store = useStoreSettings();
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const list = Object.values(apps)
    .map((a) => ({ ...a, id: a.id || "" }))
    .filter((a) => (q ? a.brand.toLowerCase().includes(q.toLowerCase()) || a.email.toLowerCase().includes(q.toLowerCase()) : true))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const open = list.find((a) => a.id === openId) || null;

  const flash = (text: string, ok = true) => {
    setMsg(text);
    playSfx(ok ? "success" : "error");
    setTimeout(() => setMsg(""), 4000);
  };

  const setStatus = async (a: SponsorApplication, patch: Partial<SponsorApplication>, note?: string) => {
    setBusy(a.id);
    try {
      await dbUpdate(`sponsor-applications/${a.id}`, { ...patch, updatedAt: Date.now(), ...(note ? { reviewNote: note } : {}) });
      if (patch.status === "approved") {
        // publish the placement live
        await dbPush("sponsors-strip", {
          name: a.brand,
          icon: "bi-award",
          image: a.logo || "",
          href: a.website || "",
          note: `${a.planName} sponsor`,
          order: Date.now() % 1000,
          enabled: true,
        });
      }
      flash(patch.status === "approved" ? "Approved — placement published live." : "Application updated.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-4">
      {msg && <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5 text-[13px] text-emerald-400">{msg}</p>}
      <div className="field-icon !min-h-[40px] max-w-md">
        <span className="fi-glyph"><i className="bi-search" aria-hidden /></span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search brand or email…" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[400px_1fr]">
        <div className="admin-card overflow-hidden">
          {list.length === 0 ? (
            <p className="p-10 text-center text-[13px] text-muted-foreground">No sponsor applications yet.</p>
          ) : (
            list.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => { playSfx("swipe"); setOpenId(a.id); }}
                className={cn(
                  "flex w-full flex-col gap-1 border-b border-[var(--frame-outline)] p-3.5 text-left last:border-0",
                  openId === a.id ? "bg-accent/70" : "hover:bg-accent/40"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13.5px] font-bold">{a.brand}</span>
                  <span className="status-pill !py-0.5 !text-[10px]" data-tone={a.status === "approved" ? "green" : a.status === "rejected" ? "red" : "amber"}>{a.status}</span>
                </div>
                <p className="text-[11.5px] text-muted-foreground">
                  {a.planName} · {a.months} mo · {formatMoney(a.amount, store.currencySymbol)} · {formatDate(a.createdAt)}
                </p>
                <div className="flex gap-1.5">
                  <span className="status-pill !py-0.5 !text-[10px]" data-tone={a.paymentStatus === "paid" ? "green" : a.paymentStatus === "verifying" ? "amber" : "gray"}>
                    payment: {a.paymentStatus || "unpaid"}
                  </span>
                  {a.transactionId ? <span className="status-pill !py-0.5 !text-[10px]">TrxID {a.transactionId}</span> : null}
                </div>
              </button>
            ))
          )}
        </div>

        {/* detail */}
        <div className="admin-card min-h-64 p-5">
          {!open ? (
            <div className="grid h-full place-items-center text-[13px] text-muted-foreground">Select an application to review payment & approval.</div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{open.brand}</h2>
                  <p className="text-[12.5px] text-muted-foreground">{open.name} · {open.email} {open.website ? `· ${open.website}` : ""}</p>
                  {open.message ? <p className="mt-2 max-w-lg rounded-xl bg-accent/60 p-3 text-[12.5px] text-muted-foreground">&ldquo;{open.message}&rdquo;</p> : null}
                </div>
                <div className="text-right">
                  <p className="price-big">{formatMoney(open.amount, store.currencySymbol)}</p>
                  <p className="text-[11px] text-muted-foreground">{open.planName} · {open.months} month(s)</p>
                </div>
              </div>

              {open.logo ? (
                <img src={open.logo} alt="" className="h-14 rounded-xl border border-[var(--frame-outline)] bg-white object-contain p-1" />
              ) : null}

              <div className="grid gap-2 rounded-2xl border border-[var(--frame-outline)] bg-[var(--background)] p-3.5 text-[12.5px] sm:grid-cols-2">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">Payment method</p>
                  <p>{open.paymentMethod || "—"}</p>
                </div>
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">Transaction ref</p>
                  <p className="break-all font-mono">{open.transactionId || open.paymentRef || "—"}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {open.paymentStatus !== "paid" ? (
                  <button
                    type="button"
                    className="btn-cta small justify-center"
                    disabled={!!busy}
                    onClick={() => setStatus(open, { paymentStatus: "paid", status: "paid" })}
                  >
                    <i className="bi-patch-check" aria-hidden /> Mark payment verified
                  </button>
                ) : null}
                {open.status !== "approved" ? (
                  <button
                    type="button"
                    className="btn-frame small"
                    disabled={!!busy}
                    onClick={() => {
                      const note = prompt("Review note (optional):") || "";
                      void setStatus(open, { status: "approved" }, note);
                    }}
                  >
                    <i className="bi-check2-circle" aria-hidden /> Approve & publish
                  </button>
                ) : (
                  <span className="status-pill" data-tone="green"><i className="bi-broadcast" aria-hidden /> Live on website</span>
                )}
                {open.status !== "rejected" ? (
                  <button
                    type="button"
                    className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
                    disabled={!!busy}
                    onClick={() => {
                      const note = prompt("Rejection reason (shown to the sponsor):") || "";
                      void setStatus(open, { status: "rejected" }, note);
                    }}
                  >
                    <i className="bi-x-circle" aria-hidden /> Reject
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
                  onClick={async () => {
                    const ok = await confirmAction({
                      title: `Delete application from ${open.brand}?`,
                      description: "The sponsorship application is permanently removed. This cannot be undone.",
                      confirmLabel: "Delete",
                      tone: "danger",
                      icon: "bi-trash3",
                    });
                    if (!ok) return;
                    await dbRemove(`sponsor-applications/${open.id}`);
                    setOpenId(null);
                  }}
                >
                  <i className="bi-trash3" aria-hidden /> Delete
                </button>
              </div>
              {open.reviewNote ? <p className="text-[12.5px] text-muted-foreground">Review note: {open.reviewNote}</p> : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── plans ─────────────────────────────────────────────────────────────── */

function PlansTab() {
  const plans = useSponsorPlans();
  const [list, setList] = useSyncedState<SponsorPlan[]>(plans);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <div className="admin-card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-[16px] font-bold">Sponsorship plans</h2>
      <p className="text-[12.5px] text-muted-foreground">Customers pick one of these on /sponsor — prices save live.</p>
      <div className="space-y-3">
        {list.map((p, i) => (
          <div key={p.id || i} className="grid gap-3 rounded-2xl border border-[var(--frame-outline)] p-4 sm:grid-cols-[1.2fr_.5fr_.8fr_1.4fr_auto]">
            <input value={p.name} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Plan name" className="rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none" />
            <input type="number" value={p.months} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, months: Number(e.target.value) || 1 } : x)))} placeholder="Months" className="rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none" />
            <input type="number" value={p.price} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) || 0 } : x)))} placeholder="Price" className="rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none" />
            <input value={p.note || ""} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} placeholder="Short note" className="rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none" />
            <button
              type="button"
              className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
              onClick={() => setList(list.filter((_, j) => j !== i))}
            >
              <i className="bi-trash3" aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="btn-frame small"
        onClick={() => setList([...list, { id: `pl-${Date.now()}`, name: "New plan", months: 1, price: 1000, note: "", enabled: true, order: list.length + 1 }])}
      >
        <i className="bi-plus" aria-hidden /> Add plan
      </button>
      <button
        type="button"
        className="btn-cta small"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          try {
            await dbRemove("sponsor-plans");
            for (const p of list) await dbSet(`sponsor-plans/${p.id}`, p);
            setSaved(true);
            playSfx("success");
            setTimeout(() => setSaved(false), 2500);
          } finally {
            setSaving(false);
          }
        }}
      >
        {saving ? "Saving…" : "Save plans"}
      </button>
      {saved && <span className="text-[13px] text-emerald-400">Sponsorship plan prices saved live.</span>}
    </div>
  );
}

/* ─── live placements (sponsor strip) ───────────────────────────────────── */

function StripTab() {
  const [items, setItems] = useState<{ id: string; name: string; icon?: string; image?: string; href?: string; note?: string; enabled?: boolean }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      const { dbGet } = await import("@/lib/db");
      const val = await dbGet<Record<string, { name: string; icon?: string; image?: string; href?: string; note?: string; enabled?: boolean }>>("sponsors-strip");
      const list = Object.entries(val || {}).map(([id, v]) => ({ id, ...v }));
      setItems(list);
      setLoading(false);
    })();
  }, []);

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
    playSfx("swipe");
    for (const s of next) {
      const { id, ...rest } = s;
      await dbSet(`sponsors-strip/${id}`, rest);
    }
  };

  const uploadImage = async (i: number, file: File) => {
    const { uploadMediaFile } = await import("@/lib/gateway");
    const res = await uploadMediaFile(file, "sponsors");
    if (res.ok && res.url) setItems(items.map((x, j) => (j === i ? { ...x, image: res.url, icon: undefined } : x)));
    else alert(res.error || "Upload failed");
  };

  if (loading) return <div className="admin-card p-10 text-center text-[13px] text-muted-foreground">Loading placements…</div>;

  return (
    <div className="admin-card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-[16px] font-bold">Live placements</h2>
      <p className="text-[12.5px] text-muted-foreground">These chips appear in the hero sponsor strip and footer. Toggle or edit freely.</p>
      <div className="space-y-3">
        {items.map((s, i) => (
          <div key={s.id} className="grid gap-3 rounded-2xl border border-[var(--frame-outline)] p-4 sm:grid-cols-[1.1fr_1.2fr_1fr_auto_auto]">
            <div className="flex items-center gap-2">
              {s.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.image} alt="" className="size-8 rounded-lg border border-[var(--frame-outline)] object-contain" />
              ) : (
                <i className={`${s.icon || "bi-award"} text-[16px] text-muted-foreground`} aria-hidden />
              )}
              <input
                value={s.name}
                onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                placeholder="Brand name"
                className="min-w-0 flex-1 rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none"
              />
            </div>
            <input
              value={s.href || ""}
              onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)))}
              placeholder="https://brand.site"
              className="rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none"
            />
            <input
              value={s.note || ""}
              onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))}
              placeholder="Note"
              className="rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none"
            />
            <div className="flex items-center gap-1.5">
              <label className="btn-frame small cursor-pointer" title="Upload logo">
                <i className="bi-image" aria-hidden />
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadImage(i, e.target.files[0])} />
              </label>
              <button type="button" className="btn-frame small" onClick={() => move(i, -1)} disabled={i === 0} title="Move earlier">
                <i className="bi-arrow-up" aria-hidden />
              </button>
              <button type="button" className="btn-frame small" onClick={() => move(i, 1)} disabled={i === items.length - 1} title="Move later">
                <i className="bi-arrow-down" aria-hidden />
              </button>
              <button
                type="button"
                className={cn("btn-frame small", s.enabled !== false && "!border-emerald-500/40 !text-emerald-400")}
                onClick={() => setItems(items.map((x, j) => (j === i ? { ...x, enabled: s.enabled === false } : x)))}
              >
                {s.enabled !== false ? "Live" : "Hidden"}
              </button>
              <button
                type="button"
                className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
                onClick={async () => {
                  await dbRemove(`sponsors-strip/${s.id}`);
                  setItems(items.filter((_, j) => j !== i));
                }}
              >
                <i className="bi-trash3" aria-hidden />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-frame small"
          onClick={() =>
            setItems([...items, { id: `sp-${Date.now()}`, name: "New sponsor", href: "", note: "", icon: "bi-award", enabled: false }])
          }
        >
          <i className="bi-plus" aria-hidden /> Add placement
        </button>
        <button
          type="button"
          className="btn-cta small"
          onClick={async () => {
            for (const s of items) {
              const { id, ...rest } = s;
              await dbSet(`sponsors-strip/${id}`, rest);
            }
            setSaved(true);
            playSfx("success");
            setTimeout(() => setSaved(false), 2500);
          }}
        >
          Save placements
        </button>
        <Link href="/sponsor" className="text-[12.5px] text-muted-foreground hover:text-foreground">View /sponsor page</Link>
      </div>
      {saved && <span className="text-[13px] text-emerald-400">Live sponsor placements saved.</span>}
    </div>
  );
}
