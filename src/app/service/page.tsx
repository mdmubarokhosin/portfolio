"use client";

/**
 * Services marketplace — pill category tabs, search, sort and cards that
 * match the reference pricing design.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { useServices, useCart, formatMoney, useCopy } from "@/lib/db";
import type { Service } from "@/lib/types";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

export default function ServiceMarketplacePage() {
  const copy = useCopy();
  const { services } = useServices();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("popular");

  const categories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category).filter(Boolean))),
    [services]
  );

  const list = useMemo(() => {
    let out = services.filter((s) => s.status !== "draft");
    if (q.trim()) {
      const s = q.toLowerCase();
      out = out.filter(
        (svc) =>
          svc.title.toLowerCase().includes(s) ||
          (svc.description || "").toLowerCase().includes(s) ||
          (svc.features || []).some((f) => f.toLowerCase().includes(s))
      );
    }
    if (category !== "all") out = out.filter((s) => s.category === category);
    if (sort === "price-asc") out = [...out].sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") out = [...out].sort((a, b) => b.price - a.price);
    else if (sort === "fastest") out = [...out].sort((a, b) => (a.deliveryDays || 99) - (b.deliveryDays || 99));
    else out = [...out].sort((a, b) => (b.orderCount || 0) - (a.orderCount || 0));
    return out;
  }, [services, q, category, sort]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <p className="eyebrow mb-2">{copy["service_eyebrow"]}</p>
      <h1 className="page-title">
        {copy["service_title"]} <span className="title-accent">{copy["service_titleAccent"]}</span>
      </h1>
      <p className="mt-3 max-w-xl text-[14.5px] text-muted-foreground">
        {copy["service_subtitle"]}
      </p>
      <hr className="hairline my-8" />

      {/* controls */}
      <div className="mb-7 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={category === "all"}
            data-active={category === "all"}
            className="pill-tab"
            onClick={() => { playSfx("swipe"); setCategory("all"); }}
          >
            All services
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={category === c}
              data-active={category === c}
              className="pill-tab"
              onClick={() => { playSfx("swipe"); setCategory(c as string); }}
            >
              {c}
            </button>
          ))}
          <div className="ms-auto flex items-center gap-2">
            <div className="field-icon !min-h-[38px] w-44 sm:w-56">
              <span className="fi-glyph"><i className="bi-search" aria-hidden /></span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={copy["service_search"]} />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-[38px] rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 text-[13px] outline-none"
              aria-label="Sort services"
            >
              <option value="popular">Popular</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="fastest">Fastest delivery</option>
            </select>
          </div>
        </div>
      </div>

      {/* cards */}
      {list.length === 0 ? (
        <div className="frame-card p-12 text-center text-muted-foreground">{copy["service_empty"]}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s, i) => (
            <ServiceCard key={s.id} s={s} i={i} />
          ))}
        </div>
      )}
    </main>
  );
}

function ServiceCard({ s }: { s: Service; i?: number }) {
  const cart = useCart();
  const copy = useCopy();
  const price = s.salePrice || s.price;
  const hot = (s.features || []).length >= 4;
  const gold = !!s.salePrice;
  return (
    <article
      className={cn(
        "frame-card relative flex flex-col p-5 transition-transform duration-300 hover:-translate-y-0.5",
        gold && "border-[color-mix(in_srgb,var(--gold)_45%,transparent)]"
      )}
    >
      {gold && <span className="badge-gold absolute -top-3 left-5"><i className="bi-lightning-charge-fill text-[10px]" aria-hidden /> Limited offer</span>}
      <div className="mb-3 flex items-start justify-between gap-2">
        <span className="grid size-10 place-items-center rounded-xl border border-[var(--frame-outline)] bg-accent/60 text-[17px]">
          <i className={s.image?.startsWith("bi-") ? s.image : "bi-briefcase"} aria-hidden />
        </span>
        {s.category ? <span className="status-pill">{s.category}</span> : null}
      </div>
      <h3 className="font-display text-[16px] font-bold leading-snug">
        <Link href={`/service/view?slug=${s.slug}`} className="hover:underline">
          {s.title}
        </Link>
      </h3>
      <p className="mt-1.5 line-clamp-2 min-h-[36px] text-[12.5px] leading-relaxed text-muted-foreground">{s.description}</p>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="price-big !text-[1.6rem]">{formatMoney(price, "৳")}</span>
        {s.salePrice ? <span className="text-[12px] text-muted-foreground line-through">{formatMoney(s.price, "৳")}</span> : null}
        {s.deliveryDays ? <span className="text-[11.5px] text-muted-foreground">· {s.deliveryDays}d delivery</span> : null}
      </p>
      <div className="mt-4 flex-1" />
      <div className="flex gap-2">
        <Link href={`/book/?slug=${s.slug}`} onClick={() => playSfx("select")} className={cn("flex-1 justify-center", hot ? "btn-cta small" : "btn-frame small")}>
          {copy["service_book"]} <i className="bi-arrow-right text-[12px]" aria-hidden />
        </Link>
        <button
          type="button"
          aria-label={copy["product_addToCart"]}
          className="btn-frame small !px-3"
          onClick={() => {
            playSfx("success");
            cart.add({ productId: s.id, type: "service", title: s.title, slug: s.slug, price }, 1);
          }}
        >
          <i className="bi-cart-plus text-[14px]" aria-hidden />
        </button>
      </div>
      {s.previewEnabled && s.previewUrl ? (
        <Link
          href={s.previewUrl}
          onClick={() => playSfx("select")}
          className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground hover:text-foreground"
        >
          <i className="bi-play-circle" aria-hidden /> {s.previewLabel || "Live preview"}
        </Link>
      ) : null}
    </article>
  );
}
