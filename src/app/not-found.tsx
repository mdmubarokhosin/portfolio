"use client";

/**
 * 404 — "This page sank" — the signature interactive underwater page:
 * draggable digits, drifting fish, bubbles and a mute/unmute button.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCopy } from "@/lib/db";
import { playSfx, sfxEnabled, setSfxEnabled } from "@/lib/sfx";

type FishSpec = { left: number; top: number; size: number; hue: string; dur: number; dir: 1 | -1 };

const FISH: FishSpec[] = Array.from({ length: 9 }, (_, i) => ({
  left: (i * 11 + 6) % 92,
  top: 12 + ((i * 17) % 60),
  size: 14 + ((i * 7) % 14),
  hue: ["#8fb7d9", "#e2a259", "#d97b7b", "#7bd9a3"][i % 4],
  dur: 9 + (i % 5) * 2.5,
  dir: i % 2 === 0 ? 1 : -1,
}));

export default function NotFound() {
  const copy = useCopy();
  const [sound, setSound] = useState(true);
  const dragRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setSound(sfxEnabled()), []);

  // draggable digits
  useEffect(() => {
    const el = dragRef.current;
    if (!el) return;
    const digits = Array.from(el.querySelectorAll<HTMLElement>(".sank-digit"));
    let active: HTMLElement | null = null;
    let sx = 0, sy = 0, ox = 0, oy = 0;

    const down = (e: PointerEvent) => {
      const t = (e.target as HTMLElement).closest(".sank-digit") as HTMLElement | null;
      if (!t) return;
      active = t;
      sx = e.clientX; sy = e.clientY;
      ox = parseFloat(t.dataset.dx || "0");
      oy = parseFloat(t.dataset.dy || "0");
      active.style.transition = "none";
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!active) return;
      const dx = ox + (e.clientX - sx);
      const dy = oy + (e.clientY - sy);
      active.dataset.dx = String(dx);
      active.dataset.dy = String(dy);
      active.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const up = () => {
      if (!active) return;
      active.style.transition = "transform .9s cubic-bezier(.2,.9,.25,1.2)";
      active.style.transform = "translate(0px, 0px)";
      active.dataset.dx = "0";
      active.dataset.dy = "0";
      active = null;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <main className="sank-wrap">
      {/* underwater layer */}
      <div className="sank-sea" aria-hidden>
        {/* light rays */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "repeating-linear-gradient(105deg, rgb(180 220 235 / 0.05) 0 6px, transparent 6px 90px)",
            maskImage: "linear-gradient(to bottom, black, transparent 80%)",
            WebkitMaskImage: "linear-gradient(to bottom, black, transparent 80%)",
          }}
        />
        {/* fish */}
        {FISH.map((f, i) => (
          <span
            key={i}
            className="absolute"
            style={{
              left: `${f.left}%`,
              top: `${f.top}%`,
              animation: `fish-swim-${i % 2} ${f.dur}s ease-in-out infinite alternate`,
            }}
          >
            <svg width={f.size * 1.6} height={f.size} viewBox="0 0 32 20" style={{ transform: f.dir === -1 ? "scaleX(-1)" : undefined }}>
              <ellipse cx="14" cy="10" rx="10" ry="6.5" fill={f.hue} />
              <path d="M24 10 L31 4 L31 16 Z" fill={f.hue} opacity="0.85" />
              <circle cx="10" cy="8.5" r="1.4" fill="#0a141b" />
            </svg>
          </span>
        ))}
        {/* seaweed */}
        {[6, 18, 34, 52, 68, 82, 94].map((x, i) => (
          <svg key={i} viewBox="0 0 20 80" className="absolute bottom-0" style={{ left: `${x}%`, width: 20 + (i % 3) * 6, height: 90 + (i % 4) * 30, opacity: 0.75 }}>
            <path d="M10 80 C4 60 16 52 8 36 C2 22 14 14 10 0" stroke="#2f7d54" strokeWidth="4" fill="none" strokeLinecap="round" />
            <ellipse cx="5" cy="50" rx="4" ry="8" fill="#2f7d54" transform="rotate(-18 5 50)" />
            <ellipse cx="14" cy="26" rx="4" ry="8" fill="#358a5e" transform="rotate(16 14 26)" />
          </svg>
        ))}
        {/* sand */}
        <div
          className="absolute inset-x-0 bottom-0 h-10"
          style={{ background: "linear-gradient(#d8c493, #c4ab74)", borderRadius: "100% 100% 0 0 / 130% 90% 0 0" }}
        />
        {/* bubbles */}
        {[20, 45, 70, 86].map((x, i) => (
          <span
            key={i}
            className="absolute size-2 rounded-full border border-white/30"
            style={{ left: `${x}%`, bottom: 30, animation: `bubble-rise ${5 + i}s linear infinite`, animationDelay: `${i * 1.4}s` }}
          />
        ))}
        <style>{`
          @keyframes fish-swim-0 { from { transform: translateX(0) rotate(-4deg); } to { transform: translateX(9vw) rotate(5deg); } }
          @keyframes fish-swim-1 { from { transform: translateX(0) rotate(4deg); } to { transform: translateX(-9vw) rotate(-5deg); } }
          @keyframes bubble-rise { 0% { transform: translateY(0); opacity: .7; } 100% { transform: translateY(-46vh); opacity: 0; } }
        `}</style>
      </div>

      {/* copy + digits */}
      <div className="relative z-10 px-4 text-center" ref={dragRef}>
        <h1 className="font-display text-[clamp(2.4rem,6vw,4rem)] font-bold leading-tight">
          {copy["nf_title"]} <span className="title-accent">{copy["nf_titleAccent"]}</span>
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-[14.5px] leading-relaxed text-muted-foreground">
          {copy["nf_note1"]}
          <br /> {copy["nf_note2"]}
        </p>
        <div className="mt-6 flex select-none justify-center gap-3 sm:gap-5" aria-hidden>
          {["4", "0", "4"].map((d, i) => (
            <span
              key={i}
              className="sank-digit"
              style={{ transform: `translateY(${i === 1 ? 10 : 0}px)` }}
            >
              {d}
            </span>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" onClick={() => playSfx("select")} className="btn-white small">
            {copy["nf_backHome"]} <i className="bi-arrow-up-right text-[12px]" aria-hidden />
          </Link>
          <Link href="/service" onClick={() => playSfx("select")} className="btn-frame small">
            {copy["nf_explore"]}
          </Link>
        </div>
      </div>

      {/* sound chip */}
      <button
        type="button"
        onClick={() => {
          setSfxEnabled(!sound);
          setSound(!sound);
          if (!sound) playSfx("pop");
        }}
        className="btn-frame small fixed bottom-6 right-5 z-20 !rounded-full"
        aria-label={sound ? "Mute ambient sounds" : "Unmute ambient sounds"}
      >
        <i className={sound ? "bi-volume-up" : "bi-volume-mute"} aria-hidden /> {sound ? "Hear the water" : "Muted"}
      </button>
    </main>
  );
}
