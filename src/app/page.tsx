"use client";

/**
 * Home — signature layout of the reference design, fully admin-driven:
 * hero (badge, two-tone title, CTAs + Globe), sponsor strip, services bento,
 * pricing with category tabs, campaign offer banner, stats, dataflow beam,
 * client reviews carousel, "More from" bento (campaign/affiliate/pay-me),
 * trust bar and the closing CTA with the interactive globe.
 */

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useSiteData, useServices, useProducts, useSponsorStrip, useCampaignBanner, usePayMe, useCopy, useSectionStyles, useStudioSections, formatMoney, genId, dbPush } from "@/lib/db";
import type { Service, StudioSection } from "@/lib/types";
import { DataFlowBeam } from "@/components/section/dataflow-beam";
import { Globe } from "@/components/magicui/globe";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { Marquee } from "@/components/magicui/marquee";
import { LensCardSlider } from "@/components/magicui/lens-card-slider";
import { useCountdown } from "@/lib/use-countdown";
import { playSfx } from "@/lib/sfx";
import { cn, parseFeature } from "@/lib/utils";

/* ─── small shared bits ─────────────────────────────────────────────────── */

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow mb-2">{children}</p>;
}

function SectionHead({
  eyebrow,
  title,
  accent,
  underline,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  accent?: React.ReactNode;
  underline?: boolean;
}) {
  return (
    <div className="mb-8">
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h2 className="page-title">
        {title}
        {accent ? <span className="title-accent"> {accent}</span> : null}
      </h2>
      {underline ? <span className="hairline-title block w-fit">&nbsp;</span> : null}
    </div>
  );
}

/* ─── hero ──────────────────────────────────────────────────────────────── */

function Hero() {
  const site = useSiteData();
  const copy = useCopy();
  return (
    <section className="relative overflow-hidden px-4 pb-10 pt-10 sm:pt-16" aria-label={site.identity.name}>
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{
          background:
            "radial-gradient(50rem 22rem at 50% -12%, color-mix(in srgb, var(--signal) 16%, transparent), transparent 65%)",
        }}
        aria-hidden
      />
      <div className="relative mx-auto max-w-4xl text-center">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <Link
            href="/pay"
            onClick={() => playSfx("select")}
            className="mx-auto mb-5 inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--frame-outline)] bg-[var(--surface)] py-1 pl-1.5 pr-3.5 shadow-[var(--frame-shadow)]"
          >
            <span className="badge-red !py-0.5 !text-[11px]">{site.identity.initials || "MH"}</span>
            <span className="truncate text-[13px] text-muted-foreground">
              Pay securely with Online Payment
            </span>
            <i className="bi-arrow-up-right text-[12px] text-muted-foreground" aria-hidden />
          </Link>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.06 }}
          className="page-title mx-auto max-w-3xl"
        >
          <span className="block">Build, sell and ship</span>
          <span className="title-muted block">digital products & services.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12 }}
          className="mx-auto mt-5 max-w-xl text-[15.5px] leading-relaxed text-muted-foreground"
        >
          {site.identity.description} Get a production-ready website, a custom payment
          integration or a complete marketplace — with live order tracking and a full admin panel.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.18 }}
          className="mt-7 flex flex-wrap items-center justify-center gap-3"
        >
          <Link href="/service" onClick={() => playSfx("select")} className="btn-cta group">
            Explore services
            <span className="grid size-5 place-items-center rounded-full bg-white/20 transition-transform group-hover:translate-x-0.5">
              <i className="bi-arrow-right text-[11px]" aria-hidden />
            </span>
          </Link>
          <Link href="/contact" onClick={() => playSfx("select")} className="btn-white">
            Book a call
            <span className="ml-1 grid size-5 place-items-center rounded-full bg-[linear-gradient(var(--cta-top),var(--cta-bottom))] text-white">
              <i className="bi-person text-[10px]" aria-hidden />
            </span>
          </Link>
        </motion.div>

        {/* sponsor strip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className="mt-10"
        >
          <SponsorRow />
        </motion.div>
      </div>

      {/* globe under the hero, fading into the page */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.35, duration: 0.8 }}
        className="relative mx-auto mt-6 h-[300px] w-full max-w-3xl sm:h-[380px]"
        aria-hidden
      >
        <div className="absolute inset-x-0 -top-6 mx-auto size-[340px] sm:size-[420px]" style={{ maskImage: "radial-gradient(circle at 50% 42%, black 55%, transparent 78%)", WebkitMaskImage: "radial-gradient(circle at 50% 42%, black 55%, transparent 78%)" }}>
          <Globe className="!opacity-90" />
        </div>
      </motion.div>
      <p className="-mt-2 text-center text-[12.5px] text-muted-foreground">
        <i className="bi-patch-check me-1 text-[var(--signal)]" aria-hidden />
        {copy["home_heroNote"] || "Trusted delivery · verified payments · live order tracking"}
      </p>
    </section>
  );
}

function SponsorRow() {
  const sponsors = useSponsorStrip();
  const copy = useCopy();
  if (!sponsors.length) return null;
  return (
    <div>
      <p className="eyebrow mb-3">{copy["home_sponsoredBy"]}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {sponsors.map((s) => (
          <Link key={s.id} href={s.href || "/sponsor"} className="sponsor-chip" onClick={() => playSfx("select")}>
            {s.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.image} alt="" className="size-4.5 rounded object-contain" />
            ) : (
              <i className={`${s.icon || "bi-award"} text-[14px]`} aria-hidden />
            )}
            {s.name}
            {s.note ? <span className="text-[11px] font-medium text-muted-foreground">· {s.note}</span> : null}
          </Link>
        ))}
        <Link href="/sponsor" className="sponsor-chip border-dashed" onClick={() => playSfx("select")}>
          <i className="bi-plus-lg text-[13px]" aria-hidden />
          Your brand here
        </Link>
      </div>
    </div>
  );
}

/* ─── services — lens card slider ───────────────────────────────────────── */

const CAT_ICONS: Record<string, string> = {
  Development: "bi-code-slash",
  Design: "bi-palette",
  Fintech: "bi-credit-card-2-front",
  "E-commerce": "bi-cart-check",
  Marketing: "bi-megaphone",
};

function ServiceSliderCard({ s, active }: { s: Service; active: boolean }) {
  const icon = s.image?.startsWith("bi-") ? s.image : CAT_ICONS[s.category || ""] || "bi-briefcase";
  const cover = s.image && !s.image.startsWith("bi-") ? s.image : "";
  return (
    <div
      className={cn(
        "frame-card card-glow relative flex h-full flex-col overflow-hidden transition-all duration-300",
        active && "-translate-y-1.5 shadow-[0_18px_44px_color-mix(in_srgb,var(--signal)_22%,transparent)]"
      )}
    >
      {cover ? (
        <div className="relative h-20 shrink-0 overflow-hidden border-b border-[var(--frame-outline)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover} alt="" className="size-full object-cover" />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-4">
        <span
          className="mb-3 grid size-9 place-items-center rounded-xl text-[15px] text-white shadow-inner"
          style={{ background: "linear-gradient(var(--cta-top), var(--cta-bottom))" }}
          aria-hidden
        >
          <i className={icon} />
        </span>

        <h3 className="font-display text-[15px] font-bold leading-snug">{s.title}</h3>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
          {s.description}
        </p>

        {(s.features || []).slice(0, 2).length > 0 && (
          <ul className="mt-2.5 space-y-1 text-[11px]">
            {(s.features || []).slice(0, 2).map((f, k) => {
              const pf = parseFeature(f);
              return (
                <li key={k} className="flex items-start gap-1.5">
                  <i className={cn(pf.icon, "mt-0.5 text-[11px] text-[var(--signal)]")} aria-hidden />
                  <span>{pf.label}</span>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-auto pt-3">
          <div className="mb-2.5 border-t border-dashed border-[var(--frame-outline)]" />
          <p className="flex items-baseline gap-1.5">
            <span className="price-big !text-[1.45rem]">{formatMoney(s.salePrice || s.price, "৳")}</span>
            {s.salePrice ? (
              <span className="text-[11px] text-muted-foreground line-through">{formatMoney(s.price, "৳")}</span>
            ) : null}
            <span className="text-[10.5px] text-muted-foreground">
              {s.priceUnit ? `/${s.priceUnit}` : "/project"}
            </span>
          </p>
          <Link
            href={`/book/?slug=${s.slug}`}
            onClick={() => playSfx("select")}
            className={cn("small mt-2.5 w-full justify-center", active ? "btn-cta" : "btn-frame")}
          >
            Book now <i className="bi-arrow-right text-[11px]" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Services marquee card — same card language as the products scroll. */
function ServiceMarqueeCard({ s }: { s: Service }) {
  const icon = s.image?.startsWith("bi-") ? s.image : CAT_ICONS[s.category || ""] || "bi-briefcase";
  const cover = s.image && !s.image.startsWith("bi-") ? s.image : "";
  return (
    <div className="frame-card group mx-2 flex w-64 flex-col overflow-hidden transition-transform hover:-translate-y-1">
      <div className="h-32 overflow-hidden border-b border-[var(--frame-outline)] bg-[radial-gradient(20rem_10rem_at_50%_120%,rgb(237_53_55/0.25),transparent_70%)]">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt={s.title} className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="grid h-full place-items-center text-4xl text-muted-foreground/50" aria-hidden>
            <i className={icon} />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {s.category ? <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">{s.category}</span> : null}
        <p className="line-clamp-2 text-[13.5px] font-semibold leading-snug">{s.title}</p>
        <p className="line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">{s.description}</p>
        <p className="mt-auto flex items-baseline gap-2 pt-1">
          <span className="price-big !text-xl">{formatMoney(s.salePrice || s.price, "৳")}</span>
          {s.salePrice ? (
            <span className="text-[12px] text-muted-foreground line-through">{formatMoney(s.price, "৳")}</span>
          ) : null}
        </p>
        <Link
          href={`/book/?slug=${s.slug}`}
          onClick={() => playSfx("select")}
          className="btn-cta small mt-1 w-full justify-center"
        >
          Book now <i className="bi-arrow-right text-[11px]" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function ServicesSlider() {
  const { services } = useServices();
  const styles = useSectionStyles();
  const list = services.filter((s) => (s.status || "active") === "active");
  if (!list.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 pt-2 sm:px-8" aria-label="Services">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow>Services</Eyebrow>
          <h2 className="page-title !text-[clamp(1.6rem,1.2rem+1.6vw,2.2rem)]">
            Services built for <span className="title-accent">results.</span>
          </h2>
        </div>
        <Link href="/service" onClick={() => playSfx("select")} className="btn-frame small">
          All services <i className="bi-arrow-right text-[12px]" aria-hidden />
        </Link>
      </div>
      {styles.servicesStyle === "marquee" ? (
        /* "Ready-made digital products" scrolling style */
        <Marquee pauseOnHover className="[--duration:30s]">
          {list.map((s) => (
            <ServiceMarqueeCard key={s.id} s={s} />
          ))}
        </Marquee>
      ) : (
        /* lens card slider style */
        <LensCardSlider
          items={list}
          lensStrength={0.8}
          gap={18}
          visible={4}
          autoAdvance={4200}
          renderItem={(s, i, active) => <ServiceSliderCard key={s.id} s={s} active={active} />}
        />
      )}
    </section>
  );
}

/* ─── pricing — responsive card grid (restored + upgraded) ────────────── */

function PricingCard({ s, i }: { s: Service; i: number }) {
  const copy = useCopy();
  const hot = i === 0;
  const gold = i === 1 && !!s.salePrice;
  const effective = s.salePrice || s.price;
  const icon = s.image?.startsWith("bi-") ? s.image : CAT_ICONS[s.category || ""] || "bi-layers-half";
  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45, delay: Math.min(i, 5) * 0.06 }}
      whileHover={{ y: -5 }}
      className={cn(
        "frame-card relative flex h-full flex-col p-5",
        gold &&
          "border-[color-mix(in_srgb,var(--gold)_45%,transparent)] bg-[linear-gradient(170deg,color-mix(in_srgb,var(--gold)_10%,var(--surface)),var(--surface)_58%)]",
        hot && "shadow-[0_10px_34px_color-mix(in_srgb,var(--signal)_20%,transparent)]"
      )}
    >
      {hot && (
        <span className="badge-red absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 !text-[10px]">
          {copy["home_mostPopular"]}
        </span>
      )}
      {gold && !hot && (
        <span className="badge-gold absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 !text-[10px]">
          <i className="bi-lightning-charge-fill text-[9px]" aria-hidden /> {copy["home_limitedOffer"]}
        </span>
      )}

      <div className="flex items-center gap-2.5">
        <span
          className="grid size-9.5 shrink-0 place-items-center rounded-xl text-[16px] text-white shadow-inner"
          style={{ background: "linear-gradient(var(--cta-top), var(--cta-bottom))" }}
          aria-hidden
        >
          <i className={icon} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display truncate text-[16.5px] font-bold leading-snug">{s.title}</h3>
          {s.category ? <p className="text-[11px] font-semibold text-muted-foreground">{s.category}</p> : null}
        </div>
      </div>

      <p className="mt-3 line-clamp-2 min-h-[36px] text-[12.5px] leading-relaxed text-muted-foreground">
        {s.description}
      </p>

      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="price-big !text-[1.75rem]">{formatMoney(effective, "৳")}</span>
        {s.salePrice ? (
          <span className="text-[12.5px] text-muted-foreground line-through">{formatMoney(s.price, "৳")}</span>
        ) : null}
        <span className="text-[12px] text-muted-foreground">/project</span>
      </p>
      {s.deliveryDays ? (
        <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
          <i className="bi-clock" aria-hidden />
          {s.deliveryDays} days delivery
        </p>
      ) : null}

      {(s.features || []).length > 0 || (s.previewEnabled && s.previewUrl) ? (
        <>
          <div className="my-3.5 border-t border-dashed border-[var(--frame-outline)]" />
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
            What&apos;s included
          </p>
          <ul className="space-y-2 text-[12.5px]">
            {(s.features || []).slice(0, 6).map((f, k) => {
              const pf = parseFeature(f);
              return (
                <li key={k} className="flex items-start gap-2">
                  <i className={cn(pf.icon, "mt-0.5 shrink-0 text-[12.5px] text-[var(--signal)]")} aria-hidden />
                  <span className="text-muted-foreground">{pf.label}</span>
                </li>
              );
            })}
            {(s.features || []).length > 6 ? (
              <li className="text-[11.5px] font-medium text-muted-foreground/80">
                + {(s.features || []).length - 6} more included
              </li>
            ) : null}
            {s.previewEnabled && s.previewUrl ? (
              <li className="flex items-start gap-2">
                <i className="bi-eye mt-0.5 shrink-0 text-[12.5px] text-[var(--gold)]" aria-hidden />
                <Link href={s.previewUrl} className="font-medium text-[var(--signal)] underline underline-offset-2">
                  {s.previewLabel || "Live preview"}
                </Link>
              </li>
            ) : null}
          </ul>
        </>
      ) : null}

      <div className="mt-auto pt-4">
        <Link
          href={`/book/?slug=${s.slug}`}
          onClick={() => playSfx("select")}
          className={cn("w-full justify-center", hot ? "btn-cta" : "btn-frame")}
        >
          {copy["home_bookService"]} <i className="bi-arrow-right text-[13px]" aria-hidden />
        </Link>
      </div>
    </motion.article>
  );
}

function PricingSection() {
  const copy = useCopy();
  const { services } = useServices();
  const [tab, setTab] = useState("all");
  const tabs = useMemo(() => {
    const cats = Array.from(new Set(services.map((s) => s.category).filter(Boolean)));
    return [{ id: "all", label: copy["home_allServicesTab"] }, ...cats.map((c) => ({ id: c as string, label: c as string }))];
  }, [services, copy]);
  const list = (tab === "all" ? services : services.filter((s) => s.category === tab)).filter(
    (s) => (s.status || "active") === "active"
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-8" aria-label="Services & pricing" id="pricing">
      <SectionHead title="Simple pricing for" accent="every stage." />
      <p className="-mt-4 mb-6 max-w-lg text-[14.5px] text-muted-foreground">
        Fixed scope, fixed price. No hidden charges — just reliable delivery, verified payments and
        live order tracking.
      </p>

      <div className="mb-7 flex flex-wrap justify-center gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            data-active={tab === t.id}
            className="pill-tab"
            onClick={() => {
              playSfx("swipe");
              setTab(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="frame-card mt-6 p-10 text-center text-[13.5px] text-muted-foreground">
          Services are being prepared — check back shortly or browse the store.
        </div>
      ) : (
        <div key={tab} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s, i) => (
            <PricingCard key={s.id} s={s} i={i} />
          ))}
        </div>
      )}
    </section>
  );
}

/* ─── campaign offer banner ─────────────────────────────────────────────── */

function OfferBanner() {
  const c = useCampaignBanner();
  const offerLeft = useCountdown(c.countdownEndsAt || undefined);
  if (!c.enabled) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-8" aria-label="Special offer">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.5 }}
        className={cn("relative overflow-hidden rounded-3xl p-6 sm:p-9", c.theme === "gold" ? "campaign-card" : "offer-card")}
      >
        {c.drip ? (
          <svg className="offer-drip" viewBox="0 0 1200 26" preserveAspectRatio="none" aria-hidden>
            <path
              d="M0 0 H1200 V6 Q1180 20 1165 6 Q1150 24 1130 7 Q1115 18 1097 6 Q1080 26 1060 7 Q1044 16 1028 6 Q1010 22 990 6 Q972 18 956 6 Q938 24 918 7 Q902 15 886 6 Q868 21 848 6 Q830 17 814 6 Q796 24 776 6 Q758 15 742 6 Q724 22 704 6 Q686 18 670 6 Q652 24 632 7 Q616 16 600 6 Q582 21 562 6 Q544 17 528 6 Q510 24 490 6 Q472 15 456 6 Q438 22 418 6 Q400 18 384 6 Q366 24 346 7 Q330 16 314 6 Q296 21 276 6 Q258 17 242 6 Q224 24 204 6 Q186 15 170 6 Q152 22 132 6 Q114 18 98 6 Q80 24 60 7 Q44 16 28 6 Q14 14 0 6 Z"
              fill="#ffffffde"
              transform="translate(0,-2)"
            />
          </svg>
        ) : null}
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-3xl" aria-hidden>{c.emoji}</span>
              {c.badgeLabel ? (
                <span className="badge-gold !py-1 !text-[11px] uppercase tracking-[0.14em]">
                  <i className="bi-lightning-charge-fill text-[10px]" aria-hidden /> {c.badgeLabel}
                </span>
              ) : null}
            </div>
            <h3 className="font-display text-[clamp(1.5rem,1.1rem+1.6vw,2.1rem)] font-bold leading-tight">
              {c.title}
            </h3>
            <p className="mt-2 text-[14px] text-white/80">{c.subtitle}</p>
            {offerLeft && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/70">
                  {c.countdownPrefix || "Offer ends in"}
                </span>
                {[
                  { v: offerLeft.d, l: "days" },
                  { v: offerLeft.h, l: "hrs" },
                  { v: offerLeft.m, l: "min" },
                  { v: offerLeft.s, l: "sec" },
                ].map((u) => (
                  <span
                    key={u.l}
                    className="inline-flex min-w-11 flex-col items-center rounded-xl border border-white/20 bg-white/10 px-2 py-1.5 backdrop-blur-sm"
                  >
                    <span className="font-display text-[17px] font-extrabold leading-none tabular-nums">{String(u.v).padStart(2, "0")}</span>
                    <span className="text-[8.5px] font-bold uppercase tracking-widest text-white/60">{u.l}</span>
                  </span>
                ))}
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2.5">
              {c.ctaLabel ? (
                <Link href={c.ctaHref || "/service"} onClick={() => playSfx("select")} className="btn-white small">
                  {c.ctaLabel} <i className="bi-arrow-right text-[12px]" aria-hidden />
                </Link>
              ) : null}
              {c.secondaryLabel ? (
                <Link href={c.secondaryHref || "/product"} onClick={() => playSfx("select")} className="btn-frame small !border-white/25 !bg-white/10 !text-white hover:!bg-white/15">
                  {c.secondaryLabel} <i className="bi-arrow-right text-[12px]" aria-hidden />
                </Link>
              ) : null}
            </div>
          </div>
          {c.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={c.image}
              alt=""
              className="max-h-56 w-full max-w-xs rounded-2xl border border-white/15 object-cover shadow-2xl md:w-72"
            />
          ) : (
            <div className="hidden shrink-0 md:block" aria-hidden>
              <div className="grid size-44 place-items-center rounded-3xl border border-white/15 bg-white/5 text-7xl backdrop-blur-sm">
                {c.emoji}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </section>
  );
}

/* ─── stats ─────────────────────────────────────────────────────────────── */

function StatsStrip() {
  const site = useSiteData();
  const items = site.home.stats?.items || [];
  if (!site.home.stats?.enabled || !items.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-8" aria-label="Stats">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((it, i) => {
          const num = parseInt((it.value || "").replace(/[^\d]/g, ""), 10) || 0;
          const suffix = (it.value || "").replace(/[\d,]/g, "");
          return (
            <div key={it.id || i} className="frame-card flex flex-col items-center gap-1 p-5 text-center">
              <i className={`${it.icon || "bi-graph-up-arrow"} text-xl text-[var(--signal)]`} aria-hidden />
              <span className="font-display text-2xl font-extrabold tracking-tight">
                {num > 0 ? <NumberTicker value={num} /> : it.value}
                <span className="title-accent">{suffix}</span>
              </span>
              <span className="text-[12px] text-muted-foreground">{it.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ─── beam section ──────────────────────────────────────────────────────── */

function BeamSection() {
  const site = useSiteData();
  const beam = site.home.beam;
  if (!beam?.enabled) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-8" aria-label={beam.title || "Workflow"}>
      <div className="frame-card overflow-hidden px-6 py-10">
        <div className="mb-6 text-center">
          <Eyebrow>How I work</Eyebrow>
          <h2 className="page-title !text-[clamp(1.6rem,1.2rem+1.6vw,2.2rem)]">{beam.title}</h2>
          <p className="mx-auto mt-2 max-w-lg text-[14px] text-muted-foreground">{beam.subtitle}</p>
        </div>
        <div className="flex justify-center">
          <DataFlowBeam config={beam} />
        </div>
      </div>
    </section>
  );
}

/* ─── reviews carousel ──────────────────────────────────────────────────── */

function Reviews() {
  const site = useSiteData();
  const t = site.testimonials || [];
  const [idx, setIdx] = useState(0);
  if (!t.length) return null;
  const cur = t[idx % t.length];
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-8" aria-label="Client reviews">
      <div className="mb-2 flex items-end justify-between">
        <h2 className="page-title hairline-title">Client Reviews</h2>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Previous review"
            className="btn-frame small !min-h-[36px] !px-3"
            onClick={() => {
              playSfx("swipe");
              setIdx((i) => (i - 1 + t.length) % t.length);
            }}
          >
            <i className="bi-arrow-left text-[13px]" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next review"
            className="btn-frame small !min-h-[36px] !px-3"
            onClick={() => {
              playSfx("swipe");
              setIdx((i) => (i + 1) % t.length);
            }}
          >
            <i className="bi-arrow-right text-[13px]" aria-hidden />
          </button>
        </div>
      </div>
      <p className="mb-6 flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <i className="bi-shield-check" aria-hidden /> Client identities are kept private — names shortened on request.
      </p>
      <AnimatePresence mode="wait">
        <motion.div
          key={cur.id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.3 }}
          className="frame-card overflow-hidden"
        >
          <div className="grid md:grid-cols-[1.2fr_1fr]">
            <div className="flex flex-col justify-center gap-4 p-6 sm:p-8">
              <span className="grid size-10 place-items-center rounded-xl bg-[linear-gradient(var(--cta-top),var(--cta-bottom))] text-lg text-white shadow">
                <i className="bi-chat-quote-fill" aria-hidden />
              </span>
              <h3 className="font-display text-xl font-bold sm:text-2xl">{cur.role || "Client Review"}</h3>
              <p className="text-[12.5px] font-medium text-muted-foreground">
                <i className="bi-whatsapp mr-1 text-[var(--signal)]" aria-hidden />
                {cur.name}
              </p>
              <p className="text-[15px] leading-relaxed text-foreground/90">
                &ldquo;{cur.quote}&rdquo;
              </p>
            </div>
            <div className="relative min-h-[180px] overflow-hidden border-t md:border-l md:border-t-0" style={{ background: "radial-gradient(24rem 18rem at 60% 40%, color-mix(in srgb, var(--signal) 18%, transparent), transparent 70%), color-mix(in srgb, var(--foreground) 5%, var(--surface))" }}>
              <div className="absolute inset-0 grid place-items-center" aria-hidden>
                <div className="flex gap-2 opacity-70" style={{ transform: "rotate(-8deg)" }}>
                  {[0, 1, 2].map((k) => (
                    <div key={k} className="h-36 w-16 rounded-lg border border-[color-mix(in_srgb,var(--foreground)_12%,transparent)] bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)]" style={{ transform: `translateY(${k % 2 ? 8 : -8}px)` }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="mt-4 flex justify-center gap-1.5">
        {t.map((_, i) => (
          <button
            key={i}
            aria-label={`Review ${i + 1}`}
            onClick={() => setIdx(i)}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === idx % t.length ? "w-6 bg-[var(--signal)]" : "w-2.5 bg-[color-mix(in_srgb,var(--foreground)_18%,transparent)]"
            )}
          />
        ))}
      </div>
    </section>
  );
}

/* ─── more-from bento: campaign / affiliate / pay me ────────────────────── */

/** One admin-managed "More from the studio" showcase card. */
function StudioCard({ item }: { item: StudioSection }) {
  const hasCover = !!item.image && /^https?:|^\//.test(item.image);
  const icon = item.icon?.startsWith("bi-") ? item.icon : "bi-collection-play";
  const inner = (
    <>
      <div className="relative mb-3 h-32 overflow-hidden rounded-2xl border border-[var(--frame-outline)] bg-[radial-gradient(20rem_10rem_at_50%_120%,rgb(237_53_55/0.22),transparent_70%)]">
        {hasCover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt={item.title} className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="grid h-full place-items-center" aria-hidden>
            <span className="grid size-14 place-items-center rounded-2xl border border-[var(--frame-outline)] bg-accent/60 text-2xl text-foreground/70 transition-transform duration-500 group-hover:scale-110">
              <i className={icon} />
            </span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <h3 className="font-display text-[16.5px] font-bold leading-snug">{item.title}</h3>
        {item.category ? <span className="status-pill">{item.category}</span> : null}
      </div>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{item.description}</p>
      <p className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--signal)]">
        View work <i className="bi-arrow-up-right text-[12px] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
      </p>
    </>
  );
  const cls = "frame-card group flex flex-col p-5 transition-transform duration-300 hover:-translate-y-1";
  if (!item.href) return <div className={cls}>{inner}</div>;
  if (/^https?:/i.test(item.href)) {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer" onClick={() => playSfx("select")} className={cls}>
        {inner}
      </a>
    );
  }
  // internal route (e.g. /Maison, /VirtualFit, /FittingRoom) — SPA navigation
  return (
    <Link href={item.href} onClick={() => playSfx("select")} className={cls}>
      {inner}
    </Link>
  );
}

function MoreBento() {
  const campaign = useCampaignBanner();
  const copy = useCopy();
  const payme = usePayMe();
  const studio = useStudioSections();

  const [method, setMethod] = useState(0);
  const methods = payme.methodsLabel || ["bKash", "Nagad", "Bank"];
  const [notifyState, setNotifyState] = useState<"idle" | "done">("idle");

  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-8" aria-label="More">
      <SectionHead title={copy["home_moreFrom"]} accent={copy["home_moreFromAccent"]} />
      {/* studio showcase — fully managed from Admin → Site Content → More from Studio */}
      {studio.length > 0 && (
        <div className="mb-4 grid gap-4 md:grid-cols-3">
          {studio.map((item) => (
            <StudioCard key={item.id} item={item} />
          ))}
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {/* campaign mini */}
        <div className="frame-card flex flex-col justify-between p-5 md:col-span-2">
          <div>
            <span className="status-pill mb-3">
              <i className="bi-megaphone" aria-hidden /> Campaign
            </span>
            <h3 className="font-display text-xl font-bold">{campaign.title}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">{campaign.subtitle}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link href="/campaign" onClick={() => playSfx("select")} className="btn-cta small">
              View campaign <i className="bi-arrow-right text-[12px]" aria-hidden />
            </Link>
            <button
              type="button"
              className="btn-frame small"
              onClick={async () => {
                playSfx("success");
                setNotifyState("done");
                try {
                  await dbPush("campaign-notifications", {
                    at: Date.now(),
                    source: "home-mini",
                  });
                } catch {}
              }}
            >
              <i className={notifyState === "done" ? "bi-bell-fill" : "bi-bell"} aria-hidden />
              {notifyState === "done" ? "You'll be notified" : "Notify me"}
            </button>
          </div>
        </div>

        {/* pay me */}
        {payme.enabled ? (
          <div className="frame-card md:col-span-2">
            <div className="grid md:grid-cols-[1fr_1.1fr]">
              <div className="flex flex-col justify-center p-6">
                <h3 className="font-display text-xl font-bold sm:text-2xl">{payme.title}</h3>
                <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
                  {payme.description}
                </p>
                <Link
                  href={payme.detailsHref || "/pay"}
                  onClick={() => playSfx("select")}
                  className="btn-frame small mt-4 w-fit"
                >
                  View payment details <i className="bi-arrow-right text-[12px]" aria-hidden />
                </Link>
              </div>
              <div className="border-t p-6 md:border-l md:border-t-0" style={{ background: "radial-gradient(24rem 16rem at 50% 120%, rgb(237 53 55 / 0.14), transparent 70%)" }}>
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                  <div className="frame-card flex items-center gap-3 p-3.5">
                    <div className="pay-qr size-16">
                      {payme.qr ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={payme.qr} alt="Payment QR" className="size-full object-contain" />
                      ) : (
                        <i className="bi-qr-code text-3xl text-black/70" aria-hidden />
                      )}
                    </div>
                    <div>
                      <p className="text-[14px] font-bold">Scan &amp; pay</p>
                      <p className="text-[12px] text-muted-foreground">Open the QR in your payment app</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {methods.map((m, i) => (
                      <button
                        key={m}
                        type="button"
                        className="pill-tab !py-1.5 !text-[12px]"
                        data-active={i === method}
                        onClick={() => {
                          playSfx("swipe");
                          setMethod(i);
                        }}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/* ─── trust bar + CTA ───────────────────────────────────────────────────── */

function TrustBar() {
  const copy = useCopy();
  return (
    <div className="trust-bar mx-auto max-w-6xl" aria-hidden>
      <span>
        <i className="bi-shield-lock" /> {copy["home_trust1"]}
      </span>
      <span>
        <i className="bi-patch-check" /> {copy["home_trust2"]}
      </span>
      <span>
        <i className="bi-activity" /> {copy["home_trust3"]}
      </span>
    </div>
  );
}

function CtaSection() {
  const site = useSiteData();
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-8" aria-label="Get started">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.5 }}
        className="offer-card relative overflow-hidden rounded-3xl px-6 py-12 text-center sm:py-16"
      >
        <div className="pointer-events-none absolute inset-x-0 -bottom-40 mx-auto size-[560px] opacity-70" aria-hidden style={{ maskImage: "radial-gradient(circle, black 50%, transparent 72%)", WebkitMaskImage: "radial-gradient(circle, black 50%, transparent 72%)" }}>
          <Globe />
        </div>
        <div className="relative">
          <h2 className="page-title mx-auto max-w-xl">
            Ready to move
            <span className="title-muted block">your project forward?</span>
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[14.5px] text-muted-foreground">
            Get help with planning, building, payments and deployment — end to end.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/service" onClick={() => playSfx("select")} className="btn-cta group">
              Find a service
              <span className="grid size-5 place-items-center rounded-full bg-white/20 transition-transform group-hover:translate-x-0.5">
                <i className="bi-arrow-right text-[11px]" aria-hidden />
              </span>
            </Link>
            <Link href="/contact" onClick={() => playSfx("select")} className="btn-white">
              Book a call
            </Link>
          </div>
          <p className="mt-6 text-[12px] text-muted-foreground">
            {site.identity.availability} · {site.identity.location}
          </p>
        </div>
      </motion.div>
    </section>
  );
}

/* ─── products marquee teaser ───────────────────────────────────────────── */

function ProductsTeaser() {
  const copy = useCopy();
  const { products } = useProducts();
  const featured = products.filter((p) => p.featured).slice(0, 6);
  const list = featured.length ? featured : products.slice(0, 6);
  if (!list.length) return null;
  return (
    <section className="py-10" aria-label="Digital products">
      <div className="mx-auto mb-6 flex max-w-6xl items-end justify-between px-4 sm:px-8">
        <div>
          <Eyebrow>Digital Store</Eyebrow>
          <h2 className="page-title !text-[clamp(1.6rem,1.2rem+1.6vw,2.2rem)]">
            {copy["home_storeTitle"]} <span className="title-accent">{copy["home_storeTitleAccent"]}</span>
          </h2>
        </div>
        <Link href="/product" onClick={() => playSfx("select")} className="btn-frame small hidden sm:inline-flex">
          {copy["home_openStore"]} <i className="bi-arrow-right text-[12px]" aria-hidden />
        </Link>
      </div>
      <Marquee pauseOnHover className="[--duration:26s]">
        {list.map((p) => (
          <Link
            key={p.id}
            href={`/product/view?slug=${p.slug}`}
            onClick={() => playSfx("select")}
            className="frame-card group mx-2 flex w-64 flex-col overflow-hidden transition-transform hover:-translate-y-1"
          >
            <div className="h-32 overflow-hidden border-b border-[var(--frame-outline)] bg-[radial-gradient(20rem_10rem_at_50%_120%,rgb(237_53_55/0.25),transparent_70%)]">
              {p.images?.[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.images[0]} alt={p.title} className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
              ) : (
                <div className="grid h-full place-items-center text-4xl text-muted-foreground/50" aria-hidden>
                  <i className="bi-box-seam" />
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-4">
              <p className="line-clamp-2 text-[13.5px] font-semibold leading-snug">{p.title}</p>
              <p className="mt-auto flex items-baseline gap-2">
                <span className="price-big !text-xl">{formatMoney(p.salePrice || p.price, "৳")}</span>
                {p.salePrice ? (
                  <span className="text-[12px] text-muted-foreground line-through">{formatMoney(p.price, "৳")}</span>
                ) : null}
              </p>
            </div>
          </Link>
        ))}
      </Marquee>
      <div className="mt-5 text-center sm:hidden">
        <Link href="/product" onClick={() => playSfx("select")} className="btn-frame small">
          {copy["home_openStore"]} <i className="bi-arrow-right text-[12px]" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

/* ─── page ──────────────────────────────────────────────────────────────── */

export default function HomePage() {
  return (
    <main>
      <Hero />
      <ServicesSlider />
      <PricingSection />
      <OfferBanner />
      <StatsStrip />
      <BeamSection />
      <ProductsTeaser />
      <Reviews />
      <MoreBento />
      <TrustBar />
      <CtaSection />
    </main>
  );
}
