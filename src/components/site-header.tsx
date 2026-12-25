"use client";

/**
 * Signature floating pill navbar.
 * - Glass pill with the brand mark, admin-controlled links, theme + sound
 *   toggles, cart, Log in and a white "Get started" pill
 * - Fully responsive: hamburger sheet on mobile, icons scale with viewport
 * - Hidden on /admin and /studio (those have their own chrome)
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X, ShoppingCart, LayoutDashboard, LogIn } from "lucide-react";

import { useSiteData, useCart, useCopy } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { SoundToggle } from "@/components/mode-toggle";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { playSfx } from "@/lib/sfx";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";

/** Renders a bootstrap-icons glyph (admin-controlled value like "bi-github"). */
export function Icon({ name, className }: { name?: string; className?: string }) {
  if (!name) return null;
  if (name.startsWith("bi-")) return <i className={cn(name, className)} />;
  if (/^https?:|^\/.+/.test(name)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={name} alt="" className={cn("size-4 object-contain", className)} />;
  }
  return null;
}

function BrandMark({ avatar, initials, name, brandLabel }: { avatar?: string; initials?: string; name?: string; brandLabel?: string }) {
  return (
    <Link
      href="/"
      className="group flex shrink-0 items-center gap-2"
      aria-label="Home"
      onClick={() => playSfx("select")}
    >
      <Avatar className="size-7 rounded-lg border border-[color-mix(in_srgb,var(--foreground)_14%,transparent)] shadow-sm sm:size-8">
        {avatar ? <AvatarImage src={avatar} alt={name || ""} /> : null}
        <AvatarFallback className="rounded-lg bg-accent text-[10px] font-bold">
          {initials || "MH"}
        </AvatarFallback>
      </Avatar>
      <span className="font-display text-[15px] font-bold tracking-tight sm:text-base">
        {brandLabel || name || "Mubarok"}
      </span>
    </Link>
  );
}

export default function SiteHeader() {
  const site = useSiteData();
  const copy = useCopy();
  const cart = useCart();
  const auth = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Full-screen demo pages own the whole viewport — no site chrome */
  const p = pathname.toLowerCase();
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/studio") ||
    p.startsWith("/maison") ||
    p.startsWith("/virtualfit") ||
    p.startsWith("/fittingroom")
  )
    return null;

  const navItems = site.navbar.filter((n) => n.enabled !== false);
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-40 w-full">
      <div className={cn("mx-auto w-full max-w-6xl px-3 transition-all sm:px-6", scrolled ? "pt-2" : "pt-3")}>
        <div
          className={cn(
            "relative flex items-center justify-between gap-2 rounded-[22px] border px-2.5 py-2 transition-all duration-400 sm:px-3",
            scrolled
              ? "border-[color-mix(in_srgb,var(--foreground)_10%,transparent)] bg-[color-mix(in_srgb,var(--background)_82%,transparent)] shadow-[0_14px_44px_-16px_rgb(0_0_0/0.55)] backdrop-blur-xl"
              : "border-transparent bg-[color-mix(in_srgb,var(--background)_55%,transparent)] backdrop-blur-md"
          )}
        >
          <BrandMark
            avatar={site.identity.avatarUrl}
            initials={site.identity.initials}
            name={site.identity.name.split(" ")[0] || "Mubarok"}
            brandLabel={copy["header_brand"]}
          />

          {/* desktop nav */}
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.id || item.href}
                  href={item.href}
                  onClick={() => playSfx("select")}
                  className={cn(
                    "relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13.5px] transition-all",
                    active
                      ? "bg-accent font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--frame-outline)]"
                      : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
                  )}
                >
                  <Icon name={item.icon} className="icon-fluid" />
                  <span className="max-w-28 truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* actions */}
          <div className="flex items-center gap-1">
            <AnimatedThemeToggler />
            <SoundToggle />

            <Link
              href="/cart"
              aria-label={`${copy["header_cart"]} (${cart.count} items)`}
              onClick={() => playSfx("select")}
              className="relative hidden size-[34px] place-items-center rounded-full text-[15px] text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground sm:grid"
            >
              <ShoppingCart className="icon-fluid" size={15} />
              {cart.count > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -right-0.5 -top-0.5 grid min-w-[17px] place-items-center rounded-full bg-gradient-to-b from-[var(--cta-top)] to-[var(--cta-bottom)] px-1 text-[9.5px] font-bold leading-[17px] text-white shadow"
                >
                  {cart.count}
                </motion.span>
              )}
            </Link>

            {auth.user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => playSfx("select")}
                  className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-[13.5px] font-semibold text-muted-foreground transition-colors hover:text-foreground sm:flex"
                >
                  <LayoutDashboard size={14} />
                  {copy["header_dashboard"]}
                </Link>
                <button
                  type="button"
                  title={copy["header_signOut"]}
                  aria-label={copy["header_signOut"]}
                  onClick={() => {
                    playSfx("pop");
                    void auth.logoutUser();
                  }}
                  className="hidden size-[34px] place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground sm:grid"
                >
                  <i className="bi-box-arrow-right text-[15px]" />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => playSfx("select")}
                  className="hidden rounded-full px-3 py-1.5 text-[13.5px] font-semibold text-foreground/90 transition-colors hover:text-foreground sm:block"
                >
                  {copy["header_login"]}
                </Link>
                <Link
                  href="/register"
                  onClick={() => playSfx("select")}
                  className="btn-white !min-h-[36px] !rounded-full !px-4 !text-[13.5px] hidden sm:inline-flex"
                >
                  {copy["header_getStarted"]}
                </Link>
              </>
            )}

            <button
              className="grid size-[34px] place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground lg:hidden"
              onClick={() => {
                playSfx("swipe");
                setOpen((v) => !v);
              }}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={open ? "x" : "menu"}
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="grid place-items-center"
                >
                  {open ? <X className="size-5" /> : <Menu className="size-5" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>
      </div>

      {/* mobile sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.985 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="px-3 pb-3 lg:hidden sm:px-6"
          >
            <div className="mx-auto max-w-6xl overflow-hidden rounded-[22px] border border-[color-mix(in_srgb,var(--foreground)_10%,transparent)] bg-[color-mix(in_srgb,var(--background)_94%,transparent)] shadow-2xl backdrop-blur-xl">
              <nav className="flex flex-col gap-1 p-3" aria-label="Mobile">
                {navItems.map((item, i) => {
                  const active = isActive(item.href);
                  return (
                    <motion.div
                      key={item.id || item.href}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.025 * i, duration: 0.18 }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => playSfx("select")}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3.5 py-3 text-[14.5px] transition-all",
                          active
                            ? "bg-accent font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--frame-outline)]"
                            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                        )}
                      >
                        <Icon name={item.icon} className="text-base" />
                        {item.label}
                        {active && <span className="ml-auto size-1.5 rounded-full bg-[var(--signal)]" />}
                      </Link>
                    </motion.div>
                  );
                })}

                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--frame-outline)] pt-3">
                  {auth.user ? (
                    <>
                      <Link href="/dashboard" onClick={() => playSfx("select")} className="btn-frame small justify-center">
                        <LayoutDashboard size={14} /> {copy["header_dashboard"]}
                      </Link>
                      <button
                        onClick={() => {
                          playSfx("pop");
                          void auth.logoutUser();
                        }}
                        className="btn-frame small justify-center"
                      >
                        <i className="bi-box-arrow-right" /> {copy["header_signOut"]}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link href="/login" onClick={() => playSfx("select")} className="btn-frame small justify-center">
                        <LogIn size={14} /> {copy["header_login"]}
                      </Link>
                      <Link href="/register" onClick={() => playSfx("select")} className="btn-cta small justify-center">
                        {copy["header_getStarted"]}
                      </Link>
                    </>
                  )}
                </div>
                <Link
                  href="/cart"
                  onClick={() => playSfx("select")}
                  className="mt-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--frame-outline)] py-2.5 text-[13px] text-muted-foreground hover:text-foreground"
                >
                  <ShoppingCart size={14} /> {copy["header_cart"]} {cart.count > 0 ? `(${cart.count})` : ""}
                </Link>
                {auth.isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => playSfx("select")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--frame-outline)] py-2.5 text-[13px] text-muted-foreground hover:text-foreground"
                  >
                    <i className="bi-shield-check" /> {copy["header_adminPanel"]}
                  </Link>
                )}
              </nav>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
