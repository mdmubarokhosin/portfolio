"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Admin settings hub — tabbed: Store · Payments (Online Payment + manual
 * channels with QR) · Announcement bar · Campaign banner · Contact hub.
 * Every field writes straight to Firebase RTDB.
 */

import { useEffect, useState } from "react";
import { useStoreSettings, usePaymentSettings, useAnnouncement, useCampaignBanner, useContactHub, usePayMe, useSectionStyles, useSyncedState, dbSet, seedDefaultsToRTDB, dbGet, genId } from "@/lib/db";
import { uploadMediaFile } from "@/lib/gateway";
import { PAY_LOGO_DEFAULTS } from "@/lib/pay-logos";
import { playSfx } from "@/lib/sfx";
import { confirmAction } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { ManualChannel, PaymentLogo, SectionStyles } from "@/lib/types";

const TABS = [
  { id: "store", label: "Store", icon: "bi-shop" },
  { id: "payments", label: "Payments", icon: "bi-credit-card-2-front" },
  { id: "announcement", label: "Announcement", icon: "bi-megaphone" },
  { id: "campaign", label: "Campaign", icon: "bi-gift" },
  { id: "contact", label: "Contact hub", icon: "bi-life-preserver" },
  { id: "database", label: "Database", icon: "bi-database" },
  { id: "sections", label: "Home sections", icon: "bi-grid-1x2" },
];

export default function AdminSettingsPage() {
  const [tab, setTab] = useState("store");
  const store = useStoreSettings();
  const pay = usePaymentSettings();
  const announcement = useAnnouncement();
  const campaign = useCampaignBanner();
  const contact = useContactHub();
  const payme = usePayMe();

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Site configuration</p>
        <h1 className="font-display text-xl font-bold sm:text-2xl">Settings</h1>
        <p className="text-[13px] text-muted-foreground">Store behaviour, payments, announcement bar and campaign banner — all saved live.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="pill-tab"
            data-active={tab === t.id}
            onClick={() => { playSfx("swipe"); setTab(t.id); }}
          >
            <i className={t.icon} aria-hidden /> {t.label}
          </button>
        ))}
      </div>

      {tab === "store" && <StoreTab store={store} />}
      {tab === "payments" && <PaymentsTab pay={pay} payme={payme} />}
      {tab === "announcement" && <AnnouncementTab announcement={announcement} />}
      {tab === "campaign" && <CampaignTab campaign={campaign} />}
      {tab === "contact" && <ContactTab contact={contact} />}
      {tab === "database" && <DatabaseTab />}
      {tab === "sections" && <SectionsTab />}
    </div>
  );
}

/* ─── shared bits ───────────────────────────────────────────────────────── */

/** Small error notice using the styled AlertDialog host (no native alert). */
async function notice(message: string) {
  await confirmAction({
    title: "Upload failed",
    description: message,
    confirmLabel: "OK",
    cancelLabel: "Close",
    icon: "bi-exclamation-octagon",
  });
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  hint,
  area,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: string;
  area?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[12.5px] font-semibold text-muted-foreground">{label}</label>
      {area ? (
        <textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[color-mix(in_srgb,var(--signal)_55%,var(--input))]"
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[color-mix(in_srgb,var(--signal)_55%,var(--input))]"
        />
      )}
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <button
      type="button"
      onClick={() => { playSfx("pop"); onChange(!checked); }}
      className={cn(
        "flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors",
        checked ? "border-[color-mix(in_srgb,var(--signal)_45%,transparent)] bg-[color-mix(in_srgb,var(--signal)_6%,transparent)]" : "border-[var(--frame-outline)]"
      )}
    >
      <span>
        <span className="text-[13.5px] font-semibold">{label}</span>
        {hint ? <span className="block text-[11.5px] text-muted-foreground">{hint}</span> : null}
      </span>
      <span className={cn("relative h-5.5 w-10 rounded-full transition-colors", checked ? "" : "bg-[color-mix(in_srgb,var(--foreground)_15%,transparent)]")} style={checked ? { background: "linear-gradient(var(--cta-top), var(--cta-bottom))" } : {}}>
        <span className={cn("absolute top-0.5 size-4.5 rounded-full bg-white shadow transition-all", checked ? "left-[calc(100%-1.25rem)]" : "left-0.5")} style={{ width: 18, height: 18 }} />
      </span>
    </button>
  );
}

function SaveBtn({ onSave, saving, saved, label = "Save" }: { onSave: () => void; saving: boolean; saved: boolean; label?: string }) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={onSave} className="btn-cta small" disabled={saving}>
        {saving ? "Saving…" : label}
      </button>
      {saved && <span className="text-[13px] text-emerald-400">Saved to Firebase.</span>}
    </div>
  );
}

function useSaveState() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const wrap = async (fn: () => Promise<void>) => {
    setSaving(true);
    try {
      await fn();
      setSaved(true);
      playSfx("success");
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };
  return { saving, saved, wrap };
}

/* ─── store tab ─────────────────────────────────────────────────────────── */

function StoreTab({ store }: { store: ReturnType<typeof useStoreSettings> }) {
  const [form, setForm] = useSyncedState(store);
  const { saving, saved, wrap } = useSaveState();

  return (
    <div className="admin-card space-y-5 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Store name" value={form.storeName || ""} onChange={(v) => setForm({ ...form, storeName: v })} />
        <Field label="Order number prefix" value={form.orderPrefix || ""} onChange={(v) => setForm({ ...form, orderPrefix: v })} placeholder="ORD-" />
        <Field label="Currency code" value={form.currency || ""} onChange={(v) => setForm({ ...form, currency: v })} placeholder="BDT" />
        <Field label="Currency symbol" value={form.currencySymbol || ""} onChange={(v) => setForm({ ...form, currencySymbol: v })} placeholder="৳" />
        <Field label="Tax rate (%)" type="number" value={String(form.taxRate || 0)} onChange={(v) => setForm({ ...form, taxRate: Number(v) || 0 })} />
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Toggle label="Enable coupons" checked={form.enableCoupons !== false} onChange={(v) => setForm({ ...form, enableCoupons: v })} hint="Coupon box on checkout" />
        <Toggle label="Enable reviews" checked={form.enableReviews !== false} onChange={(v) => setForm({ ...form, enableReviews: v })} hint="Star reviews on product pages" />
      </div>
      <SaveBtn onSave={() => wrap(async () => { await dbSet("settings/store", form); })} saving={saving} saved={saved} />
    </div>
  );
}

/* ─── payments tab ──────────────────────────────────────────────────────── */

function PaymentsTab({ pay, payme }: { pay: ReturnType<typeof usePaymentSettings>; payme: ReturnType<typeof usePayMe> }) {
  const [form, setForm] = useSyncedState(pay);
  const [pm, setPm] = useSyncedState(payme);
  const { saving, saved, wrap } = useSaveState();

  const setChannel = (i: number, patch: Partial<ManualChannel>) =>
    setForm({ ...form, manual: { ...form.manual, channels: form.manual.channels.map((c, j) => (j === i ? { ...c, ...patch } : c)) } });

  const moveChannel = (i: number, dir: -1 | 1) => {
    const chs = [...form.manual.channels];
    const j = i + dir;
    if (j < 0 || j >= chs.length) return;
    [chs[i], chs[j]] = [chs[j], chs[i]];
    playSfx("swipe");
    setForm({ ...form, manual: { ...form.manual, channels: chs } });
  };

  const uploadQr = async (i: number, file: File) => {
    const res = await uploadMediaFile(file, "payment-qr");
    if (res.ok && res.url) setChannel(i, { qr: res.url });
    else void notice(res.error || "Upload failed");
  };

  const uploadLogo = async (i: number, file: File) => {
    const res = await uploadMediaFile(file, "payment-logos");
    if (res.ok && res.url) setChannel(i, { logo: res.url });
    else void notice(res.error || "Upload failed");
  };

  return (
    <div className="space-y-4">
      <div className="admin-card space-y-4 p-5 sm:p-6">
        <h2 className="font-display text-[16px] font-bold">Online Payment gateway</h2>
        <Toggle
          label="Online Payment enabled"
          checked={form.onlineEnabled !== false}
          onChange={(v) => setForm({ ...form, onlineEnabled: v })}
          hint="Hosted checkout via the gateway configured in Credentials"
        />
        <Field label="Checkout note" value={form.onlineNote || ""} onChange={(v) => setForm({ ...form, onlineNote: v })} hint="Shown next to the Online Payment option at checkout" />
        <p className="text-[12px] text-muted-foreground">
          Gateway credentials live in <strong>Credentials</strong>. The gateway is always displayed as &ldquo;Online Payment&rdquo; on the site.
        </p>
      </div>

      <div className="admin-card space-y-4 p-5 sm:p-6">
        <h2 className="font-display text-[16px] font-bold">Manual transfer channels</h2>
        <Toggle
          label="Manual transfers enabled"
          checked={form.manual.enabled !== false}
          onChange={(v) => setForm({ ...form, manual: { ...form.manual, enabled: v } })}
          hint="Customers send money then submit a transaction ID"
        />
        <Toggle
          label="Pause manual payments"
          checked={form.manual.paused === true}
          onChange={(v) => setForm({ ...form, manual: { ...form.manual, paused: v } })}
          hint="Shows the paused note at checkout"
        />
        <Field label="Instructions" value={form.manual.instructions || ""} onChange={(v) => setForm({ ...form, manual: { ...form.manual, instructions: v } })} area />
        <Field label="Paused note" value={form.manual.pausedNote || ""} onChange={(v) => setForm({ ...form, manual: { ...form.manual, pausedNote: v } })} />

        <div className="space-y-3">
          {(form.manual.channels || []).map((c, i) => (
            <div key={c.id || i} className="grid gap-3 rounded-2xl border border-[var(--frame-outline)] p-4 sm:grid-cols-[1fr_1fr_auto]">
              <Field label="Channel name" value={c.name || ""} onChange={(v) => setChannel(i, { name: v })} placeholder="bKash" />
              <Field label="Number / account" value={c.number || ""} onChange={(v) => setChannel(i, { number: v })} placeholder="01XXXXXXXXX" />
              <div className="flex items-end gap-2">
                <button type="button" className="btn-frame small" onClick={() => moveChannel(i, -1)} disabled={i === 0} title="Move up">
                  <i className="bi-arrow-up" aria-hidden />
                </button>
                <button type="button" className="btn-frame small" onClick={() => moveChannel(i, 1)} disabled={i === form.manual.channels.length - 1} title="Move down">
                  <i className="bi-arrow-down" aria-hidden />
                </button>
                <button
                  type="button"
                  className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
                  onClick={() => setForm({ ...form, manual: { ...form.manual, channels: form.manual.channels.filter((_, j) => j !== i) } })}
                  title="Delete channel"
                >
                  <i className="bi-trash3" aria-hidden />
                </button>
              </div>
              <Field label="Instructions" value={c.instructions || ""} onChange={(v) => setChannel(i, { instructions: v })} placeholder="Send Money (Personal)" />
              <div className="flex items-end gap-2">
                <label className="btn-frame small cursor-pointer">
                  <i className="bi-image" aria-hidden /> Logo
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadLogo(i, e.target.files[0])} />
                </label>
                <label className="btn-frame small cursor-pointer">
                  <i className="bi-qr-code" aria-hidden /> QR
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadQr(i, e.target.files[0])} />
                </label>
              </div>
              <div className="flex items-center gap-3 sm:col-span-1">
                {c.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.logo} alt="" className="h-8 rounded-md border border-[var(--frame-outline)] bg-white object-contain px-1" />
                ) : (
                  <span className="text-[11px] text-muted-foreground">No logo (name shows as text)</span>
                )}
                {c.qr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.qr} alt="" className="h-14 rounded-lg bg-white object-contain p-1" />
                ) : null}
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn-frame small"
            onClick={() =>
              setForm({
                ...form,
                manual: {
                  ...form.manual,
                  channels: [...form.manual.channels, { id: `ch-${Date.now()}`, name: "New channel", number: "", instructions: "", enabled: true }],
                },
              })
            }
          >
            <i className="bi-plus" aria-hidden /> Add channel
          </button>
        </div>
      </div>

      {/* accepted-method logo strip — footer + checkout */}
      <div className="admin-card space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="font-display text-[16px] font-bold">Payment method logos</h2>
          <p className="text-[12px] text-muted-foreground">
            Shown on the checkout &ldquo;Online Payment&rdquo; option and in the site footer. Add, edit, delete and reorder freely.
          </p>
        </div>
        <div className="space-y-3">
          {(form.logos || []).map((l, i) => (
            <div key={l.id || i} className="grid items-end gap-3 rounded-2xl border border-[var(--frame-outline)] p-4 sm:grid-cols-[1fr_1.4fr_auto_auto_auto_auto]">
              <Field label="Name" value={l.name || ""} onChange={(v) => setForm({ ...form, logos: (form.logos || []).map((x, j) => (j === i ? { ...x, name: v } : x)) })} placeholder="VISA" />
              <Field
                label="Image URL"
                value={l.image || ""}
                onChange={(v) => setForm({ ...form, logos: (form.logos || []).map((x, j) => (j === i ? { ...x, image: v } : x)) })}
                placeholder="https://… or data:image/…"
              />
              <label className="btn-frame small cursor-pointer">
                <i className="bi-upload" aria-hidden /> Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await uploadMediaFile(f, "payment-logos");
                    if (res.ok && res.url) setForm({ ...form, logos: (form.logos || []).map((x, j) => (j === i ? { ...x, image: res.url as string } : x)) });
                    else void notice(res.error || "Upload failed");
                  }}
                />
              </label>
              <button
                type="button"
                className="btn-frame small"
                onClick={() => {
                  const ls = [...(form.logos || [])];
                  const j = i - 1;
                  if (j < 0) return;
                  [ls[i], ls[j]] = [ls[j], ls[i]];
                  playSfx("swipe");
                  setForm({ ...form, logos: ls });
                }}
                disabled={i === 0}
                title="Move earlier"
              >
                <i className="bi-arrow-up" aria-hidden />
              </button>
              <button
                type="button"
                className="btn-frame small"
                onClick={() => {
                  const ls = [...(form.logos || [])];
                  const j = i + 1;
                  if (j >= ls.length) return;
                  [ls[i], ls[j]] = [ls[j], ls[i]];
                  playSfx("swipe");
                  setForm({ ...form, logos: ls });
                }}
                disabled={i === (form.logos || []).length - 1}
                title="Move later"
              >
                <i className="bi-arrow-down" aria-hidden />
              </button>
              <button
                type="button"
                className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
                onClick={() => setForm({ ...form, logos: (form.logos || []).filter((_, j) => j !== i) })}
                title="Delete"
              >
                <i className="bi-trash3" aria-hidden />
              </button>
              {l.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.image} alt="" className="h-8 w-[60px] rounded-md border border-[var(--frame-outline)] bg-white object-contain px-1 sm:col-span-6" />
              ) : null}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-frame small"
              onClick={() => setForm({ ...form, logos: [...(form.logos || []), { id: genId("pl"), name: "New method", image: PAY_LOGO_DEFAULTS.card, enabled: true }] })}
            >
              <i className="bi-plus" aria-hidden /> Add logo
            </button>
            {(form.logos || []).length === 0 && (
              <button
                type="button"
                className="btn-frame small"
                onClick={() =>
                  setForm({
                    ...form,
                    logos: [
                      { id: genId("pl"), name: "bKash", image: PAY_LOGO_DEFAULTS.bkash, enabled: true },
                      { id: genId("pl"), name: "Nagad", image: PAY_LOGO_DEFAULTS.nagad, enabled: true },
                      { id: genId("pl"), name: "VISA", image: PAY_LOGO_DEFAULTS.visa, enabled: true },
                      { id: genId("pl"), name: "Mastercard", image: PAY_LOGO_DEFAULTS.mastercard, enabled: true },
                    ],
                  })
                }
              >
                <i className="bi-magic" aria-hidden /> Insert default set
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="admin-card space-y-4 p-5 sm:p-6">
        <h2 className="font-display text-[16px] font-bold">Home &ldquo;Pay me&rdquo; card</h2>
        <Toggle label="Show on home" checked={pm.enabled !== false} onChange={(v) => setPm({ ...pm, enabled: v })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" value={pm.title || ""} onChange={(v) => setPm({ ...pm, title: v })} />
          <Field label="Details link" value={pm.detailsHref || ""} onChange={(v) => setPm({ ...pm, detailsHref: v })} placeholder="/pay" />
        </div>
        <Field label="Description" value={pm.description || ""} onChange={(v) => setPm({ ...pm, description: v })} area />
        <Field label="Method pills (comma separated)" value={(pm.methodsLabel || []).join(", ")} onChange={(v) => setPm({ ...pm, methodsLabel: v.split(",").map((s) => s.trim()).filter(Boolean) })} />
        <label className="btn-frame small w-fit cursor-pointer">
          <i className="bi-image" aria-hidden /> Upload QR
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const res = await uploadMediaFile(f, "payment-qr");
              if (res.ok && res.url) setPm({ ...pm, qr: res.url });
              else void notice(res.error || "Upload failed");
            }}
          />
        </label>
        {pm.qr ? <img src={pm.qr} alt="" className="h-20 rounded-lg bg-white object-contain p-1" /> : null}
      </div>

      <SaveBtn
        onSave={() =>
          wrap(async () => {
            await dbSet("settings/payment", form);
            await dbSet("settings/payme", pm);
          })
        }
        saving={saving}
        saved={saved}
        label="Save payments"
      />
    </div>
  );
}

/* ─── announcement tab ──────────────────────────────────────────────────── */

function AnnouncementTab({ announcement }: { announcement: ReturnType<typeof useAnnouncement> }) {
  const [form, setForm] = useSyncedState(announcement);
  const { saving, saved, wrap } = useSaveState();

  return (
    <div className="admin-card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-[16px] font-bold">Announcement bar</h2>
      <Toggle label="Show announcement bar" checked={form.enabled !== false} onChange={(v) => setForm({ ...form, enabled: v })} hint="Glowing bar above the navbar with live countdown" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Emoji" value={form.emoji || ""} onChange={(v) => setForm({ ...form, emoji: v })} placeholder="🎄" />
        <Field label="Price pill" value={form.priceLabel || ""} onChange={(v) => setForm({ ...form, priceLabel: v })} placeholder="৳698" />
        <Field label="Link" value={form.href || ""} onChange={(v) => setForm({ ...form, href: v })} placeholder="/service" />
        <Field label="Countdown ends at" type="datetime-local" value={(form.countdownEndsAt || "").slice(0, 16)} onChange={(v) => setForm({ ...form, countdownEndsAt: v ? new Date(v).toISOString() : "" })} hint="Leave empty to hide the countdown" />
      </div>
      <Field label="Message" value={form.message || ""} onChange={(v) => setForm({ ...form, message: v })} placeholder="Winter Offer — Web Development packages" />
      <SaveBtn onSave={() => wrap(async () => { await dbSet("settings/announcement", form); })} saving={saving} saved={saved} />
    </div>
  );
}

/* ─── campaign tab ──────────────────────────────────────────────────────── */

function CampaignTab({ campaign }: { campaign: ReturnType<typeof useCampaignBanner> }) {
  const [form, setForm] = useSyncedState(campaign);
  const { saving, saved, wrap } = useSaveState();

  return (
    <div className="admin-card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-[16px] font-bold">Campaign / offer banner</h2>
      <Toggle label="Show offer banner" checked={form.enabled !== false} onChange={(v) => setForm({ ...form, enabled: v })} hint="Red gradient banner on home & services" />
      <Toggle label="Winter theme (snow drip + footer trees)" checked={form.drip === true} onChange={(v) => setForm({ ...form, drip: v })} hint="Seasonal snow drip on the offer banner and the pine-tree edge above the footer — OFF by default" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-[12.5px] font-semibold text-muted-foreground">Theme</label>
          <select
            value={form.theme || "red"}
            onChange={(e) => setForm({ ...form, theme: e.target.value as "red" | "gold" })}
            className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none"
          >
            <option value="red">Red offer</option>
            <option value="gold">Gold campaign</option>
          </select>
        </div>
        <Field label="Emoji" value={form.emoji || ""} onChange={(v) => setForm({ ...form, emoji: v })} placeholder="🔔" />
        <Field label="Badge label" value={form.badgeLabel || ""} onChange={(v) => setForm({ ...form, badgeLabel: v })} placeholder="Limited time" hint="Small tracked chip beside the emoji" />
        <Field label="Countdown ends at" type="datetime-local" value={(form.countdownEndsAt || "").slice(0, 16)} onChange={(v) => setForm({ ...form, countdownEndsAt: v ? new Date(v).toISOString() : "" })} hint="Live countdown in the banner — leave empty to hide. Any season, any date." />
        <Field label="Countdown prefix" value={form.countdownPrefix || ""} onChange={(v) => setForm({ ...form, countdownPrefix: v })} placeholder="Offer ends in" />
        <Field label="CTA label" value={form.ctaLabel || ""} onChange={(v) => setForm({ ...form, ctaLabel: v })} />
        <Field label="CTA link" value={form.ctaHref || ""} onChange={(v) => setForm({ ...form, ctaHref: v })} />
        <Field label="Secondary label" value={form.secondaryLabel || ""} onChange={(v) => setForm({ ...form, secondaryLabel: v })} />
        <Field label="Secondary link" value={form.secondaryHref || ""} onChange={(v) => setForm({ ...form, secondaryHref: v })} />
      </div>
      <Field label="Title" value={form.title || ""} onChange={(v) => setForm({ ...form, title: v })} placeholder="The Winter offer is here." />
      <Field label="Subtitle" value={form.subtitle || ""} onChange={(v) => setForm({ ...form, subtitle: v })} area />
      <label className="btn-frame small w-fit cursor-pointer">
        <i className="bi-image" aria-hidden /> Upload banner image
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const res = await uploadMediaFile(f, "campaign");
            if (res.ok && res.url) setForm({ ...form, image: res.url });
            else void notice(res.error || "Upload failed");
          }}
        />
      </label>
      {form.image ? (
        <div className="flex items-center gap-3">
          <img src={form.image} alt="" className="h-20 rounded-xl border border-[var(--frame-outline)] object-cover" />
          <button type="button" className="btn-frame small !text-[var(--signal)]" onClick={() => setForm({ ...form, image: "" })}>Remove</button>
        </div>
      ) : null}
      <SaveBtn onSave={() => wrap(async () => { await dbSet("settings/campaign", form); })} saving={saving} saved={saved} />
    </div>
  );
}

/* ─── contact hub tab ───────────────────────────────────────────────────── */

function ContactTab({ contact }: { contact: ReturnType<typeof useContactHub> }) {
  const [form, setForm] = useSyncedState(contact);
  const { saving, saved, wrap } = useSaveState();

  return (
    <div className="admin-card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-[16px] font-bold">Contact &amp; support hub</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Eyebrow" value={form.eyebrow || ""} onChange={(v) => setForm({ ...form, eyebrow: v })} />
        <Field label="Title" value={form.title || ""} onChange={(v) => setForm({ ...form, title: v })} />
        <Field label="Email button (mailto)" value={form.emailButton || ""} onChange={(v) => setForm({ ...form, emailButton: v })} placeholder="support@mdmubarok.com" />
      </div>
      <Field label="Subtitle" value={form.subtitle || ""} onChange={(v) => setForm({ ...form, subtitle: v })} />
      <div className="space-y-3">
        <p className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground">Info tiles</p>
        {(form.infoTiles || []).map((t, i) => (
          <div key={t.id || i} className="grid gap-3 rounded-2xl border border-[var(--frame-outline)] p-4 sm:grid-cols-[1fr_1.2fr_1fr_auto]">
            <Field label="Label" value={t.label || ""} onChange={(v) => setForm({ ...form, infoTiles: form.infoTiles.map((x, j) => (j === i ? { ...x, label: v } : x)) })} />
            <Field label="Value" value={t.value || ""} onChange={(v) => setForm({ ...form, infoTiles: form.infoTiles.map((x, j) => (j === i ? { ...x, value: v } : x)) })} />
            <Field label="Note" value={t.note || ""} onChange={(v) => setForm({ ...form, infoTiles: form.infoTiles.map((x, j) => (j === i ? { ...x, note: v } : x)) })} />
            <div className="flex items-end">
              <button
                type="button"
                className="btn-frame small !border-[color-mix(in_srgb,var(--signal)_40%,transparent)] !text-[var(--signal)]"
                onClick={() => setForm({ ...form, infoTiles: form.infoTiles.filter((_, j) => j !== i) })}
              >
                <i className="bi-trash3" aria-hidden />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          className="btn-frame small"
          onClick={() => setForm({ ...form, infoTiles: [...(form.infoTiles || []), { id: `t-${Date.now()}`, label: "LABEL", value: "Value", note: "" }] })}
        >
          <i className="bi-plus" aria-hidden /> Add tile
        </button>
      </div>
      <SaveBtn onSave={() => wrap(async () => { await dbSet("settings/contact-hub", form); })} saving={saving} saved={saved} />
    </div>
  );
}

/* ─── home sections tab (presentation styles) ───────────────────────────── */

function SectionsTab() {
  const styles = useSectionStyles();
  const [form, setForm] = useSyncedState<SectionStyles>(styles);
  const { saving, saved, wrap } = useSaveState();

  const options: { id: SectionStyles["servicesStyle"]; label: string; icon: string; blurb: string }[] = [
    { id: "slider", label: "Lens card slider", icon: "bi-vinyl-fill", blurb: "Curved glass-lens carousel with drag, swipe and dots (Magic UI style)" },
    { id: "marquee", label: "Digital products scroll", icon: "bi-arrow-left-right", blurb: "Continuous marquee — same scrolling as the Ready-made digital products row" },
  ];

  return (
    <div className="admin-card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-[16px] font-bold">Services section card style</h2>
      <p className="text-[12.5px] text-muted-foreground">
        Choose how the home page &ldquo;Services built for results&rdquo; cards scroll. Everything is stored in
        <code className="mx-1 rounded bg-muted px-1">settings/sections</code> and goes live instantly.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => {
          const active = form.servicesStyle === o.id;
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => { playSfx("swipe"); setForm({ ...form, servicesStyle: o.id }); }}
              className={cn(
                "rounded-2xl border p-4 text-left transition-all",
                active
                  ? "border-[color-mix(in_srgb,var(--signal)_55%,transparent)] bg-[color-mix(in_srgb,var(--signal)_8%,transparent)] shadow-[0_8px_24px_color-mix(in_srgb,var(--signal)_18%,transparent)]"
                  : "border-[var(--frame-outline)] hover:border-[color-mix(in_srgb,var(--foreground)_25%,transparent)]"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[13.5px] font-bold">
                  <i className={o.icon} aria-hidden /> {o.label}
                </span>
                {active && <i className="bi-check-circle-fill text-[15px] text-[var(--signal)]" aria-hidden />}
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">{o.blurb}</p>
            </button>
          );
        })}
      </div>
      <div className="border-t border-[var(--frame-outline)] pt-4">
        <Toggle
          label="Footer winter trees"
          checked={form.footerTrees === true}
          onChange={(v) => setForm({ ...form, footerTrees: v })}
          hint="Seasonal pine-tree + snow edge above the footer — OFF by default"
        />
      </div>
      <SaveBtn onSave={() => wrap(async () => { await dbSet("settings/sections", form); })} saving={saving} saved={saved} />
    </div>
  );
}

/* ─── database tab ──────────────────────────────────────────────────────── */

function DatabaseTab() {
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState("");
  const [bridgeEmail, setBridgeEmail] = useState("");
  const [bridgeSaved, setBridgeSaved] = useState(false);

  useEffect(() => {
    dbGet<string>("settings/bridgeEmail").then((v) => setBridgeEmail(v || ""));
  }, []);

  return (
    <div className="space-y-4">
      <div className="admin-card space-y-3 p-5 sm:p-6">
        <h2 className="font-display text-[16px] font-bold">Webhook bridge user</h2>
        <p className="text-[12.5px] text-muted-foreground">
          Email of the Firebase Auth user that <code>ppbridge.php</code> signs in with to update orders after a payment webhook.
        </p>
        <div className="flex max-w-md gap-2">
          <input
            type="email"
            value={bridgeEmail}
            onChange={(e) => setBridgeEmail(e.target.value)}
            placeholder="bridge@yourdomain.com"
            className="flex-1 rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3.5 py-2.5 text-[13.5px] outline-none"
          />
          <button
            type="button"
            className="btn-cta small"
            onClick={async () => {
              await dbSet("settings/bridgeEmail", bridgeEmail.trim() ? bridgeEmail.trim().toLowerCase() : null);
              setBridgeSaved(true);
              playSfx("success");
              setTimeout(() => setBridgeSaved(false), 2500);
            }}
          >
            Save
          </button>
        </div>
        {bridgeSaved && <span className="text-[13px] text-emerald-400">Saved.</span>}
      </div>

      <div className="admin-card space-y-3 p-5 sm:p-6">
        <h2 className="font-display text-[16px] font-bold">Seed default content</h2>
        <p className="text-[12.5px] text-muted-foreground">
          Writes the default site content, catalog, settings and feature defaults into the database so everything becomes editable from the admin panel.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn-cta small"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                await seedDefaultsToRTDB();
                setSeedMsg("Default content seeded — refresh the website to see it.");
                playSfx("success");
              } catch (err) {
                setSeedMsg(`Seeding failed: ${(err as Error).message}`);
                playSfx("error");
              } finally {
                setSeeding(false);
              }
            }}
          >
            {seeding ? "Seeding…" : "Seed default content"}
          </button>
          {seedMsg && <span className="text-[13px]">{seedMsg}</span>}
        </div>
        <p className="flex items-start gap-2 text-[11.5px] text-muted-foreground">
          <i className="bi-exclamation-triangle mt-0.5" aria-hidden />
          Security note: apply the recommended Realtime Database rules from <code className="mx-1 rounded bg-muted px-1">database.rules.json</code> after initial setup.
        </p>
      </div>
    </div>
  );
}
