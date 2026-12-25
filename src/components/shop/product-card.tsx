/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { ShoppingCart, Download, CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCart, formatMoney } from "@/lib/db";
import { useStoreSettings } from "@/lib/db";
import type { Product } from "@/lib/types";
import { useState } from "react";

export function ProductCard({ product }: { product: Product }) {
  const cart = useCart();
  const store = useStoreSettings();
  const [added, setAdded] = useState(false);
  const image = product.images?.[0];
  const price = product.salePrice != null && product.salePrice > 0 ? product.salePrice : product.price;
  const onSale = product.salePrice != null && product.salePrice > 0 && product.price > product.salePrice;
  const off = onSale ? Math.round(((product.price - price) / product.price) * 100) : 0;

  if (product.status === "draft") return null;

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <Link
        href={`/product/view/?id=${encodeURIComponent(product.slug || product.id)}`}
        className="relative block overflow-hidden bg-muted"
      >
        {image ? (
          <img
            src={image}
            alt={product.title}
            className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
            loading="lazy"
          />
        ) : (
          <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-primary/12 via-accent/40 to-background">
            <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,--theme(--color-primary/10%),transparent_55%)]" />
            <i className="bi-box-seam text-5xl text-foreground/25 transition-transform duration-500 group-hover:scale-110" />
            <i className="bi-stars absolute right-4 top-4 text-lg text-primary/40" />
          </div>
        )}
        {onSale && (
          <Badge className="absolute left-2.5 top-2.5 bg-destructive text-white shadow-md hover:bg-destructive">
            -{off}%
          </Badge>
        )}
        {product.featured && (
          <Badge className="absolute right-2.5 top-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md hover:from-amber-500 hover:to-orange-500">
            <i className="bi-star-fill me-1 text-[10px]" />
            Featured
          </Badge>
        )}
        {product.stock === "out" && (
          <div className="absolute inset-0 grid place-items-center bg-background/60 backdrop-blur-[2px]">
            <Badge variant="outline" className="bg-background">Out of Stock</Badge>
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary/80">
            {product.category || "Digital"}
          </span>
          {product.fileUrl && (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Download className="size-3" /> Downloadable
            </span>
          )}
        </div>
        <Link
          href={`/product/view/?id=${encodeURIComponent(product.slug || product.id)}`}
          className="line-clamp-2 font-semibold leading-snug transition-colors group-hover:text-primary"
        >
          {product.title}
        </Link>
        <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>
        <div className="mt-auto flex items-center justify-between pt-2.5">
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold tracking-tight">{formatMoney(price, store.currencySymbol)}</span>
            {onSale && (
              <span className="text-xs text-muted-foreground line-through">
                {formatMoney(product.price, store.currencySymbol)}
              </span>
            )}
          </div>
          <Button
            size="sm"
            className="gap-1.5 shadow-sm transition-all active:scale-95"
            disabled={product.stock === "out"}
            onClick={() => {
              cart.add({
                productId: product.id,
                type: "product",
                title: product.title,
                slug: product.slug || product.id,
                price,
                image,
              });
              setAdded(true);
              setTimeout(() => setAdded(false), 1500);
            }}
          >
            {added ? <CheckCircle2 className="size-4" /> : <ShoppingCart className="size-4" />}
            {added ? "Added" : "Add"}
          </Button>
        </div>
      </div>
    </div>
  );
}
