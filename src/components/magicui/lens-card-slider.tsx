"use client";

/**
 * LensCardSlider — production-ready light-mode infinite card carousel with a
 * physical "glass lens" edge warp (port of the LensCardSlider spec, adapted
 * to this site's design system).
 *
 * Motion model: one continuous rAF loop drives a normalized `offset`
 * (in card units). Cards map to a circular arc — center cards stay flat with
 * subtle parallax while cards entering/leaving the boundaries curve outward
 * (rotateY + arc lift + depth push), all via compositor-friendly transforms
 * for a steady 60fps on desktop and mobile. No WebGL required, zero
 * dependencies.
 *
 * Input: pointer drag, touch swipe, mouse-wheel momentum (horizontal or
 * shift/vertical), keyboard ← →, optional gentle auto-advance with seamless
 * modulo wrap-around.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { playSfx } from "@/lib/sfx";

export interface LensCardSliderProps<T> {
  items: T[];
  /** Render one tall portrait card. */
  renderItem: (item: T, index: number, active: boolean) => React.ReactNode;
  /** 0 = flat row, 1 = full glass-lens curvature (default 0.9). */
  lensStrength?: number;
  /** Gap between cards in px (default 18). */
  gap?: number;
  /** Cards visible across the viewport (default 5 desktop / 3 mobile). */
  visible?: number;
  /** Gentle auto-advance ms interval — 0 disables (default 0). */
  autoAdvance?: number;
  initialIndex?: number;
  className?: string;
  onActiveChange?: (index: number) => void;
}

const MAX_SLOTS = 4; // how far from center a card still renders

export function LensCardSlider<T>({
  items,
  renderItem,
  lensStrength = 0.9,
  gap = 18,
  visible = 5,
  autoAdvance = 0,
  initialIndex = 0,
  className,
  onActiveChange,
}: LensCardSliderProps<T>) {
  const n = items.length;
  const wrapRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const raf = useRef<number>(0);
  const offset = useRef<number>(initialIndex); // continuous, in card units
  const velocity = useRef<number>(0);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const hover = useRef(false);
  const [active, setActive] = useState(initialIndex % Math.max(1, n));
  const [viewportW, setViewportW] = useState(0);
  /** height (px) of the tallest card content — keeps every card fully visible */
  const [contentH, setContentH] = useState(0);
  const [reduced, setReduced] = useState(false);

  const lens = Math.max(0, Math.min(1.4, lensStrength));
  const visMobile = viewportW > 0 && viewportW < 640 ? Math.min(visible, 3) : visible;
  const cardW = viewportW > 0 ? Math.min(240, Math.max(170, viewportW / visMobile - gap)) : 200;

  /* ── wrap helpers (modulo over the item ring) ── */
  const rel = useCallback(
    (i: number, from: number) => {
      let d = (i - from) % n;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return d;
    },
    [n]
  );

  /* ── measure viewport ── */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      setViewportW(entries[0]?.contentRect.width || el.clientWidth);
    });
    ro.observe(el);
    setViewportW(el.clientWidth);
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    return () => ro.disconnect();
  }, []);

  /* ── report active index changes ── */
  const activeRef = useRef(active);
  useEffect(() => {
    if (activeRef.current !== active) {
      activeRef.current = active;
      onActiveChange?.(active);
    }
  }, [active, onActiveChange]);

  /* ── auto-fit the slider height to the tallest card ──
     An offscreen measurer renders the real cards at the live card width and
     reports the tallest one, so no description, price or button is ever
     clipped — whatever the admin saves in the CMS. */
  useEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const update = () => {
      let max = 0;
      for (const child of Array.from(el.children)) {
        const h = (child as HTMLElement).getBoundingClientRect().height;
        if (h > max) max = h;
      }
      if (max > 0) setContentH((prev) => (Math.abs(prev - max) > 1 ? Math.ceil(max) : prev));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items, cardW]);

  /* ── physics loop ── */
  useEffect(() => {
    if (n === 0) return;
    const step = () => {
      if (!dragging.current) {
        // momentum + magnetic snap to the nearest card
        if (Math.abs(velocity.current) > 0.001) {
          offset.current += velocity.current;
          velocity.current *= reduced ? 0.6 : 0.94;
        } else {
          const target = Math.round(offset.current);
          offset.current += (target - offset.current) * (reduced ? 0.3 : 0.14);
        }
        if (autoAdvance > 0 && !hover.current && Math.abs(velocity.current) < 0.002) {
          // gentle drift handled by interval below; keep loop lean
        }
      } else {
        offset.current += velocity.current;
        velocity.current = 0;
      }
      const idx = ((Math.round(offset.current) % n) + n) % n;
      setActive((prev) => (prev === idx ? prev : idx));

      // paint transforms
      const el = wrapRef.current;
      if (el) {
        const cards = el.querySelectorAll<HTMLElement>("[data-slot]");
        cards.forEach((card) => {
          const i = Number(card.dataset.index);
          const p = rel(i, offset.current);
          const ap = Math.abs(p);
          if (ap > MAX_SLOTS + 0.5) {
            card.style.visibility = "hidden";
            return;
          }
          card.style.visibility = "visible";
          const sign = Math.sign(p);
          const curve = p * p * lens; // quadratic arc lift for edge cards
          const rotY = sign * Math.min(38, p * 16 * lens);
          const lift = Math.min(22, curve * 9 * lens); // clamped sink so edge cards are never cut off
          const push = -ap * 46 * lens;
          const scale = 1 - Math.min(0.18, ap * 0.045 * lens);
          const x = p * (cardW + gap);
          card.style.transform = `translate3d(${x.toFixed(1)}px, ${lift.toFixed(1)}px, ${push.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
          card.style.opacity = String(Math.max(0, 1 - Math.max(0, ap - (visMobile - 1) / 2 - 0.4) * 0.55));
          card.style.zIndex = String(100 - Math.round(ap * 10));
        });
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [n, cardW, gap, lens, visMobile, reduced, autoAdvance, rel]);

  /* ── auto-advance ── */
  useEffect(() => {
    if (autoAdvance <= 0 || n < 2) return;
    const t = setInterval(() => {
      if (!dragging.current && !hover.current) velocity.current = 0.02;
    }, autoAdvance);
    return () => clearInterval(t);
  }, [autoAdvance, n]);

  /* ── input handlers ── */
  const dragMoved = useRef(false);
  const downX = useRef(0);
  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = true;
    dragMoved.current = false;
    downX.current = e.clientX;
    lastX.current = e.clientX;
    velocity.current = 0;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastX.current;
    if (Math.abs(e.clientX - downX.current) > 8) dragMoved.current = true;
    lastX.current = e.clientX;
    velocity.current = dx / Math.max(1, cardW + gap);
  };
  const endDrag = () => {
    dragging.current = false;
  };
  // suppress link clicks that were actually drags
  const onClickCapture = (e: React.MouseEvent) => {
    if (dragMoved.current) {
      e.preventDefault();
      e.stopPropagation();
      dragMoved.current = false;
    }
  };
  const onWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      velocity.current = -e.deltaX / (cardW + gap) / 2;
    } else if (e.shiftKey) {
      velocity.current = -e.deltaY / (cardW + gap) / 2;
    } else {
      return; // plain vertical scroll stays with the page
    }
    e.preventDefault();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      velocity.current = -0.35;
      e.preventDefault();
    }
    if (e.key === "ArrowRight") {
      velocity.current = 0.35;
      e.preventDefault();
    }
  };
  const labels = useMemo(() => items.map((_, i) => `Card ${i + 1}`), [items]);

  if (n === 0) return null;

  /* height layout: card content + room for the edge sink.
     No top label strip — the card-name tags above the ring were removed. */
  const EDGE_PAD = 26;
  const estH = contentH || Math.round(cardW * 2.05);

  return (
    <div className={cn("lens-slider select-none", className)}>
      <div
        ref={wrapRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={labels[active] || "Card slider"}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
        onClickCapture={onClickCapture}
        onMouseEnter={() => (hover.current = true)}
        onMouseLeave={() => (hover.current = false)}
        className="relative cursor-grab overflow-hidden outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-[var(--signal)]/40"
        style={{ height: estH + EDGE_PAD, touchAction: "pan-y" }}
      >
        {/* hidden measurer — renders the actual cards offscreen so the ring
            height always fits the tallest card, button included */}
        <div
          ref={measureRef}
          aria-hidden
          className="pointer-events-none absolute -left-[9999px] top-0 flex flex-col gap-2 opacity-0"
          style={{ width: cardW }}
        >
          {items.map((it, i) => (
            <div key={`measure-${i}`}>{renderItem(it, i, false)}</div>
          ))}
        </div>

        {/* thin vertical dividers between slots */}
        <div className="pointer-events-none absolute inset-x-0" style={{ top: 8, bottom: EDGE_PAD }} aria-hidden>
          {Array.from({ length: visMobile + 1 }).map((_, k) => {
            const s = k - visMobile / 2;
            return (
              <span
                key={k}
                className="absolute top-0 bottom-0 w-px bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]"
                style={{ left: `calc(50% + ${(s - 0.5) * (cardW + gap) + cardW / 2 + gap / 2}px)` }}
              />
            );
          })}
        </div>

        {/* the card ring */}
        <div className="absolute inset-x-0" style={{ top: 0, bottom: EDGE_PAD, perspective: "1400px" }}>
          {items.map((it, i) => (
            <div key={i} data-slot data-index={i} className="absolute left-1/2 top-0 h-full will-change-transform" style={{ width: cardW, marginLeft: -cardW / 2 }}>
              {renderItem(it, i, i === active)}
            </div>
          ))}
        </div>
      </div>

      {/* pagination dots — drag, swipe, wheel and ← → keys also navigate */}
      <div className="mt-2.5 flex items-center justify-center gap-1.5">
        {items.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Go to card ${i + 1}`}
            aria-current={i === active}
            onClick={() => {
              const target = i;
              const cur = offset.current;
              let delta = target - ((Math.round(cur) % n) + n) % n;
              if (delta > n / 2) delta -= n;
              if (delta < -n / 2) delta += n;
              velocity.current = 0;
              offset.current = cur + delta; // shortest path around the ring
              playSfx("swipe");
            }}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === active ? "w-6 bg-[var(--signal)]" : "w-2.5 bg-[color-mix(in_srgb,var(--foreground)_18%,transparent)] hover:bg-[color-mix(in_srgb,var(--foreground)_30%,transparent)]"
            )}
          />
        ))}
      </div>
    </div>
  );
}
