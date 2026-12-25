"use client";

/* eslint-disable @next/next/no-img-element */
/**
 * Listing Studio — functional store-listing screenshot designer:
 * gradient background library, custom uploads, phone mockup frame,
 * headline/subline text, aspect ratios and PNG export (canvas-rendered,
 * no external dependencies).
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { playSfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

/* gradient library (id → css + stops for canvas) */
const BACKGROUNDS: { id: string; name: string; css: string; stops: string[]; angle: number }[] = [
  { id: "ember", name: "Ember", css: "linear-gradient(160deg,#3b0d0f 0%,#7a1a1c 45%,#ed3537 100%)", stops: ["#3b0d0f", "#7a1a1c", "#ed3537"], angle: 160 },
  { id: "sunset", name: "Sunset", css: "linear-gradient(160deg,#2b0f1e 0%,#a51620 55%,#ff8a5c 100%)", stops: ["#2b0f1e", "#a51620", "#ff8a5c"], angle: 160 },
  { id: "gold", name: "Gold", css: "linear-gradient(160deg,#1c1408 0%,#8a6a1e 55%,#f4c56e 100%)", stops: ["#1c1408", "#8a6a1e", "#f4c56e"], angle: 160 },
  { id: "forest", name: "Forest", css: "linear-gradient(160deg,#07120c 0%,#14503a 55%,#3fd68f 100%)", stops: ["#07120c", "#14503a", "#3fd68f"], angle: 160 },
  { id: "ocean", name: "Ocean", css: "linear-gradient(160deg,#050e18 0%,#123a63 55%,#4aa3e8 100%)", stops: ["#050e18", "#123a63", "#4aa3e8"], angle: 160 },
  { id: "violet", name: "Violet", css: "linear-gradient(160deg,#0d0618 0%,#3b1c68 55%,#9b6cf0 100%)", stops: ["#0d0618", "#3b1c68", "#9b6cf0"], angle: 160 },
  { id: "mono", name: "Mono", css: "linear-gradient(160deg,#0a0a0b 0%,#242428 60%,#3c3c44 100%)", stops: ["#0a0a0b", "#242428", "#3c3c44"], angle: 160 },
  { id: "rose", name: "Rose", css: "linear-gradient(160deg,#1a0a10 0%,#6e1f3a 55%,#e86a9a 100%)", stops: ["#1a0a10", "#6e1f3a", "#e86a9a"], angle: 160 },
  { id: "arc", name: "Arc", css: "radial-gradient(120% 90% at 50% 115%, #ff8a5c 0%, #a51620 45%, #2b0f1e 100%)", stops: ["#2b0f1e", "#a51620", "#ff8a5c"], angle: 0 },
  { id: "spot", name: "Spot", css: "radial-gradient(90% 70% at 50% 30%, #3a3a42 0%, #141416 60%, #0a0a0b 100%)", stops: ["#0a0a0b", "#141416", "#3a3a42"], angle: 0 },
  { id: "dawn", name: "Dawn", css: "linear-gradient(160deg,#141416 0%,#4d2a20 55%,#e8a06a 100%)", stops: ["#141416", "#4d2a20", "#e8a06a"], angle: 160 },
  { id: "mint", name: "Mint", css: "linear-gradient(160deg,#071410 0%,#1a5c48 55%,#7fe8c0 100%)", stops: ["#071410", "#1a5c48", "#7fe8c0"], angle: 160 },
];

const RATIOS = [
  { id: "portrait", label: "Portrait 9:16", w: 1080, h: 1920 },
  { id: "feature", label: "Feature 4:3", w: 1024, h: 768 },
  { id: "wide", label: "Wide 16:9", w: 1920, h: 1080 },
];

export default function StudioPage() {
  const [bgId, setBgId] = useState("ember");
  const [customBg, setCustomBg] = useState<string>("");
  const [headline, setHeadline] = useState("Explore beyond.");
  const [subline, setSubline] = useState("Discover a new perspective.");
  const [showFrame, setShowFrame] = useState(true);
  const [showText, setShowText] = useState(true);
  const [frameColor, setFrameColor] = useState("#111114");
  const [ratio, setRatio] = useState(RATIOS[0]);
  const [shot, setShot] = useState<string>("");
  const [exporting, setExporting] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgInput = useRef<HTMLInputElement>(null);
  const shotInput = useRef<HTMLInputElement>(null);

  const bg = BACKGROUNDS.find((b) => b.id === bgId)!;

  /* ─── canvas render (used for both preview and export) ─── */
  const render = (canvas: HTMLCanvasElement, W: number, H: number, forExport: boolean) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = W;
    canvas.height = H;

    // background
    if (customBg) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, W, H);
        drawRest(ctx, W, H);
      };
      img.src = customBg;
      if (img.complete) drawRest(ctx, W, H);
      return;
    }
    const g =
      bg.id === "arc" || bg.id === "spot"
        ? ctx.createRadialGradient(W / 2, H * (bg.id === "arc" ? 1.15 : 0.3), 0, W / 2, H * (bg.id === "arc" ? 1.15 : 0.3), Math.max(W, H))
        : (() => {
            const gr = ctx.createLinearGradient(0, 0, W * Math.cos((bg.angle * Math.PI) / 180) * 0.8, H * Math.sin((bg.angle * Math.PI) / 180) * 0.8);
            return gr;
          })();
    g.addColorStop(0, bg.stops[0]);
    g.addColorStop(0.5, bg.stops[1]);
    g.addColorStop(1, bg.stops[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    drawRest(ctx, W, H);
  };

  const drawRest = (ctx: CanvasRenderingContext2D, W: number, H: number) => {
    const s = W / 1080; // scale factor relative to design units

    // phone mockup
    if (showFrame) {
      const pw = W * 0.34;
      const ph = pw * 2.02;
      const px = (W - pw) / 2;
      const py = showText ? H * 0.34 : (H - ph) / 2;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 40 * s;
      ctx.shadowOffsetY = 18 * s;
      roundRect(ctx, px, py, pw, ph, pw * 0.16);
      ctx.fillStyle = frameColor;
      ctx.fill();
      ctx.restore();
      // screen
      roundRect(ctx, px + pw * 0.035, py + pw * 0.045, pw * 0.93, ph * 0.91, pw * 0.13);
      ctx.fillStyle = customBg ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.07)";
      ctx.fill();
      // screenshot inside the screen
      if (shot) {
        const img = new Image();
        img.onload = () => {
          const sx = px + pw * 0.035, sy = py + pw * 0.045, sw = pw * 0.93, sh = ph * 0.91;
          ctx.save();
          roundRect(ctx, sx, sy, sw, sh, pw * 0.13);
          ctx.clip();
          const r = Math.max(sw / img.width, sh / img.height);
          const iw = img.width * r, ih = img.height * r;
          ctx.drawImage(img, sx + (sw - iw) / 2, sy + (sh - ih) / 2, iw, ih);
          ctx.restore();
        };
        img.src = shot;
      }
      // notch
      ctx.beginPath();
      ctx.ellipse(W / 2, py + pw * 0.085, pw * 0.09, pw * 0.032, 0, 0, Math.PI * 2);
      ctx.fillStyle = frameColor;
      ctx.fill();
    }

    // text
    if (showText) {
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 14 * s;
      const titleSize = Math.max(30, W * 0.072);
      ctx.font = `800 ${titleSize}px "Bricolage Grotesque", system-ui, sans-serif`;
      wrapText(ctx, headline || "", W / 2, H * 0.14, W * 0.82, titleSize * 1.14);
      ctx.shadowBlur = 0;
      if (subline) {
        ctx.fillStyle = "rgba(255,255,255,0.78)";
        const subSize = Math.max(15, W * 0.026);
        ctx.font = `500 ${subSize}px "DM Sans", system-ui, sans-serif`;
        wrapText(ctx, subline, W / 2, H * 0.14 + ((headline ? headline.split("\n").length : 1)) * titleSize * 1.2 + subSize * 1.4, W * 0.7, subSize * 1.35);
      }
    }
  };

  const wrapText = (ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lh: number) => {
    const lines: string[] = [];
    for (const raw of text.split("\n")) {
      let line = "";
      for (const word of raw.split(" ")) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      lines.push(line);
    }
    let yy = y;
    for (const l of lines) {
      ctx.fillText(l, cx, yy);
      yy += lh;
    }
  };

  const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  /* live preview render */
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const previewW = 560;
    const previewH = Math.round((previewW * ratio.h) / ratio.w);
    render(c, previewW, previewH, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgId, customBg, headline, subline, showFrame, showText, frameColor, ratio, shot]);

  const exportPng = async () => {
    setExporting(true);
    playSfx("select");
    try {
      const c = document.createElement("canvas");
      // wait a tick for any image loads inside render
      await new Promise((r) => setTimeout(r, 120));
      render(c, ratio.w, ratio.h, true);
      await new Promise((r) => setTimeout(r, 300));
      const url = c.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `listing-${bgId}-${ratio.id}.png`;
      a.click();
      playSfx("success");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--background)]">
      {/* studio top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-[var(--frame-outline)] bg-[color-mix(in_srgb,var(--background)_88%,transparent)] px-4 py-2.5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 text-[13px] font-bold">
            <span className="grid size-7 place-items-center rounded-lg bg-[linear-gradient(var(--cta-top),var(--cta-bottom))] text-white">
              <i className="bi-palette text-[13px]" aria-hidden />
            </span>
            Listing Studio
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-frame small !min-h-[36px]" onClick={() => setMobileNav((v) => !v)} aria-label="Toggle panels">
            <i className="bi-sliders text-[14px]" aria-hidden />
          </button>
          <button type="button" className="btn-cta small !min-h-[36px]" onClick={exportPng} disabled={exporting}>
            <i className="bi-download text-[13px]" aria-hidden /> {exporting ? "Rendering…" : "Export PNG"}
          </button>
        </div>
      </header>

      <div className={cn("grid lg:grid-cols-[240px_1fr_260px]", mobileNav ? "grid-cols-1" : "hidden lg:grid")}>
        {/* left: backgrounds */}
        <aside className="border-b border-[var(--frame-outline)] p-4 lg:border-b-0 lg:border-r">
          <p className="eyebrow mb-3">Library</p>
          <div className="field-icon mb-4 !min-h-[36px]">
            <span className="fi-glyph"><i className="bi-search" aria-hidden /></span>
            <input placeholder="Search backgrounds…" />
          </div>
          <button type="button" className="btn-frame small w-full justify-center" onClick={() => bgInput.current?.click()}>
            <i className="bi-upload text-[13px]" aria-hidden /> Upload background
          </button>
          <input
            ref={bgInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const reader = new FileReader();
              reader.onload = () => setCustomBg(String(reader.result));
              reader.readAsDataURL(f);
            }}
          />
          <p className="eyebrow mb-2 mt-5">Backgrounds <span className="text-[10px] normal-case">{BACKGROUNDS.length}</span></p>
          <div className="grid grid-cols-3 gap-2">
            {BACKGROUNDS.map((b) => (
              <button
                key={b.id}
                type="button"
                title={b.name}
                onClick={() => { playSfx("swipe"); setBgId(b.id); setCustomBg(""); }}
                className={cn(
                  "aspect-square rounded-xl border transition-all",
                  bgId === b.id && !customBg ? "border-[color-mix(in_srgb,var(--signal)_65%,transparent)] ring-2 ring-[color-mix(in_srgb,var(--signal)_25%,transparent)]" : "border-[var(--frame-outline)] hover:scale-105"
                )}
                style={{ background: b.css }}
              />
            ))}
          </div>
          {customBg ? (
            <button type="button" className="btn-frame small mt-3 w-full justify-center" onClick={() => setCustomBg("")}>
              <i className="bi-x" aria-hidden /> Remove custom
            </button>
          ) : null}
          <Link href="/" className="mt-6 inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground">
            <i className="bi-arrow-left" aria-hidden /> Back to MojahidX
          </Link>
        </aside>

        {/* center: canvas */}
        <section className="flex flex-col items-center gap-4 p-5">
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <span className="rounded-full border border-[var(--frame-outline)] px-3 py-1">Poster 1</span>
          </div>
          <div className="studio-canvas relative w-full max-w-[560px]">
            <canvas ref={canvasRef} className="block h-auto w-full" style={{ aspectRatio: `${ratio.w}/${ratio.h}` }} />
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {RATIOS.map((r) => (
              <button key={r.id} type="button" className="pill-tab !py-1.5 !text-[12px]" data-active={ratio.id === r.id} onClick={() => { playSfx("swipe"); setRatio(r); }}>
                {r.label}
              </button>
            ))}
          </div>
        </section>

        {/* right: design settings */}
        <aside className="border-t border-[var(--frame-outline)] p-4 lg:border-t-0 lg:border-l">
          <p className="eyebrow mb-3">Design settings</p>

          <p className="mb-1.5 text-[12px] font-bold">Device mockup</p>
          <Toggle label="Show phone frame" checked={showFrame} onChange={setShowFrame} />
          <p className="mb-1.5 mt-3 text-[12px] font-bold">Frame color</p>
          <div className="flex gap-1.5">
            {["#111114", "#2b2b30", "#4a4a52", "#0a0a0b", "#3b0d0f"].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => { playSfx("pop"); setFrameColor(c); }}
                className={cn("size-7 rounded-lg border", frameColor === c ? "border-[var(--signal)] ring-2 ring-[color-mix(in_srgb,var(--signal)_25%,transparent)]" : "border-[var(--frame-outline)]")}
                style={{ background: c }}
                aria-label={c}
              />
            ))}
          </div>

          <p className="mb-1.5 mt-4 text-[12px] font-bold">Screenshot</p>
          <button type="button" className="btn-frame small w-full justify-center" onClick={() => shotInput.current?.click()}>
            <i className="bi-phone" aria-hidden /> Upload screenshot
          </button>
          <input
            ref={shotInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const reader = new FileReader();
              reader.onload = () => setShot(String(reader.result));
              reader.readAsDataURL(f);
            }}
          />
          {shot ? (
            <button type="button" className="btn-frame small mt-2 w-full justify-center" onClick={() => setShot("")}>
              <i className="bi-x" aria-hidden /> Remove screenshot
            </button>
          ) : null}
          <p className="mt-1 text-[10.5px] text-muted-foreground">PNG, JPG or WebP — shown inside the phone screen.</p>

          <p className="mb-1.5 mt-4 text-[12px] font-bold">Listing text</p>
          <Toggle label="Show text" checked={showText} onChange={setShowText} />
          <p className="mb-1.5 mt-3 text-[12px] font-bold">Headline</p>
          <textarea
            rows={2}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none"
          />
          <p className="mb-1.5 mt-3 text-[12px] font-bold">Subline</p>
          <textarea
            rows={2}
            value={subline}
            onChange={(e) => setSubline(e.target.value)}
            className="w-full rounded-xl border border-[var(--input)] bg-[var(--surface)] px-3 py-2 text-[13px] outline-none"
          />
        </aside>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => { playSfx("pop"); onChange(!checked); }}
      className={cn(
        "flex w-full items-center justify-between rounded-xl border p-2.5 text-left text-[12.5px] font-semibold transition-colors",
        checked ? "border-[color-mix(in_srgb,var(--signal)_45%,transparent)] bg-[color-mix(in_srgb,var(--signal)_6%,transparent)]" : "border-[var(--frame-outline)]"
      )}
    >
      {label}
      <span className={cn("relative h-5 w-9 rounded-full transition-colors", checked ? "" : "bg-[color-mix(in_srgb,var(--foreground)_15%,transparent)]")} style={checked ? { background: "linear-gradient(var(--cta-top), var(--cta-bottom))" } : {}}>
        <span className={cn("absolute top-0.5 rounded-full bg-white shadow transition-all", checked ? "left-[calc(100%-1.125rem)]" : "left-0.5")} style={{ width: 16, height: 16 }} />
      </span>
    </button>
  );
}
