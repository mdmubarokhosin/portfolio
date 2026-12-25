"use client";

/**
 * Top announcement bar — admin controlled message, price pill, live countdown.
 * Sits above the floating pill navbar with the signature glowing bottom edge.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAnnouncement } from "@/lib/db";
import { playSfx } from "@/lib/sfx";

function useCountdown(target?: string) {
  const [left, setLeft] = useState<{ d: number; h: number; m: number; s: number } | null>(null);
  useEffect(() => {
    if (!target) return setLeft(null);
    const end = new Date(target).getTime();
    if (isNaN(end)) return setLeft(null);
    const tick = () => {
      const diff = end - Date.now();
      if (diff <= 0) return setLeft(null);
      setLeft({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [target]);
  return left;
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function AnnouncementBar() {
  const a = useAnnouncement();
  const pathname = usePathname();
  const left = useCountdown(a.countdownEndsAt || undefined);
  const p = pathname.toLowerCase();
  if (!a.enabled) return null;
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/studio") ||
    p.startsWith("/maison") ||
    p.startsWith("/virtualfit") ||
    p.startsWith("/fittingroom")
  )
    return null;

  const inner = (
    <>
      {a.emoji ? <span aria-hidden>{a.emoji}</span> : null}
      <span className="font-semibold">{a.message}</span>
      {a.priceLabel ? (
        <span className="ml-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[12.5px] font-bold">
          {a.priceLabel}
        </span>
      ) : null}
      {left ? (
        <span className="ml-1 inline-flex items-center gap-1.5 text-white/75">
          <span className="mx-1 h-3.5 w-px bg-white/20" aria-hidden />
          <span className="text-white/70">{a.countdownPrefix || "Ends in"}</span>
          <span className="font-bold tabular-nums text-white">
            {left.d > 0 ? `${left.d}d ` : ""}
            {pad(left.h)}:{pad(left.m)}:{pad(left.s)}
          </span>
        </span>
      ) : null}
      <i className="bi-arrow-right ml-0.5 text-[13px] transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
    </>
  );

  return (
    <div className="announce-bar relative z-40">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-2 text-center text-[13px] announce-glow">
        {a.href ? (
          <Link
            href={a.href}
            onClick={() => playSfx("select")}
            className="group inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1"
          >
            {inner}
          </Link>
        ) : (
          <span className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">{inner}</span>
        )}
      </div>
    </div>
  );
}
