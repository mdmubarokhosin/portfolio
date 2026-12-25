"use client";

import { useEffect, useMemo, useState, useCallback, createContext, useContext, ReactNode } from "react";
import {
  ref,
  get,
  set,
  update,
  remove,
  push,
  onValue,
  serverTimestamp,
} from "firebase/database";
import { db, DATABASE_URL } from "./firebase";
import type {
  SiteData,
  Product,
  Service,
  Order,
  Coupon,
  BlogPost,
  UserProfile,
  AdminRecord,
  Message,
  MediaItem,
  StoreSettings,
  Credentials,
  Review,
  Announcement,
  CampaignBanner,
  SponsorStrip,
  AffiliateCard,
  PayMeSettings,
  GuideStep,
  LegalDoc,
  ContactHubSettings,
  PaymentSettings,
  SponsorPlan,
  SponsorApplication,
  StudioSection,
  SectionStyles,
} from "./types";
import {
  DEFAULT_SITE,
  DEFAULT_STORE,
  DEFAULT_CREDENTIALS,
  DEFAULT_PRODUCTS,
  DEFAULT_SERVICES,
  DEFAULT_ANNOUNCEMENT,
  DEFAULT_CAMPAIGN,
  DEFAULT_SPONSOR_STRIP,
  DEFAULT_AFFILIATES,
  DEFAULT_PAYME,
  DEFAULT_GUIDE_STEPS,
  DEFAULT_LEGAL_DOCS,
  DEFAULT_CONTACT_HUB,
  DEFAULT_SPONSOR_PLANS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_COPY,
  DEFAULT_STUDIO_SECTIONS,
  DEFAULT_SECTION_STYLES,
} from "./defaults";

// ─── helpers ──────────────────────────────────────────────────────────────────

export function isObjectMap(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

export function toList<T extends { id?: string; order?: number }>(
  value: unknown,
  fallback: T[] = []
): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!isObjectMap(value)) return fallback;
  return Object.entries(value)
    .map(([id, item]) => ({ ...(item as object), id } as unknown as T))
    .sort((a, b) => {
      const oa = typeof a.order === "number" ? a.order : 9999;
      const ob = typeof b.order === "number" ? b.order : 9999;
      return oa - ob || (String(a.id || "") < String(b.id || "") ? -1 : 1);
    });
}

export function toMap<T>(value: unknown, fallback: Record<string, T> = {}): Record<string, T> {
  if (!isObjectMap(value)) return fallback;
  return value as Record<string, T>;
}

export function mergeDeep<T>(fallback: T, remote: unknown): T {
  if (!isObjectMap(remote)) return fallback;
  const out: Record<string, unknown> = { ...(fallback as Record<string, unknown>) };
  for (const [k, v] of Object.entries(remote as Record<string, unknown>)) {
    if (v === null || v === undefined) continue;
    if (isObjectMap(v) && isObjectMap(out[k])) {
      out[k] = mergeDeep(out[k], v);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || `item-${Date.now()}`;
}

export function formatMoney(amount: number, symbol = "৳"): string {
  const n = Number(amount) || 0;
  return `${symbol}${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function formatDate(ts?: number | string): string {
  if (!ts) return "—";
  const d = new Date(typeof ts === "number" ? ts : ts.replace(/ /g, "T"));
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function genId(prefix = ""): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function newOrderNumber(): string {
  const t = Date.now().toString(36).toUpperCase().slice(-6);
  const r = Math.floor(Math.random() * 1000).toString().padStart(3, "0");
  return `ORD-${t}${r}`;
}

// ─── node hooks ───────────────────────────────────────────────────────────────

export function useNodeValue<T = unknown>(path: string, fallback: T | null = null): {
  value: T | null;
  loading: boolean;
} {
  const [value, setValue] = useState<T | null>(fallback);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const unsub = onValue(
      ref(db(), path),
      (snap) => setValue((snap.val() as T) ?? fallback),
      (err) => {
        console.warn(`RTDB ${path}:`, err.message);
        setValue(fallback);
        setLoading(false);
      }
    );
    setLoading(false);
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return { value, loading };
}

/**
 * State that follows an external (RTDB-derived) value while still allowing
 * local edits — the React-endorsed "adjust state during render" pattern.
 * Replaces the old `useEffect(() => setForm(external), [external])` which
 * cascaded renders on every keystroke.
 */
export function useSyncedState<T>(
  external: T
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(external);
  const [lastExternal, setLastExternal] = useState<T>(external);
  if (lastExternal !== external) {
    setLastExternal(external);
    setState(external);
  }
  return [state, setState];
}

// ─── site data ────────────────────────────────────────────────────────────────

/**
 * Site data — STABLE references: the merged object is memoized on the raw
 * RTDB values, so admin editors can safely sync their local form from it in
 * a useEffect without re-triggering an update loop on every render.
 */
export function useSiteData(): SiteData {
  const identity = useNodeValue("site/identity");
  const navbar = useNodeValue("site/navbar");
  const socials = useNodeValue("site/socials");
  const home = useNodeValue("site/home");
  const about = useNodeValue("site/about");
  const contact = useNodeValue("site/contact");
  const skills = useNodeValue("skills");
  const experiences = useNodeValue("experiences");
  const education = useNodeValue("education");
  const projects = useNodeValue("projects");
  const testimonials = useNodeValue("testimonials");

  return useMemo<SiteData>(
    () => ({
      identity: mergeDeep(DEFAULT_SITE.identity, identity.value),
      navbar: toList(navbar.value, DEFAULT_SITE.navbar).filter((n) => n.enabled !== false),
      socials: toList(socials.value, DEFAULT_SITE.socials).filter((s) => s.enabled !== false),
      home: mergeDeep(DEFAULT_SITE.home, home.value),
      about: mergeDeep(DEFAULT_SITE.about, about.value),
      contact: mergeDeep(DEFAULT_SITE.contact, contact.value),
      skills: toList(skills.value, DEFAULT_SITE.skills),
      experiences: toList(experiences.value, DEFAULT_SITE.experiences),
      education: toList(education.value, DEFAULT_SITE.education),
      projects: toList(projects.value, DEFAULT_SITE.projects),
      testimonials: toList(testimonials.value, DEFAULT_SITE.testimonials),
    }),
    [
      identity.value,
      navbar.value,
      socials.value,
      home.value,
      about.value,
      contact.value,
      skills.value,
      experiences.value,
      education.value,
      projects.value,
      testimonials.value,
    ]
  );
}

// ─── store hooks ──────────────────────────────────────────────────────────────

export function useStoreSettings(): StoreSettings {
  const { value } = useNodeValue("settings/store");
  return useMemo(() => mergeDeep(DEFAULT_STORE, value), [value]);
}

export function useProducts(): { products: Product[]; loading: boolean } {
  const { value, loading } = useNodeValue("products");
  const products = useMemo(
    () =>
      toList<Record<string, unknown> & { order?: number }>(value).map(
        (p) => p as unknown as Product
      ),
    [value]
  );
  return {
    products: loading ? [] : products.length ? products : (DEFAULT_PRODUCTS as Product[]),
    loading,
  };
}

export function useServices(): { services: Service[]; loading: boolean } {
  const { value, loading } = useNodeValue("services");
  const services = useMemo(
    () =>
      toList<Record<string, unknown> & { order?: number }>(value).map(
        (s) => s as unknown as Service
      ),
    [value]
  );
  return {
    services: loading ? [] : services.length ? services : (DEFAULT_SERVICES as unknown as Service[]),
    loading,
  };
}

export function useBlogPosts(): BlogPost[] {
  const { value } = useNodeValue("blog");
  return useMemo(
    () =>
      toList<Record<string, unknown> & { order?: number }>(value)
        .map((b) => b as unknown as BlogPost)
        .filter((b) => b.status !== "draft"),
    [value]
  );
}

export function useOrders(): Record<string, Order> {
  const { value } = useNodeValue("orders");
  return useMemo(() => toMap<Order>(value), [value]);
}

export function useCoupons(): Record<string, Coupon> {
  const { value } = useNodeValue("coupons");
  return useMemo(() => toMap<Coupon>(value), [value]);
}

export function useCredentials(): Credentials {
  const { value } = useNodeValue("settings/credentials");
  return useMemo(() => mergeDeep(DEFAULT_CREDENTIALS, value), [value]);
}

export function useMessages(): Record<string, Message> {
  const { value } = useNodeValue("messages");
  return useMemo(() => toMap<Message>(value), [value]);
}

export function useMedia(): Record<string, MediaItem> {
  const { value } = useNodeValue("media");
  return useMemo(() => toMap<MediaItem>(value), [value]);
}

export function useUsers(): Record<string, UserProfile> {
  const { value } = useNodeValue("users");
  return useMemo(() => {
    const raw = toMap<UserProfile>(value);
    const out: Record<string, UserProfile> = {};
    for (const [uid, u] of Object.entries(raw)) {
      if (u && typeof u === "object" && (u.email || u.name)) {
        out[uid] = { ...u, uid };
      }
    }
    return out;
  }, [value]);
}

export function useAdmins(): Record<string, AdminRecord> {
  const { value } = useNodeValue("admins");
  return useMemo(() => toMap<AdminRecord>(value), [value]);
}

export function useReviews(): Record<string, Review> {
  const { value } = useNodeValue("reviews");
  return useMemo(() => toMap<Review>(value), [value]);
}

// ─── platform feature hooks (mojahidx-style) ─────────────────────────────────

export function useAnnouncement(): Announcement {
  const { value } = useNodeValue("settings/announcement");
  return useMemo(() => mergeDeep(DEFAULT_ANNOUNCEMENT as unknown as Announcement, value), [value]);
}

export function useCampaignBanner(): CampaignBanner {
  const { value } = useNodeValue("settings/campaign");
  return useMemo(() => mergeDeep(DEFAULT_CAMPAIGN as unknown as CampaignBanner, value), [value]);
}

export function useSponsorStrip(): SponsorStrip[] {
  const { value } = useNodeValue("sponsors-strip");
  return useMemo(
    () =>
      toList<SponsorStrip & { order?: number }>(value, DEFAULT_SPONSOR_STRIP as SponsorStrip[]).filter(
        (s) => s.enabled !== false
      ),
    [value]
  );
}

export function useAffiliates(): AffiliateCard[] {
  const { value } = useNodeValue("affiliates");
  return useMemo(
    () =>
      toList<AffiliateCard & { order?: number }>(value, DEFAULT_AFFILIATES as AffiliateCard[]).filter(
        (a) => a.enabled !== false
      ),
    [value]
  );
}

export function usePayMe(): PayMeSettings {
  const { value } = useNodeValue("settings/payme");
  return useMemo(() => mergeDeep(DEFAULT_PAYME as unknown as PayMeSettings, value), [value]);
}

export function useGuideSteps(): GuideStep[] {
  const { value } = useNodeValue("guide");
  return useMemo(() => toList<GuideStep & { order?: number }>(value, DEFAULT_GUIDE_STEPS as GuideStep[]), [value]);
}

export function useLegalDocs(): LegalDoc[] {
  const { value } = useNodeValue("legal");
  return useMemo(() => toList<LegalDoc & { order?: number }>(value, DEFAULT_LEGAL_DOCS as LegalDoc[]), [value]);
}

export function useContactHub(): ContactHubSettings {
  const { value } = useNodeValue("settings/contact-hub");
  return useMemo(() => mergeDeep(DEFAULT_CONTACT_HUB as unknown as ContactHubSettings, value), [value]);
}

export function usePaymentSettings(): PaymentSettings {
  const { value } = useNodeValue("settings/payment");
  return useMemo(() => mergeDeep(DEFAULT_PAYMENT_SETTINGS as unknown as PaymentSettings, value), [value]);
}

export function useSponsorPlans(): SponsorPlan[] {
  const { value } = useNodeValue("sponsor-plans");
  return useMemo(
    () =>
      toList<SponsorPlan & { order?: number }>(value, DEFAULT_SPONSOR_PLANS as SponsorPlan[]).filter(
        (p) => p.enabled !== false
      ),
    [value]
  );
}

export function useSponsorApplications(): Record<string, SponsorApplication> {
  const { value } = useNodeValue("sponsor-applications");
  return useMemo(() => toMap<SponsorApplication>(value), [value]);
}

/**
 * A-to-Z UI copy. Reads `settings/copy` and deep-merges over DEFAULT_COPY.
 * Empty string values keep the default (so clearing a field in the admin
 * panel restores the built-in text instead of blanking the UI).
 */
export function useCopy(): Record<string, string> {
  const { value } = useNodeValue("settings/copy");
  return useMemo(() => {
    if (!isObjectMap(value)) return DEFAULT_COPY;
    const out: Record<string, string> = { ...DEFAULT_COPY };
    for (const [k, v] of Object.entries(value)) {
      if (typeof v === "string" && v.trim() !== "") out[k] = v;
      else if (typeof v === "string" && v === "" && k in DEFAULT_COPY) out[k] = DEFAULT_COPY[k];
    }
    return out;
  }, [value]);
}

export function useMyOrders(userId?: string): Order[] {
  const orders = useOrders();
  return useMemo(() => {
    const list = Object.entries(orders)
      .map(([id, o]) => ({ ...o, id }))
      .filter((o) => (userId ? o.userId === userId : true));
    return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [orders, userId]);
}

export interface NotificationItem {
  title: string;
  body?: string;
  href?: string;
  tone?: string;
  read?: boolean;
  at: number;
}

export function useNotifications(userId?: string): (NotificationItem & { id: string })[] {
  const { value } = useNodeValue(`notifications/${userId || "anon"}`);
  return useMemo(
    () =>
      Object.entries(toMap<NotificationItem>(value))
        .map(([id, n]) => ({ ...n, id }))
        .sort((a, b) => (b.at || 0) - (a.at || 0)),
    [value]
  );
}

export async function markNotificationsRead(userId: string) {
  const snap = await dbGet<Record<string, NotificationItem>>(`notifications/${userId}`);
  if (!snap) return;
  const updates: Record<string, unknown> = {};
  for (const [k, n] of Object.entries(snap)) {
    if (n && !n.read) updates[`${k}/read`] = true;
  }
  if (Object.keys(updates).length) await dbUpdate(`notifications/${userId}`, updates);
}

// ─── write helpers ────────────────────────────────────────────────────────────

export async function dbSet(path: string, value: unknown) {
  await set(ref(db(), path), value);
}

export async function dbUpdate(path: string, value: Record<string, unknown>) {
  await update(ref(db(), path), value);
}

export async function dbRemove(path: string) {
  await remove(ref(db(), path));
}

export async function dbPush(path: string, value: unknown): Promise<string> {
  const r = push(ref(db(), path));
  await set(r, value);
  return r.key as string;
}

export async function dbGet<T = unknown>(path: string): Promise<T | null> {
  const snap = await get(ref(db(), path));
  return (snap.val() as T) ?? null;
}

export async function saveWithId(
  basePath: string,
  id: string | null,
  value: Record<string, unknown>
) {
  const clean = Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined)
  );
  if (id) await dbSet(`${basePath}/${id}`, clean);
  else await dbPush(basePath, clean);
}

// ─── REST helpers for server routes ───────────────────────────────────────────

export const rtdbRestUrl = (path: string) => `${DATABASE_URL}/${path}.json`;

// ─── bootstrap helper: seed defaults into RTDB (used by admin panel) ──────────

export async function seedDefaultsToRTDB() {
  await dbSet("site", {
    identity: DEFAULT_SITE.identity,
    navbar: DEFAULT_SITE.navbar,
    socials: DEFAULT_SITE.socials,
    home: DEFAULT_SITE.home,
    about: DEFAULT_SITE.about,
    contact: DEFAULT_SITE.contact,
  });
  for (const s of DEFAULT_SITE.skills) await dbSet(`skills/${s.id}`, s);
  for (const e of DEFAULT_SITE.experiences) await dbSet(`experiences/${e.id}`, e);
  for (const e of DEFAULT_SITE.education) await dbSet(`education/${e.id}`, e);
  for (const p of DEFAULT_SITE.projects) await dbSet(`projects/${p.id}`, p);
  for (const t of DEFAULT_SITE.testimonials) await dbSet(`testimonials/${t.id}`, t);
  for (const p of DEFAULT_PRODUCTS) await dbSet(`products/${p.id}`, p);
  for (const s of DEFAULT_SERVICES) await dbSet(`services/${s.id}`, s);
  await dbSet("settings/store", DEFAULT_STORE);
  await dbSet("settings/announcement", DEFAULT_ANNOUNCEMENT);
  await dbSet("settings/campaign", DEFAULT_CAMPAIGN);
  await dbSet("settings/payme", DEFAULT_PAYME);
  await dbSet("settings/contact-hub", DEFAULT_CONTACT_HUB);
  await dbSet("settings/payment", DEFAULT_PAYMENT_SETTINGS);
  for (const s of DEFAULT_SPONSOR_STRIP) await dbSet(`sponsors-strip/${s.id}`, s);
  for (const a of DEFAULT_AFFILIATES) await dbSet(`affiliates/${a.id}`, a);
  for (const g of DEFAULT_GUIDE_STEPS) await dbSet(`guide/${g.id}`, g);
  for (const l of DEFAULT_LEGAL_DOCS) await dbSet(`legal/${l.id}`, l);
  for (const p of DEFAULT_SPONSOR_PLANS) await dbSet(`sponsor-plans/${p.id}`, p);
  for (const s of DEFAULT_STUDIO_SECTIONS) await dbSet(`studio-sections/${s.id}`, s);
  await dbSet("settings/copy", DEFAULT_COPY);
  await dbSet("settings/sections", DEFAULT_SECTION_STYLES);
}

// ─── studio sections + home section styles ───────────────────────────────────

/** "More from the studio" cards — fully admin-managed (add/edit/delete). */
export function useStudioSections(): StudioSection[] {
  const { value } = useNodeValue("studio-sections");
  return useMemo(
    () =>
      toList<StudioSection & { order?: number }>(value, DEFAULT_STUDIO_SECTIONS as StudioSection[]).filter(
        (s) => s.enabled !== false
      ),
    [value]
  );
}

/** Home-page section presentation styles (e.g. services card layout). */
export function useSectionStyles(): SectionStyles {
  const { value } = useNodeValue("settings/sections");
  return useMemo(
    () => ({
      servicesStyle: (value as SectionStyles)?.servicesStyle === "marquee" ? "marquee" : "slider",
      footerTrees: (value as SectionStyles)?.footerTrees === true,
    }),
    [value]
  );
}

// ─── order status presentation + event helper ────────────────────────────────

export const STATUS_META: Record<
  string,
  { label: string; tone: "green" | "red" | "amber" | "blue" | "gray"; icon: string; blurb?: string }
> = {
  pending: { label: "Awaiting payment", tone: "amber", icon: "bi-hourglass-split", blurb: "Order placed — complete the payment to start processing." },
  "on-hold": { label: "On hold", tone: "amber", icon: "bi-pause-circle", blurb: "Payment needs attention — check the payment note or resubmit your transaction ID." },
  processing: { label: "In progress", tone: "blue", icon: "bi-arrow-repeat", blurb: "Payment verified! Your order is queued for processing." },
  completed: { label: "Completed", tone: "green", icon: "bi-check2-circle", blurb: "Order completed successfully." },
  cancelled: { label: "Cancelled", tone: "red", icon: "bi-x-circle", blurb: "Order cancelled." },
  refunded: { label: "Refunded", tone: "gray", icon: "bi-arrow-counterclockwise", blurb: "Payment refunded." },
};

export function statusMeta(status?: string) {
  return STATUS_META[status || "pending"] || STATUS_META.pending;
}

/** Appends a timeline event into orders/{id}/flow/events. */
export async function pushOrderEvent(
  orderId: string,
  status: string,
  note?: string,
  by: "customer" | "admin" | "system" = "system"
) {
  const ev = { status, note: note || "", at: Date.now(), by };
  await dbPush(`orders/${orderId}/flow/events`, ev);
}

/** Adds a public notification for a user (shows in their dashboard). */
export async function pushNotification(
  userId: string,
  payload: { title: string; body?: string; href?: string; tone?: string }
) {
  await dbPush(`notifications/${userId}`, { ...payload, read: false, at: Date.now() });
}

// ─── cart context ─────────────────────────────────────────────────────────────

export interface CartLineLite {
  productId: string;
  type: "product" | "service";
  title: string;
  slug: string;
  price: number;
  qty: number;
  image?: string;
}

interface CartCtx {
  lines: CartLineLite[];
  add: (line: Omit<CartLineLite, "qty">, qty?: number) => void;
  remove: (productId: string) => void;
  setQty: (productId: string, qty: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
  isOpen: boolean;
  setOpen: (v: boolean) => void;
}

const CartContext = createContext<CartCtx | null>(null);
const CART_KEY = "mh-cart-v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLineLite[]>([]);
  const [isOpen, setOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time localStorage hydration
      if (raw) setLines(JSON.parse(raw));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time localStorage hydration
      setHydrated(true);
    } catch {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(CART_KEY, JSON.stringify(lines));
  }, [lines, hydrated]);

  const add = useCallback((line: Omit<CartLineLite, "qty">, qty = 1) => {
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.productId === line.productId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...prev, { ...line, qty }];
    });
    setOpen(true);
  }, []);

  const remove = useCallback((productId: string) => {
    setLines((prev) => prev.filter((l) => l.productId !== productId));
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    setLines((prev) =>
      qty <= 0
        ? prev.filter((l) => l.productId !== productId)
        : prev.map((l) => (l.productId === productId ? { ...l, qty } : l))
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);

  return (
    <CartContext.Provider
      value={{ lines, add, remove, setQty, clear, count, subtotal, isOpen, setOpen }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartCtx {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

// ─── server timestamp wrapper ─────────────────────────────────────────────────

export const nowTs = () => serverTimestamp();
export const timeNow = () => Date.now();
