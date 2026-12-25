"use client";

/**
 * Signature footer:
 * - optional winter tree/snow edge (seasonal, admin-toggled via campaign)
 * - brand + description + contact + payment method badges
 * - link columns (Services / Platform / Company & Legal)
 * - giant watermark brand text + legal line
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSiteData, useSponsorStrip, useLegalDocs, useStoreSettings, useCampaignBanner, usePaymentSettings, useCopy, useSectionStyles } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

function WinterEdge({ show }: { show: boolean }) {
  if (!show) return <div className="h-0" />;
  // stylized pine tree row + snow line
  const trees = [];
  const N = 26;
  for (let i = 0; i < N; i++) {
    const x = (i / N) * 100;
    const h = 26 + ((i * 13) % 22);
    trees.push(
      <svg
        key={i}
        viewBox="0 0 20 26"
        className="absolute"
        style={{
          left: `${x}%`,
          bottom: 8,
          width: h * 0.62,
          height: h,
          opacity: 0.9,
        }}
        aria-hidden
      >
        <path d="M10 0 L17 12 L13 12 L19 24 L1 24 L7 12 L3 12 Z" fill="#1d5c3f" />
        <path d="M10 0 L17 12 L13 12 L19 24 L10 24 Z" fill="#174a34" />
        <path d="M10 2 L13.4 8 L6.6 8 Z M10 9 L15.6 18 L4.4 18 Z" fill="#e8f2ec" opacity="0.5" />
      </svg>
    );
  }
  return (
    <div className="winter-edge" aria-hidden>
      {trees}
      <div
        className="absolute inset-x-0 bottom-0 h-[14px]"
        style={{
          background: "linear-gradient(#ffffff, #f2f5f3)",
          borderRadius: "100% 100% 0 0 / 100% 100% 0 0",
          maskImage: "radial-gradient(120% 100% at 50% 100%, black 60%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(120% 100% at 50% 100%, black 60%, transparent 100%)",
        }}
      />
    </div>
  );
}

function PayBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-[color-mix(in_srgb,var(--foreground)_14%,transparent)] bg-[color-mix(in_srgb,var(--background)_60%,transparent)] px-2 py-1 text-[10.5px] font-bold tracking-wide text-foreground/85">
      {label}
    </span>
  );
}

function PayLogo({ name, image }: { name: string; image: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt={name}
      title={name}
      className="h-7 w-auto max-w-[92px] rounded-lg border border-[color-mix(in_srgb,var(--foreground)_10%,transparent)] bg-white object-contain px-1.5 shadow-sm"
      loading="lazy"
    />
  );
}

export default function SiteFooter() {
  const pathname = usePathname();
  const site = useSiteData();
  const copy = useCopy();
  const sponsors = useSponsorStrip();
  const legal = useLegalDocs();
  const store = useStoreSettings();
  const campaign = useCampaignBanner();
  const pay = usePaymentSettings();
  // NOTE: every hook must run before the conditional return below — a hook
  // after it made React throw "Rendered fewer hooks than expected" (#300)
  // whenever the visitor client-navigated from a normal page to /login,
  // /register, /admin or /studio, crashing the whole app.
  const styles = useSectionStyles();

  const p = pathname.toLowerCase();
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/studio") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    p.startsWith("/maison") ||
    p.startsWith("/virtualfit") ||
    p.startsWith("/fittingroom")
  ) {
    return null;
  }

  const email = site.identity.email || "support@mdmubarok.com";
  // winter tree edge above the footer — OFF by default; the admin opts in via
  // Settings → Home sections → "Footer winter trees". (The campaign `drip`
  // flag only controls the snow drip on the offer banner itself.)
  const winter = styles.footerTrees === true;

  const payBadges = (copy["footer_payBadges"] || "")
    .split(",")
    .map((b) => b.trim())
    .filter(Boolean);

  const payLogos = (pay.logos || []).filter((l) => l.enabled !== false && l.image);

  const colService = site.navbar.filter((n) => n.enabled !== false).slice(0, 5);
  const colPlatform = [
    { label: copy["footer_platform_track"], href: "/track" },
    { label: copy["footer_platform_guide"], href: "/guide" },
    { label: copy["footer_platform_studio"], href: "/studio" },
    { label: copy["footer_platform_dashboard"], href: "/dashboard" },
    { label: copy["footer_platform_register"], href: "/register" },
    { label: copy["footer_platform_login"], href: "/login" },
  ];
  const colLegal = legal.slice(0, 6).map((l) => ({ label: l.label, href: `/contact?tab=${l.id}` }));

  return (
    <footer className="relative mt-10">
      <WinterEdge show={winter} />
      <div className="border-t border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] bg-[color-mix(in_srgb,var(--surface)_55%,transparent)]">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:px-8 sm:grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-10">
          {/* brand */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2" onClick={() => playSfx("select")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={site.identity.avatarUrl || "/me.png"}
                alt=""
                className="size-7 rounded-lg border border-[color-mix(in_srgb,var(--foreground)_14%,transparent)] object-cover"
              />
              <span className="font-display text-[15.5px] font-bold">{site.identity.name}</span>
            </Link>
            <p className="max-w-sm text-[13.5px] leading-relaxed text-muted-foreground">
              {site.identity.description}
            </p>
            <div className="text-[13px] text-muted-foreground">
              <p>{copy["footer_contactUs"]}</p>
              <a
                href={`mailto:${email}`}
                className="mt-1 inline-flex items-center gap-1.5 font-medium text-foreground/85 hover:text-foreground"
              >
                <i className="bi-envelope text-[13px]" aria-hidden /> {email}
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {payLogos.length > 0
                ? payLogos.map((l) => <PayLogo key={l.id} name={l.name} image={l.image} />)
                : payBadges.map((label) => <PayBadge key={label} label={label} />)}
            </div>
          </div>

          {/* columns */}
          <nav aria-label="Services">
            <h3 className="mb-3 text-[13px] font-bold">{copy["footer_colServices"]}</h3>
            <ul className="space-y-2 text-[13px] text-muted-foreground">
              {colService.map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} className="hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/service" className="hover:text-foreground">
                  {copy["footer_allServices"]} <i className="bi-arrow-up-right text-[10px]" aria-hidden />
                </Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="Platform">
            <h3 className="mb-3 text-[13px] font-bold">{copy["footer_colPlatform"]}</h3>
            <ul className="space-y-2 text-[13px] text-muted-foreground">
              {colPlatform.map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} className="hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Company and Legal">
            <h3 className="mb-3 text-[13px] font-bold">{copy["footer_colLegal"]}</h3>
            <ul className="space-y-2 text-[13px] text-muted-foreground">
              {colLegal.map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} className="hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/sponsor" className="hover:text-foreground">
                  {copy["footer_sponsorLink"]}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* sponsor strip (approved sponsors go live here) */}
        {sponsors.length > 0 && (
          <div className="mx-auto max-w-6xl px-5 pb-8 sm:px-8">
            <div className="flex flex-wrap items-center gap-2">
              {sponsors.map((s) => (
                <Link key={s.id} href={s.href || "/sponsor"} className="sponsor-chip" onClick={() => playSfx("select")}>
                  <i className={`${s.icon || "bi-award"} text-[14px]`} aria-hidden />
                  {s.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* legal line (compact watermark removed — cleaner on mobile) */}
        <div className="px-5 pb-6 sm:px-8">
          <div className="mx-auto max-w-6xl border-t border-[color-mix(in_srgb,var(--foreground)_8%,transparent)] pt-4">
            <div className="flex flex-col items-center justify-between gap-2 text-[11.5px] text-muted-foreground sm:flex-row">
              <span>© {new Date().getFullYear()} {site.identity.name}. All rights reserved.</span>
              <span className="text-center sm:text-right">
                {store.storeName} · {site.identity.location} · {copy["footer_credits"]}
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
