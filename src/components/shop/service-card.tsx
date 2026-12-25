/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { ShoppingCart, Clock, PlayCircle, CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCart, formatMoney } from "@/lib/db";
import { useStoreSettings } from "@/lib/db";
import type { Service } from "@/lib/types";
import { useState } from "react";

export function ServiceCard({ service }: { service: Service }) {
  const cart = useCart();
  const store = useStoreSettings();
  const [added, setAdded] = useState(false);

  if (service.status === "draft") return null;

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <Link
        href={`/service/view/?id=${encodeURIComponent(service.slug || service.id)}`}
        className="relative block overflow-hidden bg-muted"
      >
        {service.image ? (
          <img
            src={service.image}
            alt={service.title}
            className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
            loading="lazy"
          />
        ) : (
          <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-emerald-500/10 via-accent/40 to-background">
            <span className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,--theme(--color-emerald-500/10%),transparent_55%)]" />
            <i className="bi-briefcase-fill text-5xl text-foreground/25 transition-transform duration-500 group-hover:scale-110" />
            <i className="bi-lightning-charge-fill absolute right-4 top-4 text-lg text-emerald-500/40" />
          </div>
        )}
        {service.previewEnabled && service.previewUrl && (
          <Badge className="absolute left-2.5 top-2.5 gap-1 bg-primary text-primary-foreground shadow-md">
            <PlayCircle className="size-3" />
            Preview Available
          </Badge>
        )}
        {service.deliveryDays ? (
          <Badge
            variant="outline"
            className="absolute bottom-2.5 right-2.5 gap-1 border-background/30 bg-background/80 backdrop-blur"
          >
            <Clock className="size-3" />
            {service.deliveryDays}d
          </Badge>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary/80">
            {service.category || "Service"}
          </span>
        </div>
        <Link
          href={`/service/view/?id=${encodeURIComponent(service.slug || service.id)}`}
          className="line-clamp-2 font-semibold leading-snug transition-colors group-hover:text-primary"
        >
          {service.title}
        </Link>
        <p className="line-clamp-2 text-sm text-muted-foreground">{service.description}</p>
        {service.features && service.features.length > 0 && (
          <ul className="mt-1 space-y-1">
            {service.features.slice(0, 3).map((f, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-emerald-500" />
                <span className="line-clamp-1">{f}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex items-center justify-between pt-2.5">
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-bold tracking-tight">
              {formatMoney(service.price, store.currencySymbol)}
            </span>
            {service.priceUnit && (
              <span className="text-xs text-muted-foreground">/{service.priceUnit}</span>
            )}
          </div>
          <Button
            size="sm"
            className="gap-1.5 shadow-sm transition-all active:scale-95"
            onClick={() => {
              cart.add({
                productId: service.id,
                type: "service",
                title: service.title,
                slug: service.slug || service.id,
                price: service.price,
                image: service.image,
              });
              setAdded(true);
              setTimeout(() => setAdded(false), 1500);
            }}
          >
            {added ? <CheckCircle2 className="size-4" /> : <ShoppingCart className="size-4" />}
            {added ? "Added" : "Book"}
          </Button>
        </div>
      </div>
    </div>
  );
}
