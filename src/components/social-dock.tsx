"use client";

/**
 * Signature bottom-center dock: brand · current page · red pill CTA.
 * Mirrors the reference design's floating "MojahidX | Home" dock.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSiteData } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

function pageName(pathname: string): string {
  const map: Record<string, string> = {
    "/": "Home",
    "/service": "Services",
    "/product": "Products",
    "/track": "Track Order",
    "/guide": "How it works",
    "/contact": "Support",
    "/cart": "Cart",
    "/checkout": "Checkout",
    "/dashboard": "Dashboard",
    "/login": "Account",
    "/register": "Account",
    "/campaign": "Campaign",
    "/affiliate": "Affiliate",
    "/sponsor": "Sponsor",
    "/pay": "Payments",
    "/studio": "Studio",
    "/blog": "Blog",
    "/about": "About",
    "/projects": "Projects",
  };
  if (map[pathname]) return map[pathname];
  const seg = "/" + (pathname.split("/").filter(Boolean)[0] || "");
  return map[seg] || (pathname.split("/").filter(Boolean)[0] || "Home").replace(/^\w/, (c) => c.toUpperCase());
}

export default function SocialDock() {
  const site = useSiteData();
  const pathname = usePathname();
  const p = pathname.toLowerCase();
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/studio") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/book") ||
    p.startsWith("/maison") ||
    p.startsWith("/virtualfit") ||
    p.startsWith("/fittingroom")
  ) {
    return null;
  }

  return (
    <div className="mx-dock pointer-events-auto" role="complementary" aria-label="Quick dock">
      <Link
        href="/"
        className="flex items-center gap-2 text-[12.5px] font-bold"
        onClick={() => playSfx("select")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={site.identity.avatarUrl || "/me.png"}
          alt=""
          className="size-5 rounded-md border border-[color-mix(in_srgb,var(--foreground)_14%,transparent)] object-cover"
        />
        <span className="font-display">{site.identity.name.split(" ")[0] || "Mubarok"}</span>
      </Link>
      <span className="h-4 w-px bg-[color-mix(in_srgb,var(--foreground)_14%,transparent)]" aria-hidden />
      <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-muted-foreground">
        <span className="size-2 rounded-full border border-[color-mix(in_srgb,var(--foreground)_25%,transparent)]" aria-hidden />
        {pageName(pathname)}
      </span>
      <Link
        href="/service"
        aria-label="Explore services"
        onClick={() => playSfx("select")}
        className="grid h-7 w-11 place-items-center rounded-full bg-gradient-to-b from-[var(--cta-top)] to-[var(--cta-bottom)] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25),0_2px_8px_color-mix(in_srgb,var(--signal)_35%,transparent)] transition-transform hover:scale-105"
      >
        <span className="block h-3 w-5 rounded-full bg-white/90 shadow-inner" aria-hidden />
      </Link>
    </div>
  );
}
