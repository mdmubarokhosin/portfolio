"use client";

/**
 * Admin workspace shell — shadcn-Sidebar-style chrome:
 * collapsible brand rail (icon mode + tooltips, Ctrl+B), grouped nav with
 * live badges, sticky top bar with quick actions. Wraps all /admin/(panel).
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useSiteData, useOrders, useMessages, useSponsorApplications } from "@/lib/db";
import { cn } from "@/lib/utils";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { AdminNav } from "@/components/admin/admin-nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const SIDEBAR_KEY = "mh-admin-sidebar-open";

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading, user, adminRecord, logoutUser } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const site = useSiteData();
  const orders = useOrders();
  const messages = useMessages();
  const sponsors = useSponsorApplications();
  const [sidebarOpen, setSidebarOpen] = useState(false); // mobile off-canvas
  const [collapsed, setCollapsed] = useState(false); // desktop icon rail

  // persisted collapse state
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time localStorage read (client-only chrome)
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "0");
    } catch {}
  }, []);
  const toggleCollapse = useCallback(() => {
    setCollapsed((v) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, v ? "1" : "0");
      } catch {}
      return !v;
    });
  }, []);

  // Ctrl+B / Cmd+B toggles the sidebar (shadcn Sidebar shortcut)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        if (window.innerWidth < 768) setSidebarOpen((v) => !v);
        else toggleCollapse();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapse]);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/admin/login");
    else if (!isAdmin) router.replace("/admin/login");
  }, [loading, user, isAdmin, router]);

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <span className="size-8 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
      </div>
    );
  }
  if (!user || !isAdmin) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <span className="size-8 animate-spin rounded-full border-[3px] border-[color-mix(in_srgb,var(--foreground)_15%,transparent)] border-t-[var(--signal)]" aria-hidden />
      </div>
    );
  }

  // live queue badge: payments waiting review
  const waiting = Object.values(orders).filter(
    (o) => o.status === "pending" || (o.status === "on-hold" && !!o.payment?.transactionId)
  ).length;
  const unreadMessages = Object.values(messages).filter((m) => !m.read).length;
  const pendingSponsors = Object.values(sponsors).filter((s) => s.status === "pending" || s.status === "paid").length;

  const section = pathname.split("/")[2] || "dashboard";

  return (
    <div className="flex min-h-dvh bg-[var(--background)]">
      {/* sidebar */}
      <aside
        data-collapsed={collapsed}
        className={cn(
          "fixed inset-y-0 left-0 z-40 border-r border-[var(--frame-outline)] bg-[var(--sidebar,var(--surface))] transition-[width,transform] duration-200 md:sticky md:top-0 md:h-dvh md:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "md:w-[3.4rem]" : "md:w-64 w-64"
        )}
      >
        {/* header — brand + collapse trigger */}
        <div className={cn("flex h-14 items-center gap-2.5 border-b border-[var(--frame-outline)] px-4", collapsed && "justify-center px-2")}>
          <Link href="/admin/dashboard" className="flex min-w-0 items-center gap-2.5" aria-label="Admin home">
            <Avatar className="size-8 shrink-0 rounded-lg border border-[var(--frame-outline)]">
              <AvatarImage src={site.identity.avatarUrl} alt="" />
              <AvatarFallback className="rounded-lg bg-accent text-[10px]">{site.identity.initials || "MH"}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold">Admin Workspace</p>
                <p className="truncate text-[10.5px] text-muted-foreground">{site.identity.name}</p>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapse}
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
              className="ml-auto hidden size-7 shrink-0 place-items-center rounded-lg border border-[var(--frame-outline)] text-[12px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:grid"
            >
              <i className="bi-layout-sidebar-inset-reverse" aria-hidden />
            </button>
          )}
        </div>
        {collapsed && (
          <div className="mt-1 flex justify-center md:hidden">
            <button
              type="button"
              onClick={toggleCollapse}
              className="hidden"
              aria-hidden
            />
          </div>
        )}

        <div className={cn("overflow-y-auto py-2", collapsed ? "h-[calc(100dvh-3.5rem-3.5rem)]" : "h-[calc(100dvh-3.5rem-3.5rem)]")}>
          <AdminNav onNavigate={() => setSidebarOpen(false)} badges={{ waiting, unreadMessages, pendingSponsors }} collapsed={collapsed} />
        </div>

        {/* footer — role + sign out */}
        <div className={cn("absolute inset-x-0 bottom-0 flex h-14 items-center justify-between gap-2 border-t border-[var(--frame-outline)] px-4", collapsed && "justify-center px-2")}>
          {collapsed ? (
            <>
              <span className="grid size-8 shrink-0 place-items-center rounded-lg text-[14px] text-muted-foreground" title={adminRecord?.role === "default" ? "Default Admin" : "Admin"}>
                <i className="bi-shield-check" aria-hidden />
              </span>
              <button
                type="button"
                onClick={async () => { await logoutUser(); router.push("/"); }}
                title="Sign out"
                aria-label="Sign out"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-[14px] text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground"
              >
                <i className="bi-box-arrow-right" aria-hidden />
              </button>
            </>
          ) : (
            <>
              <span className="truncate text-[10.5px] text-muted-foreground">
                {adminRecord?.role === "default" ? "Default Admin" : "Admin"}
              </span>
              <button
                type="button"
                onClick={async () => { await logoutUser(); router.push("/"); }}
                className="text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                Sign out
              </button>
            </>
          )}
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[var(--frame-outline)] bg-[color-mix(in_srgb,var(--background)_88%,transparent)] px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="btn-frame small !min-h-[34px] !px-2.5 md:hidden"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle sidebar"
            >
              <i className="bi-list text-[15px]" aria-hidden />
            </button>
            {collapsed && (
              <button
                type="button"
                onClick={toggleCollapse}
                title="Expand sidebar (Ctrl+B)"
                aria-label="Expand sidebar"
                className="hidden size-[34px] place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground md:grid"
              >
                <i className="bi-layout-sidebar-inset text-[15px]" aria-hidden />
              </button>
            )}
            <nav className="hidden items-center gap-1.5 text-[12px] text-muted-foreground md:flex">
              <Link href="/" className="hover:text-foreground">Website</Link>
              <span>/</span>
              <span className="font-semibold capitalize text-foreground">{section}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {(waiting > 0 || unreadMessages > 0) && (
              <span className="status-pill" data-tone="amber">
                <i className="bi-hourglass-split" aria-hidden />
                {waiting > 0 ? `${waiting} to verify` : `${unreadMessages} unread`}
              </span>
            )}
            <Link href="/dashboard" className="btn-frame small !min-h-[34px]">
              <i className="bi-person text-[13px]" aria-hidden /> <span className="hidden sm:inline">My account</span>
            </Link>
            <AnimatedThemeToggler variant="hexagon" />
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
        <footer className="border-t border-[var(--frame-outline)] px-6 py-3 text-center text-[11px] text-muted-foreground">
          Admin Workspace — every change is stored in Firebase Realtime Database and goes live instantly.
        </footer>
      </div>
    </div>
  );
}
