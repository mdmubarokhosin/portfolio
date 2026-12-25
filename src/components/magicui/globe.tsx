"use client";

/**
 * Magic UI — Globe (cobe based), added via `npx shadcn@latest add @magicui/globe`.
 * Renders an interactive WebGL globe: drag to rotate, auto-spins when idle.
 * Theme aware (reads the current dark class) and safe for static export.
 */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import createGlobe, { type COBEOptions } from "cobe";
import { useMotionValue, useSpring } from "motion/react";

import { cn } from "@/lib/utils";

type CobeRenderState = Partial<COBEOptions>;
type CobeOptionsWithRender = COBEOptions & {
  onRender?: (state: CobeRenderState) => void;
};

const GLOBE_CONFIG: CobeOptionsWithRender = {
  width: 800,
  height: 800,
  devicePixelRatio: 2,
  phi: 0,
  theta: 0.28,
  dark: 1,
  diffuse: 1.1,
  mapSamples: 16000,
  mapBrightness: 5.5,
  baseColor: [0.62, 0.3, 0.3],
  markerColor: [1, 0.28, 0.26],
  glowColor: [0.62, 0.2, 0.2],
  markers: [
    { location: [23.8103, 90.4125], size: 0.12 }, // Dhaka
    { location: [28.6139, 77.209], size: 0.06 }, // Delhi
    { location: [1.3521, 103.8198], size: 0.06 }, // Singapore
    { location: [40.7128, -74.006], size: 0.05 }, // New York
    { location: [51.5074, -0.1278], size: 0.05 }, // London
  ],
};

type GlobeConfig = Partial<typeof GLOBE_CONFIG>;

export function Globe({
  className,
  config = {},
  markerColor,
}: {
  className?: string;
  config?: GlobeConfig;
  markerColor?: [number, number, number];
}) {
  let phi = 0;
  let width = 0;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerInteracting = useRef<number | null>(null);
  const pointerMovement = useRef(0);
  const [failed, setFailed] = useState(false);
  const r = useMotionValue(0);
  const springR = useSpring(r, { stiffness: 40, damping: 30 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // respect the current color scheme
    const isDark = document.documentElement.classList.contains("dark");
    const theme: Partial<COBEOptions> = isDark
      ? { dark: 1, baseColor: [0.62, 0.3, 0.3], glowColor: [0.62, 0.2, 0.2] }
      : { dark: 0.55, baseColor: [0.98, 0.72, 0.7], glowColor: [0.95, 0.5, 0.45] };

    const onResize = () => {
      if (canvas) width = canvas.offsetWidth;
    };
    onResize();

    let globe: ReturnType<typeof createGlobe> | null = null;
    try {
      const opts: CobeOptionsWithRender = {
        ...GLOBE_CONFIG,
        ...theme,
        ...(markerColor ? { markerColor } : {}),
        ...config,
        width: width * 2,
        height: width * 2,
        onRender: (state) => {
          if (!pointerInteracting.current) phi += 0.0035;
          state.phi = phi + springR.get();
          state.width = width * 2;
          state.height = width * 2;
        },
      };
      globe = createGlobe(canvas, opts);
    } catch (err) {
      console.warn("Globe WebGL unavailable:", err);
      setFailed(true);
    }

    const onWinResize = () => {
      onResize();
      globe?.update({ width: width * 2, height: width * 2 });
    };
    window.addEventListener("resize", onWinResize);

    const t = setTimeout(() => {
      if (canvas) canvas.style.opacity = "1";
    }, 60);

    return () => {
      globe?.destroy();
      window.removeEventListener("resize", onWinResize);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [springR]);

  if (failed) {
    return (
      <div
        className={cn(
          "grid aspect-square w-full place-items-center rounded-full border border-border/60 bg-gradient-to-br from-primary/10 via-transparent to-fuchsia-500/10",
          className
        )}
      >
        <i className="bi-globe-americas text-6xl text-primary/50" />
      </div>
    );
  }

  const canvasStyle: CSSProperties = {
    width: "100%",
    height: "100%",
    maxWidth: "100%",
    aspectRatio: "1 / 1",
    contain: "layout paint size",
    opacity: 0,
    transition: "opacity 1.2s ease",
    cursor: "grab",
  };

  return (
    <canvas
      ref={canvasRef}
      style={canvasStyle}
      className={cn("touch-pan-y select-none", className)}
      onPointerDown={(e) => {
        pointerInteracting.current = e.clientX - pointerMovement.current;
        if (canvasRef.current) canvasRef.current.style.cursor = "grabbing";
      }}
      onPointerUp={() => {
        pointerInteracting.current = null;
        if (canvasRef.current) canvasRef.current.style.cursor = "grab";
      }}
      onPointerOut={() => {
        pointerInteracting.current = null;
        if (canvasRef.current) canvasRef.current.style.cursor = "grab";
      }}
      onMouseMove={(e) => {
        if (pointerInteracting.current !== null) {
          const delta = e.clientX - pointerInteracting.current;
          pointerMovement.current = delta;
          r.set(delta / 220);
        }
      }}
      onTouchMove={(e) => {
        if (e.touches[0] && pointerInteracting.current !== null) {
          const delta = e.touches[0].clientX - pointerInteracting.current;
          pointerMovement.current = delta;
          r.set(delta / 110);
        }
      }}
    />
  );
}
