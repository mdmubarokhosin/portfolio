"use client";

/**
 * AnimatedThemeToggler — Magic UI style theme switcher built on the
 * View Transitions API. The new theme expands from the button (or the
 * viewport center with `fromCenter`) through an animated `clip-path` —
 * circle or hexagon — with a graceful instant fallback on unsupported
 * browsers and when the visitor prefers reduced motion.
 *
 * Ported for this site: same behaviour as `@magicui/animated-theme-toggler`,
 * styled in the signature round icon-button chrome (no paid dependencies).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

type ThemeTogglerVariant = "circle" | "hexagon";

export interface AnimatedThemeTogglerProps extends React.ComponentProps<"button"> {
  /** Clip-path shape of the view transition (default: circle). */
  variant?: ThemeTogglerVariant;
  /** Transition duration in ms (default: 600). */
  duration?: number;
  /** Expand from the viewport center instead of the button. */
  fromCenter?: boolean;
}

/** Regular hexagon polygon (px coords) with radius `r` around point (x, y). */
function hexagonPolygonAt(x: number, y: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    pts.push(`${(x + r * Math.cos(angle)).toFixed(1)}px ${(y + r * Math.sin(angle)).toFixed(1)}px`);
  }
  return `polygon(${pts.join(", ")})`;
}

export function AnimatedThemeToggler({
  variant = "circle",
  duration = 600,
  fromCenter = false,
  className,
  onClick,
  ...props
}: AnimatedThemeTogglerProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // derived — no state syncing needed
  const isDark = mounted ? resolvedTheme !== "light" : true;

  const toggleTheme = useCallback(() => {
    const nextTheme = isDark ? "light" : "dark";
    playSfx("pop");

    const canTransition =
      typeof document !== "undefined" &&
      "startViewTransition" in document &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!canTransition) {
      setTheme(nextTheme);
      return;
    }

    const transition = (document as Document & { startViewTransition: (cb: () => void) => { ready: Promise<void> } }).startViewTransition(
      () => {
        flushSync(() => setTheme(nextTheme));
      }
    );

    void transition.ready.then(() => {
      const docEl = document.documentElement;
      let x = window.innerWidth / 2;
      let y = window.innerHeight / 2;
      let maxRadius = Math.hypot(x, y);

      if (!fromCenter && buttonRef.current) {
        const { top, left, width, height } = buttonRef.current.getBoundingClientRect();
        const cx = left + width / 2;
        const cy = top + height / 2;
        x = cx;
        y = cy;
        maxRadius = Math.hypot(
          Math.max(left, window.innerWidth - left),
          Math.max(top, window.innerHeight - top)
        );
      }

      const clipFrom =
        variant === "circle"
          ? `circle(0px at ${x}px ${y}px)`
          : hexagonPolygonAt(x, y, 0);
      const clipTo =
        variant === "circle"
          ? `circle(${maxRadius}px at ${x}px ${y}px)`
          : hexagonPolygonAt(x, y, maxRadius);

      docEl.animate(
        { clipPath: [clipFrom, clipTo] },
        {
          duration,
          easing: "ease-in-out",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    });
  }, [isDark, setTheme, variant, duration, fromCenter]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) toggleTheme();
      }}
      aria-label={mounted ? (isDark ? "Switch to light theme" : "Switch to dark theme") : "Toggle theme"}
      title={variant === "hexagon" ? "Toggle theme (hexagon)" : "Toggle theme"}
      data-state={mounted ? (isDark ? "dark" : "light") : undefined}
      className={cn(
        "group relative grid size-8.5 shrink-0 place-items-center rounded-full border border-transparent text-[15px] leading-none transition-all",
        "text-muted-foreground hover:border-[color-mix(in_srgb,var(--foreground)_12%,transparent)] hover:bg-accent/70 hover:text-foreground",
        className
      )}
      style={{ width: 34, height: 34 }}
      {...props}
    >
      <span
        className="absolute inset-0 rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: "radial-gradient(12px 12px at 50% 50%, color-mix(in srgb, var(--signal) 18%, transparent), transparent)" }}
        aria-hidden
      />
      <i
        className={cn("bi relative transition-transform duration-500", mounted && isDark ? "bi-moon-stars-fill rotate-0" : "bi-sun-fill rotate-180")}
        aria-hidden
      />
    </button>
  );
}
