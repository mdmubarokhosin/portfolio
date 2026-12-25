"use client";

/**
 * AdminNav — shadcn-Sidebar-style grouped navigation for the admin workspace.
 * Collapsible to an icon rail on desktop (with hover tooltips), off-canvas
 * sheet on mobile, live count badges and a storefront shortcut.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS: { href: string; icon: string; label: string; group: string; badge?: "orders" | "messages" | "sponsors"; hint?: string }[] = [
  { href: "/admin/dashboard", icon: "bi-speedometer2", label: "Dashboard", group: "Workspace", hint: "Overview & charts" },
  { href: "/admin/orders", icon: "bi-receipt", label: "Orders", group: "Workspace", badge: "orders", hint: "Verify payments & fulfil" },
  { href: "/admin/sponsors", icon: "bi-megaphone", label: "Sponsors", group: "Workspace", badge: "sponsors", hint: "Applications & placements" },
  { href: "/admin/products", icon: "bi-box-seam", label: "Products", group: "Catalog", hint: "Digital goods & files" },
  { href: "/admin/services", icon: "bi-briefcase", label: "Services", group: "Catalog", hint: "Packages & pricing" },
  { href: "/admin/coupons", icon: "bi-ticket-perforated", label: "Coupons", group: "Catalog", hint: "Discount codes" },
  { href: "/admin/users", icon: "bi-people", label: "Customers", group: "People", hint: "Accounts & roles" },
  { href: "/admin/messages", icon: "bi-envelope", label: "Messages", group: "People", badge: "messages", hint: "Inbox & legal docs" },
  { href: "/admin/blog", icon: "bi-journal-text", label: "Blog", group: "Content", hint: "Posts & drafts" },
  { href: "/admin/media", icon: "bi-images", label: "Media Library", group: "Content", hint: "GitHub + jsDelivr" },
  { href: "/admin/content", icon: "bi-layout-text-window-reverse", label: "Site Content", group: "Content", hint: "Every word & section" },
  { href: "/admin/settings", icon: "bi-sliders", label: "Settings", group: "System", hint: "Store, payments, offers" },
  { href: "/admin/credentials", icon: "bi-shield-lock", label: "Credentials", group: "System", hint: "Gateway & GitHub keys" },
  { href: "/admin/backup", icon: "bi-cloud-arrow-down", label: "Backup & Restore", group: "System", hint: "Full database export / import" },
  { href: "/admin/scan", icon: "bi-search", label: "Full Scan", group: "System", hint: "Find & delete unused data" },
];

const GROUP_META: Record<string, { icon: string }> = {
  Workspace: { icon: "bi-collection" },
  Catalog: { icon: "bi-tags" },
  People: { icon: "bi-person-badge" },
  Content: { icon: "bi-pencil-square" },
  System: { icon: "bi-gear" },
};

export function AdminNav({
  onNavigate,
  badges,
  collapsed = false,
}: {
  onNavigate?: () => void;
  badges?: { waiting?: number; unreadMessages?: number; pendingSponsors?: number };
  /** Icon-rail mode (desktop collapse) — labels hidden, tooltips shown. */
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const groups = Array.from(new Set(LINKS.map((l) => l.group)));

  const badgeFor = (b?: string) =>
    b === "orders" ? badges?.waiting : b === "messages" ? badges?.unreadMessages : b === "sponsors" ? badges?.pendingSponsors : 0;

  if (collapsed) {
    return (
      <nav className="flex flex-col items-center gap-1 px-2 pb-6 pt-1" aria-label="Admin sections">
        {LINKS.map((l) => {
          const active = pathname.startsWith(l.href);
          const badge = badgeFor(l.badge) || 0;
          return (
            <Link
              key={l.href}
              href={l.href}
              onClick={onNavigate}
              title={`${l.label}${l.hint ? ` — ${l.hint}` : ""}`}
              aria-label={l.label}
              className={cn(
                "group relative grid size-9 shrink-0 place-items-center rounded-xl text-[16px] transition-all",
                active
                  ? "text-white shadow-[0_4px_14px_color-mix(in_srgb,var(--signal)_35%,transparent)]"
                  : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
              )}
              style={active ? { background: "linear-gradient(100deg, var(--cta-top), var(--cta-bottom))" } : undefined}
            >
              <i className={l.icon} aria-hidden />
              {badge > 0 && (
                <span
                  className="absolute -right-0.5 -top-0.5 grid min-w-4.5 place-items-center rounded-full bg-[var(--signal)] px-1 text-[9px] font-bold leading-[18px] text-white shadow"
                  style={{ minWidth: 18 }}
                >
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
        <span className="my-1.5 h-px w-8 bg-[var(--frame-outline)]" aria-hidden />
        <Link
          href="/"
          onClick={onNavigate}
          title="View storefront"
          aria-label="View storefront"
          className="grid size-9 place-items-center rounded-xl text-[16px] text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground"
        >
          <i className="bi-globe2" aria-hidden />
        </Link>
      </nav>
    );
  }

  return (
    <nav className="space-y-4 px-3 pb-6" aria-label="Admin sections">
      {groups.map((g) => (
        <div key={g}>
          <p className="flex items-center gap-1.5 px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/60">
            <i className={cn(GROUP_META[g]?.icon || "bi-circle", "text-[10px]")} aria-hidden />
            {g}
          </p>
          <div className="space-y-1">
            {LINKS.filter((l) => l.group === g).map((l) => {
              const active = pathname.startsWith(l.href);
              const badge = badgeFor(l.badge) || 0;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={onNavigate}
                  title={l.hint}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] transition-all duration-200",
                    active
                      ? "font-semibold text-white shadow-[0_4px_14px_color-mix(in_srgb,var(--signal)_35%,transparent)]"
                      : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/70 hover:text-foreground"
                  )}
                  style={
                    active
                      ? { background: "linear-gradient(100deg, var(--cta-top), var(--cta-bottom))" }
                      : undefined
                  }
                >
                  {/* left indicator */}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-[var(--signal)] transition-all",
                      active ? "opacity-100" : "opacity-0 group-hover:opacity-40"
                    )}
                  />
                  <i className={cn(l.icon, "text-[15px]", active && "drop-shadow")} aria-hidden />
                  <span className="flex-1 truncate">{l.label}</span>
                  {badge > 0 && (
                    <span
                      className={cn(
                        "grid min-w-5 place-items-center rounded-full px-1.5 text-[10px] font-bold text-white",
                        active ? "bg-white/25" : ""
                      )}
                      style={active ? undefined : { background: "linear-gradient(var(--cta-top), var(--cta-bottom))" }}
                    >
                      {badge}
                    </span>
                  )}
                  {active && <i className="bi-chevron-right text-[10px] opacity-80" aria-hidden />}
                </Link>
              );
            })}
          </div>
        </div>
      ))}

      <div className="border-t border-[var(--frame-outline)] pt-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground"
        >
          <i className="bi-globe2 text-[15px]" aria-hidden /> View storefront
          <i className="bi-arrow-up-right ms-auto text-[10px]" aria-hidden />
        </Link>
      </div>
    </nav>
  );
}
