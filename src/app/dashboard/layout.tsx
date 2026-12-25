"use client";

/**
 * Customer dashboard shell — auth guard, sidebar navigation, header with
 * notifications and sign-out. Styled like the reference "Customer Dashboard".
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useNotifications, markNotificationsRead, useCopy } from "@/lib/db";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const NAV_KEYS = [
  { href: "/dashboard", icon: "bi-grid-1x2", key: "dash_overview", fallback: "Overview" },
  { href: "/dashboard/orders", icon: "bi-bag-check", key: "dash_myOrders", fallback: "My orders" },
  { href: "/dashboard/downloads", icon: "bi-download", key: "dash_downloads", fallback: "Downloads" },
  { href: "/dashboard/profile", icon: "bi-person-gear", key: "dash_profile", fallback: "Profile & security" },
  { href: "/track", icon: "bi-geo", key: "dash_track", fallback: "Track order", plain: true },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, isAdmin, logoutUser } = useAuth();
  const copy = useCopy();
  const router = useRouter();
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const notifications = useNotifications(user?.uid);

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=" + encodeURIComponent(pathname || "/dashboard"));
  }, [loading, user, router, pathname]);

  useEffect(() => {
    if (user && notifications.some((n) => !n.read)) {
      void markNotificationsRead(user.uid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, notifications.length]);

  if (loading || !user) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <span className="size-9 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
      </div>
    );
  }

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
      {/* header */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn-frame small !min-h-[38px] !px-3 lg:hidden"
            onClick={() => { playSfx("swipe"); setNavOpen((v) => !v); }}
            aria-label="Toggle menu"
          >
            <i className="bi-list text-[15px]" aria-hidden />
          </button>
          <div>
            <p className="eyebrow">Customer dashboard</p>
            <h1 className="font-display text-xl font-bold sm:text-2xl">
              {copy["dash_welcome"]} {(profile?.name || user.email || "Customer").split(" ")[0]}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* notifications */}
          <div className="relative">
            <button
              type="button"
              className="btn-frame small !min-h-[38px] !px-3"
              onClick={() => { playSfx("swipe"); setBellOpen((v) => !v); }}
              aria-label="Notifications"
            >
              <i className="bi-bell text-[14px]" aria-hidden />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 grid size-4.5 min-w-[18px] place-items-center rounded-full bg-[var(--signal)] px-1 text-[9.5px] font-bold text-white" style={{ width: 18, height: 18 }}>
                  {unread}
                </span>
              )}
            </button>
            {bellOpen && (
              <div className="frame-card absolute right-0 top-11 z-40 w-80 max-w-[92vw] overflow-hidden">
                <p className="border-b border-[var(--frame-outline)] px-4 py-2.5 text-[12px] font-bold uppercase tracking-wider text-muted-foreground">Notifications</p>
                <div className="max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">No notifications yet.</p>
                  ) : (
                    notifications.slice(0, 12).map((n) => (
                      <Link
                        key={n.id}
                        href={n.href || "/dashboard/orders"}
                        onClick={() => { playSfx("select"); setBellOpen(false); }}
                        className="block border-b border-[var(--frame-outline)] px-4 py-3 last:border-0 hover:bg-accent/50"
                      >
                        <p className="flex items-center gap-2 text-[13px] font-semibold">
                          {n.tone === "green" ? <i className="bi-check2-circle text-emerald-400" aria-hidden /> : <i className="bi-activity text-[var(--signal)]" aria-hidden />}
                          {n.title}
                        </p>
                        {n.body ? <p className="mt-0.5 text-[12px] text-muted-foreground">{n.body}</p> : null}
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
          <AnimatedThemeToggler />
          <button
            type="button"
            className="btn-frame small !min-h-[38px]"
            onClick={async () => { playSfx("pop"); await logoutUser(); router.push("/"); }}
          >
            <i className="bi-box-arrow-right text-[13px]" aria-hidden /> <span className="hidden sm:inline">{copy["dash_signOut"]}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        {/* sidebar */}
        <aside className={cn("lg:block", navOpen ? "block" : "hidden")}>
          <nav className="frame-card sticky top-24 space-y-1 p-2.5" aria-label="Dashboard">
            {NAV_KEYS.map((n) => {
              const active = n.plain ? pathname === n.href : pathname === n.href || (n.href !== "/dashboard" && pathname.startsWith(n.href));
              const label = copy[n.key] || n.fallback;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  onClick={() => { playSfx("select"); setNavOpen(false); }}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] transition-all",
                    active
                      ? "bg-accent font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--frame-outline)]"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                  )}
                >
                  <i className={`${n.icon} text-[15px]`} aria-hidden /> {label}
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => playSfx("select")}
                className="mt-2 flex items-center gap-2.5 rounded-xl border border-dashed border-[var(--frame-outline)] px-3 py-2.5 text-[13px] text-muted-foreground hover:text-foreground"
              >
                <i className="bi-shield-check text-[15px]" aria-hidden /> Admin workspace
              </Link>
            )}
            <div className="mt-2 border-t border-[var(--frame-outline)] px-3 pb-1 pt-3">
              <div className="flex items-center gap-2.5">
                <Avatar className="size-8 rounded-full border border-[var(--frame-outline)]">
                  <AvatarImage src={profile?.photoURL || ""} alt="" />
                  <AvatarFallback className="bg-accent text-[10px]">{(profile?.name || user.email || "U").slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold">{profile?.name || user.email}</p>
                  <p className="truncate text-[10.5px] text-muted-foreground">{user.email}</p>
                </div>
              </div>
            </div>
          </nav>
        </aside>

        {/* content */}
        <div className="min-w-0" onClick={() => bellOpen && setBellOpen(false)}>
          {children}
        </div>
      </div>
    </main>
  );
}
