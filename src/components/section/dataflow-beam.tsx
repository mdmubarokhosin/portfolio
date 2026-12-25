"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { AnimatedBeam } from "@/components/magicui/animated-beam";
import { cn } from "@/lib/utils";
import { BeamSectionConfig, BeamNode } from "@/lib/types";

/** Renders a single node circle — bootstrap icon, image or just a dot. */
function BeamNodeView({
  node,
  size = "md",
  active = false,
}: {
  node?: BeamNode;
  size?: "md" | "hub";
  active?: boolean;
}) {
  const dim = size === "hub" ? "size-14 md:size-16" : "size-11 md:size-12";
  const img = node?.image || "";
  const icon = node?.icon || "";
  const isUrl = img.startsWith("http") || img.startsWith("/");
  return (
    <div
      data-active={active}
      className={cn(
        "relative z-10 grid shrink-0 place-items-center rounded-full border bg-background shadow-sm ring-4 ring-foreground/5 transition-all duration-300",
        dim,
        icon.startsWith("bi-") || isUrl
          ? "after:hidden"
          : "after:size-2.5 after:rounded-full after:bg-foreground",
        active &&
          "border-[color-mix(in_srgb,var(--signal)_60%,transparent)] bg-[linear-gradient(var(--cta-top),var(--cta-bottom))] text-white after:bg-white shadow-[0_0_0_4px_color-mix(in_srgb,var(--signal)_18%,transparent)]"
      )}
      title={node?.label}
    >
      {isUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt={node?.label || ""} className="size-2/3 rounded-full object-contain" />
      ) : icon.startsWith("bi-") ? (
        <i className={cn(icon, "text-lg md:text-xl")} />
      ) : null}
    </div>
  );
}

/**
 * Merged "DataFlow" section — combines three AnimatedBeam patterns
 * (Multiple Inputs + Multiple Outputs + Routing) into one design.
 * Every label, icon and behaviour is controlled from the Admin Panel.
 *
 * Two layouts:
 *  - Columns (default): inputs → hub → outputs side columns.
 *  - Free canvas: when the admin saves drag & drop `positions`, every node is
 *    placed anywhere on the canvas and beams follow automatically — like a
 *    real-life workflow diagram.
 */
export function DataFlowBeam({ config }: { config: BeamSectionConfig }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hubRef = useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef);
  const reducedMotion = useReducedMotion();

  const inputRefs = [
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
  ];
  const outputRefs = [
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
  ];

  const inputs = config.inputs?.slice(0, 3) ?? [];
  const outputs = config.outputs?.slice(0, 3) ?? [];
  const positions = config.positions && Object.keys(config.positions).length > 0 ? config.positions : null;
  const isCanvas = !!positions;

  // stable fake ref objects for canvas mode (keyed by node id / "hub")
  const canvasRefs = useRef<Map<string, React.MutableRefObject<HTMLDivElement | null>>>(new Map());
  const refFor = useCallback(
    (id: string): React.MutableRefObject<HTMLDivElement | null> => {
      let r = canvasRefs.current.get(id);
      if (!r) {
        r = { current: null };
        canvasRefs.current.set(id, r);
      }
      return r;
    },
    []
  );

  // routing behaviour: cycle the active output (and the pulse origin)
  const [target, setTarget] = useState(0);
  const interval = Math.max(800, config.routingInterval || 1800);
  useEffect(() => {
    if (!inView || reducedMotion || config.mode !== "routing") return;
    const timer = window.setInterval(() => {
      setTarget((c) => (c + 1) % Math.max(1, outputs.length));
    }, interval);
    return () => window.clearInterval(timer);
  }, [inView, reducedMotion, config.mode, interval, outputs.length]);

  /* ─────── FREE CANVAS LAYOUT (admin drag & drop positions) ─────── */
  if (isCanvas) {
    const pos = positions as Record<string, { x: number; y: number }>;
    const hubPos = pos["hub"] || { x: 50, y: 50 };
    const all = [
      ...inputs.map((n, i) => ({ node: n, side: "inputs" as const, idx: i })),
      ...outputs.map((n, i) => ({ node: n, side: "outputs" as const, idx: i })),
    ];
    return (
      <div
        ref={containerRef}
        className="relative mx-auto w-full max-w-3xl"
        style={{ aspectRatio: "16 / 9", minHeight: 340 }}
      >
        {/* beams: node → hub (svg overlay) */}
        {all.map(({ node, side, idx }) => {
          const isOut = side === "outputs";
          const active = isOut && config.mode === "routing" && target === idx && inView;
          const ref = refFor(node.id || `${side}-${idx}`);
          return (
            <AnimatedBeam
              key={`${node.id}-${active ? target : "idle"}`}
              containerRef={containerRef}
              fromRef={isOut ? hubRef : (ref as React.RefObject<HTMLDivElement | null>)}
              toRef={isOut ? (ref as React.RefObject<HTMLDivElement | null>) : hubRef}
              reverse={false}
              curvature={idx % 2 === 0 ? 12 : -12}
              duration={config.mode === "routing" ? 1.8 : 2.6}
              repeat={config.mode === "routing" ? 0 : Infinity}
              delay={(idx % 3) * 0.25}
              gradientStartColor={active ? "#ff4a40" : "#ed3537"}
              gradientStopColor={active ? "#f4c56e" : "#a51620"}
            />
          );
        })}

        {/* hub */}
        <div className="absolute" style={{ left: `${hubPos.x}%`, top: `${hubPos.y}%`, transform: "translate(-50%, -50%)" }}>
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="relative z-10 grid size-14 place-items-center rounded-full border border-white/20 shadow-[0_0_28px_color-mix(in_srgb,var(--signal)_30%,transparent)] ring-4 ring-[color-mix(in_srgb,var(--signal)_12%,transparent)] md:size-16"
              style={{ background: "linear-gradient(var(--cta-top), var(--cta-bottom))" }}
              ref={hubRef}
            >
              <i className="bi-hdd-stack text-xl text-white md:text-2xl" />
            </div>
            <span className="whitespace-nowrap text-xs font-semibold">{config.hubLabel || "Hub"}</span>
          </div>
        </div>

        {/* nodes */}
        {all.map(({ node, side, idx }) => {
          const p = pos[node.id] || { x: side === "inputs" ? 10 : 90, y: 20 + idx * 30 };
          const active = side === "outputs" && config.mode === "routing" && target === idx;
          return (
            <div
              key={node.id || `${side}-${idx}`}
              className="absolute"
              style={{ left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%, -50%)" }}
            >
              <div className="flex flex-col items-center gap-1">
                <div ref={refFor(node.id || `${side}-${idx}`)}>
                  <BeamNodeView node={node} active={active} />
                </div>
                <span className="max-w-24 text-center text-[10px] leading-tight text-muted-foreground">{node.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  /* ─────── CLASSIC COLUMNS LAYOUT ─────── */
  return (
    <div
      ref={containerRef}
      className="relative flex w-full max-w-lg items-center justify-between gap-4 py-4"
    >
      {/* inputs column */}
      <div className="flex flex-col items-center gap-6 md:gap-8">
        <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
          {config.inputTitle || "Inputs"}
        </span>
        {inputs.length
          ? inputs.map((n, i) => (
              <div key={n.id || i} className="flex flex-col items-center gap-1">
                <div ref={inputRefs[i]}>
                  <BeamNodeView node={n} active={config.mode === "routing" && target === i} />
                </div>
                <span className="max-w-20 text-center text-[10px] leading-tight text-muted-foreground">
                  {n.label}
                </span>
              </div>
            ))
          : [0, 1, 2].map((i) => (
              <div key={i} ref={inputRefs[i]}>
                <BeamNodeView />
              </div>
            ))}
      </div>

      {/* hub */}
      <div className="flex flex-col items-center gap-2">
        <div
          className="relative z-10 grid size-16 place-items-center rounded-full border border-white/20 shadow-[0_0_28px_color-mix(in_srgb,var(--signal)_30%,transparent)] ring-4 ring-[color-mix(in_srgb,var(--signal)_12%,transparent)] after:size-3 after:rounded-full"
          style={{ background: "linear-gradient(var(--cta-top), var(--cta-bottom))" }}
          ref={hubRef}
        >
          <i className="bi-hdd-stack text-2xl text-white" />
        </div>
        <span className="text-xs font-semibold">{config.hubLabel || "Hub"}</span>
      </div>

      {/* outputs column */}
      <div className="flex flex-col items-center gap-6 md:gap-8">
        <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
          {config.outputTitle || "Outputs"}
        </span>
        {outputs.length
          ? outputs.map((n, i) => (
              <div key={n.id || i} className="flex flex-col items-center gap-1">
                <div ref={outputRefs[i]}>
                  <BeamNodeView
                    node={n}
                    active={config.mode === "routing" ? target === i : false}
                  />
                </div>
                <span className="max-w-20 text-center text-[10px] leading-tight text-muted-foreground">
                  {n.label}
                </span>
              </div>
            ))
          : [0, 1, 2].map((i) => (
              <div key={i} ref={outputRefs[i]}>
                <BeamNodeView />
              </div>
            ))}
      </div>

      {/* beams: inputs → hub */}
      {inputRefs.map((r, i) => (
        <AnimatedBeam
          key={`in-${i}`}
          containerRef={containerRef}
          fromRef={r}
          toRef={hubRef}
          curvature={i === 0 ? 40 : i === 1 ? 0 : -40}
          duration={config.mode === "routing" ? 1.8 : 2.5}
          repeat={config.mode === "routing" ? 0 : Infinity}
          delay={i * 0.25}
          gradientStartColor="#ff6a5e"
          gradientStopColor="#a51620"
        />
      ))}
      {/* beams: hub → outputs */}
      {outputRefs.map((r, i) => {
        const active = config.mode === "routing" && target === i && inView;
        return (
          <AnimatedBeam
            key={`out-${i}-${active ? target : "idle"}`}
            containerRef={containerRef}
            fromRef={hubRef}
            toRef={r}
            reverse={false}
            curvature={i === 0 ? -40 : i === 1 ? 0 : 40}
            duration={config.mode === "routing" ? 1.8 : 2.5}
            repeat={config.mode === "routing" ? 0 : Infinity}
            delay={config.mode === "routing" ? 0 : i * 0.25}
            gradientStartColor={active ? "#ff4a40" : "#ed3537"}
            gradientStopColor={active ? "#f4c56e" : "#a51620"}
          />
        );
      })}
    </div>
  );
}
