"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Digital products marketplace — search, category tabs, sorting and cards.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { useProducts, useCart, formatMoney, useCopy } from "@/lib/db";
import type { Product } from "@/lib/types";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

export default function ProductMarketplacePage() {
  const copy = useCopy();
  const { products } = useProducts();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("popular");

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products]
  );

  const list = useMemo(() => {
    let out = products.filter((p) => p.status !== "draft");
    if (q.trim()) {
      const s = q.toLowerCase();
      out = out.filter(
        (p) =>
          p.title.toLowerCase().includes(s) ||
          (p.description || "").toLowerCase().includes(s) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(s))
      );
    }
    if (category !== "all") out = out.filter((p) => p.category === category);
    if (sort === "price-asc") out = [...out].sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") out = [...out].sort((a, b) => b.price - a.price);
    else out = [...out].sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0) || a.price - b.price);
    return out;
  }, [products, q, category, sort]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <p className="eyebrow mb-2">{copy["product_eyebrow"]}</p>
      <h1 className="page-title">
        {copy["product_title"]} <span className="title-accent">{copy["product_titleAccent"]}</span>
      </h1>
      <p className="mt-3 max-w-xl text-[14.5px] text-muted-foreground">
        {copy["product_subtitle"]}
      </p>
      <hr className="hairline my-8" />

      <div className="mb-7 flex flex-wrap items-center gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={category === "all"}
          data-active={category === "all"}
          className="pill-tab"
          onClick={() => { playSfx("swipe"); setCategory("all"); }}
        >
          All products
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
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={copy["product_search"]} />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-[38px] rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 text-[13px] outline-none"
            aria-label="Sort products"
          >
            <option value="popular">Popular</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="frame-card p-12 text-center text-muted-foreground">{copy["product_empty"]}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </main>
  );
}

function ProductCard({ p }: { p: Product }) {
  const cart = useCart();
  const copy = useCopy();
  const price = p.salePrice || p.price;
  const out = p.stock === "out";
  return (
    <article className={cn("frame-card flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-0.5", p.featured && "card-glow")}>
      <Link href={`/product/view?slug=${p.slug}`} onClick={() => playSfx("select")} className="relative block h-40 overflow-hidden border-b border-[var(--frame-outline)] bg-[radial-gradient(20rem_10rem_at_50%_120%,rgb(237_53_55/0.22),transparent_70%)]">
        {p.images?.[0] ? (
          <img src={p.images[0]} alt={p.title} loading="lazy" className="size-full object-cover transition-transform duration-500 hover:scale-105" />
        ) : (
          <div className="grid h-full place-items-center text-5xl text-muted-foreground/40" aria-hidden>
            <i className="bi-box-seam" />
          </div>
        )}
        {p.salePrice ? <span className="badge-red absolute left-3 top-3">Save {formatMoney(p.price - p.salePrice, "৳")}</span> : null}
        {out ? <span className="absolute inset-0 grid place-items-center bg-black/55 text-[13px] font-bold text-white">Out of stock</span> : null}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        {p.category ? <span className="status-pill mb-2 w-fit">{p.category}</span> : null}
        <h3 className="font-display text-[15.5px] font-bold leading-snug">
          <Link href={`/product/view?slug=${p.slug}`} className="hover:underline">
            {p.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 min-h-[36px] text-[12.5px] leading-relaxed text-muted-foreground">{p.description}</p>
        <p className="mt-3 flex items-baseline gap-2">
          <span className="price-big !text-[1.5rem]">{formatMoney(price, "৳")}</span>
          {p.salePrice ? <span className="text-[12px] text-muted-foreground line-through">{formatMoney(p.price, "৳")}</span> : null}
        </p>
        <div className="mt-4 flex flex-1 items-end gap-2">
          <Link href={`/product/view?slug=${p.slug}`} onClick={() => playSfx("select")} className="btn-frame small flex-1 justify-center">
            {copy["product_viewDetails"]}
          </Link>
          <button
            type="button"
            disabled={out}
            aria-label={copy["product_addToCart"]}
            className="btn-cta small !px-3"
            onClick={() => {
              playSfx("success");
              cart.add({ productId: p.id, type: "product", title: p.title, slug: p.slug, price, image: p.images?.[0] }, 1);
            }}
          >
            <i className="bi-cart-plus text-[14px]" aria-hidden />
          </button>
        </div>
      </div>
    </article>
  );
}
