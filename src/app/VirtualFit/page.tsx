"use client";

import { useEffect, useRef } from "react";
import "./styles.css";

/* ============================================================
   VirtualFit: Spatial Try-On — exact recreation (spec §1–§9)
   Static shell is prerendered; every frame-driven behaviour
   lives in the effect below (SSR/prerender safe).
   ============================================================ */

type Colour = [string, string];

interface Item {
  n: string;
  p: number;
  g: [number, number]; // garment background-position (x%, y%)
  m: number;           // model background-position-x (%)
  c: Colour[];
}

/* §3 — data block, verbatim */
const ITEMS: Item[] = [
  { n: "Basic T-shirt", p: 45,  g: [1.14, 3.06],  m: 0.37,  c: [["White", "#f4f2ee"], ["Ash", "#c9c7c2"], ["Charcoal", "#3b3c3f"], ["Navy", "#27324d"]] },
  { n: "Basic Sweater", p: 105, g: [49.7, 1.39],  m: 25.0,  c: [["White", "#f6f4ef"], ["Oat", "#ddd3c2"], ["Sage", "#b9c2ae"], ["Black", "#1f1f21"]] },
  { n: "Linen Shirt",   p: 95,  g: [98.2, 3.33],  m: 49.86, c: [["White", "#f7f6f1"], ["Sand", "#d9ccb4"], ["Sky", "#bcd0e2"], ["Olive", "#717556"]] },
  { n: "Grey Hoodie",   p: 110, g: [1.14, 93.3],  m: 74.77, c: [["Heather", "#a9a9a8"], ["Bone", "#e6e1d6"], ["Forest", "#33463a"], ["Black", "#1f1f21"]] },
  { n: "Ringer Tee",    p: 55,  g: [49.7, 95.3],  m: 99.35, c: [["White / Black", "#f4f2ee"], ["Cream / Navy", "#efe6d3"], ["Grey / Red", "#c9c7c2"], ["White / Green", "#e9efe8"]] },
];

/* §4.4 tabs */
const TABS = ["Tops", "Bottoms", "Outerwear", "Shoes", "Accessories"];

/* §4.9 size chips */
const SIZES = ["S", "M", "L", "XL"];

export default function Page() {
  const appRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const app = appRef.current;
    if (!app) return;

    /* ---------- element handles ---------- */
    const q = <T extends HTMLElement>(sel: string) => app.querySelector(sel) as T;
    const stage = q<HTMLDivElement>(".vf-stage");
    const room = q<HTMLDivElement>(".vf-room");
    const ghost = q<HTMLDivElement>(".vf-ghost");
    const letters = Array.from(ghost.querySelectorAll<HTMLSpanElement>("span"));
    const cards = Array.from(app.querySelectorAll<HTMLDivElement>(".vf-card"));
    const tabs = q<HTMLDivElement>(".vf-tabs");
    const tabBtns = Array.from(tabs.querySelectorAll<HTMLButtonElement>(".vf-tab"));
    const pill = q<HTMLSpanElement>(".vf-pill");
    const buy = q<HTMLDivElement>(".vf-buy");
    const nameLn = q<HTMLDivElement>(".vf-ln-nm");
    const priceLn = q<HTMLDivElement>(".vf-ln-pr");
    const colLn = q<HTMLDivElement>(".vf-ln-cl");
    const thumbG = q<HTMLDivElement>(".vf-thumbg");
    const dotsEl = q<HTMLDivElement>(".vf-dots");
    const chips = Array.from(buy.querySelectorAll<HTMLButtonElement>(".vf-chip"));
    const mCur = q<HTMLDivElement>("#mCur");
    const mNext = q<HTMLDivElement>("#mNext");
    const gridEl = q<HTMLDivElement>(".vf-grid");
    const scanEl = q<HTMLDivElement>(".vf-scan");
    const cur = q<HTMLDivElement>(".vf-cur");
    const ring = q<HTMLDivElement>(".vf-ring");
    const al = q<HTMLButtonElement>(".vf-al");
    const ar = q<HTMLButtonElement>(".vf-ar");

    /* ---------- §1 environment ---------- */
    const mqRM = window.matchMedia("(prefers-reduced-motion: reduce)");
    let RM = mqRM.matches;

    let W = window.innerWidth;
    let H = window.innerHeight;
    let XS: number[] = [0, 0, 0, 0, 0, 0];
    let dragging = false;
    let down = false;

    /* ---------- §5 arc state ---------- */
    let pos = 0;            // float position
    let target = 0;         // integer target
    let intro = RM ? 1 : 0; // §5 intro progress
    let shown = -1;         // outfit currently on the model
    let bought = false;     // buy card initialised?
    let dotsBuilt = -1;
    let sx = 0, sy = 0;     // smoothed pointer offsets [-.5, .5]
    let px = W / 2, py = H / 2;
    let cx = W / 2, cy = H / 2; // cursor lerped position
    let curState = "";
    let curOn = false;
    let anims: Animation[] | null = null;
    let raf = 0;

    const mod = (n: number, m: number) => ((n % m) + m) % m;

    /* ---------- §4.4 tabs pill ---------- */
    const setPill = (animate: boolean) => {
      const act = tabs.querySelector<HTMLButtonElement>(".vf-tab.act");
      if (!act) return;
      if (!animate) pill.style.transition = "none";
      pill.style.transform = `translateX(${act.offsetLeft}px)`;
      pill.style.width = `${act.offsetWidth}px`;
      if (!animate) {
        void pill.offsetHeight; // flush so the next change animates
        pill.style.transition = "";
      }
    };

    /* ---------- §1 geometry: --CW and the XS table ---------- */
    const setCW = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      const phone = W <= 767;
      const cw = phone ? Math.min(W * 0.30, 170) : Math.min(W * 0.148, H * 0.33);
      app.style.setProperty("--CW", `${cw}px`);
      const T = phone ? [0, .36, .5, .56, .6, .62] : [0, .215, .345, .432, .49, .52];
      XS = T.map((v) => v * W);
      setPill(false);
    };

    /* §5 horizontal placement — linear interpolation through XS */
    const xAt = (a: number) => {
      const i0 = Math.min(4, Math.floor(a));
      const f = Math.max(0, Math.min(1, a - i0));
      return XS[i0] + (XS[i0 + 1] - XS[i0]) * f;
    };

    /* ---------- §7 buy card ---------- */
    const setLine = (ln: HTMLDivElement, txt: string) => {
      const t = ln.querySelector<HTMLSpanElement>(".vf-t");
      if (t) t.textContent = txt;
    };

    const rollLine = (ln: HTMLDivElement, txt: string) => {
      const old = ln.querySelector<HTMLSpanElement>(".vf-t");
      if (!old || old.textContent === txt) return;
      /* finish any half-done roll first */
      ln.querySelectorAll<HTMLSpanElement>(".vf-t2").forEach((n) => n.remove());
      old.getAnimations().forEach((a) => a.cancel());
      const nw = document.createElement("span");
      nw.className = "vf-t2";
      nw.textContent = txt;
      ln.appendChild(nw);
      const opts: KeyframeAnimationOptions = { duration: 620, easing: "cubic-bezier(.2,.8,.2,1)" };
      const a1 = old.animate(
        [{ transform: "translateY(0)" }, { transform: "translateY(-110%)" }],
        { ...opts, fill: "forwards" }
      );
      const a2 = nw.animate(
        [{ transform: "translateY(110%)" }, { transform: "translateY(0)" }],
        opts
      );
      let done = false;
      const fin = () => {
        if (done) return;
        done = true;
        old.textContent = txt;
        a1.cancel();
        a2.cancel();
        nw.remove();
      };
      a1.onfinish = fin;
      a2.onfinish = fin;
    };

    const buildDots = (idx: number) => {
      if (dotsBuilt === idx) return;
      dotsBuilt = idx;
      dotsEl.innerHTML = "";
      ITEMS[idx].c.forEach(([nm, hex], di) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "vf-dot" + (di === 0 ? " act" : "");
        b.style.background = hex;
        b.setAttribute("aria-label", nm);
        b.addEventListener("click", () => {
          dotsEl.querySelectorAll<HTMLButtonElement>(".vf-dot").forEach((d) => d.classList.remove("act"));
          b.classList.add("act");
          if (RM) setLine(colLn, `Color · ${nm}`);
          else rollLine(colLn, `Color · ${nm}`);
        });
        dotsEl.appendChild(b);
      });
    };

    const updateBuy = (idx: number, first: boolean) => {
      const it = ITEMS[idx];
      if (first || RM) {
        setLine(nameLn, it.n);
        setLine(priceLn, `$${it.p}`);
        setLine(colLn, `Color · ${it.c[0][0]}`);
      } else {
        rollLine(nameLn, it.n);
        rollLine(priceLn, `$${it.p}`);
        rollLine(colLn, `Color · ${it.c[0][0]}`);
      }
      thumbG.style.backgroundPosition = `${it.g[0]}% ${it.g[1]}%`;
      if (!first && !RM) {
        thumbG.animate(
          [{ transform: "translateY(70%) scale(.8)" }, { transform: "translateY(0) scale(1)" }],
          { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" }
        );
      }
      buildDots(idx);
    };

    /* ---------- §6 try-on scan ---------- */
    const stopScan = () => {
      if (!anims) return;
      anims.forEach((a) => a.cancel());
      anims = null;
    };

    const tryOn = (idx: number) => {
      shown = idx;
      updateBuy(idx, !bought);
      bought = true;
      stopScan();
      const item = ITEMS[idx];
      if (RM) {
        /* reduced motion: outfit swaps instantly */
        mCur.style.backgroundPositionX = `${item.m}%`;
        mCur.style.visibility = "visible";
        return;
      }
      mNext.style.backgroundPositionX = `${item.m}%`;
      const E = "cubic-bezier(.65,0,.35,1)";
      const clip = mNext.animate(
        [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }],
        { duration: 950, easing: E, fill: "forwards" }
      );
      const grid = gridEl.animate(
        [
          { clipPath: "inset(0 0 100% 0)", offset: 0 },
          { clipPath: "inset(0 0 0 0)", offset: 0.5 },
          { clipPath: "inset(100% 0 0 0)", offset: 1 },
        ],
        { duration: 1092, easing: E }
      );
      const scan = scanEl.animate(
        [
          { top: "0%", transform: "scaleX(.2)", opacity: 0, offset: 0 },
          { top: "6%", transform: "scaleX(1)", opacity: 1, offset: 0.08 },
          { top: "94%", transform: "scaleX(1)", opacity: 1, offset: 0.92 },
          { top: "100%", transform: "scaleX(.2)", opacity: 0, offset: 1 },
        ],
        { duration: 950, easing: E }
      );
      const settle = mNext.animate(
        [{ transform: "scale(1.012)" }, { transform: "scale(1)" }],
        { duration: 1250, easing: "ease-out" }
      );
      anims = [clip, grid, scan, settle];
      clip.onfinish = () => {
        mCur.style.backgroundPositionX = `${item.m}%`;
        mCur.style.visibility = "visible";
        stopScan();
      };
    };

    /* ---------- §4.10 cursor state ---------- */
    const applyRing = () => {
      const k =
        (curState === "try" ? 1.5 : curState === "drag" ? 1.2 : curState === "btn" ? 0.6 : 1) *
        (down ? 1.05 : 1);
      ring.style.transform = `scale(${k})`;
    };

    const applyCur = (el?: HTMLElement | null) => {
      let st = "";
      if (dragging) {
        st = "drag";
      } else {
        const t = el !== undefined ? el : (document.elementFromPoint(px, py) as HTMLElement | null);
        if (t && t.closest && t.closest(".vf-card")) st = "try";
        else if (t && t.closest && t.closest("button")) st = "btn";
        else if (t && t.closest && (t.closest(".vf-buy") || t.closest(".vf-tabs") || t.closest(".vf-rail"))) st = "";
        else st = "drag";
      }
      if (st !== curState) {
        curState = st;
        cur.classList.remove("try", "drag", "btn");
        if (st) cur.classList.add(st);
      }
      cur.classList.toggle("down", down);
      applyRing();
    };

    /* ---------- §8 input ---------- */
    let drag: { x0: number; y0: number; pos0: number; moved: number; id: number; card: HTMLDivElement | null } | null = null;
    let vel = 0;
    let lastX = 0;
    let lastT = 0;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      drag = {
        x0: e.clientX,
        y0: e.clientY,
        pos0: pos,
        moved: 0,
        id: e.pointerId,
        card: t && t.closest ? (t.closest(".vf-card") as HTMLDivElement | null) : null,
      };
      dragging = true;
      vel = 0;
      lastX = e.clientX;
      lastT = performance.now();
      try {
        stage.setPointerCapture(e.pointerId);
      } catch (err) {
        void err;
      }
      down = true;
      applyCur();
    };

    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (!curOn) {
        curOn = true;
        cur.classList.add("on");
      }
      if (drag && e.pointerId === drag.id) {
        const dx = e.clientX - drag.x0;
        drag.moved = Math.max(drag.moved, Math.hypot(dx, e.clientY - drag.y0));
        pos = drag.pos0 - dx / XS[1]; // §8: pos = p0 − dx / XS[1]
        const now = performance.now();
        const dt = now - lastT;
        if (dt > 0) vel = vel * 0.8 + ((e.clientX - lastX) / dt) * 0.2; // px/ms
        lastX = e.clientX;
        lastT = now;
      }
      applyCur(e.target as HTMLElement | null);
    };

    const onUp = (e: PointerEvent) => {
      down = false;
      if (drag && e.pointerId === drag.id) {
        dragging = false;
        if (drag.moved < 6) {
          /* §8 click: bring that card to the centre */
          const cd = drag.card;
          if (cd) {
            const i = Number(cd.dataset.i);
            target = Math.round(pos + (mod(i - pos + 5, 10) - 5));
          }
        } else {
          /* §8 flick release */
          target = Math.round(pos - vel * 3.2);
        }
        drag = null;
      }
      applyCur();
    };

    /* §8 wheel: build past 60, step ±1, ≥260ms apart */
    let wAcc = 0;
    let lastStep = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      wAcc += d;
      if (Math.abs(wAcc) >= 60) {
        const dir = wAcc > 0 ? 1 : -1;
        const now = performance.now();
        if (now - lastStep >= 260) {
          target += dir;
          lastStep = now;
        }
        wAcc = 0;
      }
    };

    /* §8 keys */
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        target -= 1;
        e.preventDefault();
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        target += 1;
        e.preventDefault();
      }
    };

    /* §8 tabs: pill slides + full lap (adds 5 to target) */
    tabBtns.forEach((tb) => {
      tb.addEventListener("click", () => {
        tabBtns.forEach((b) => b.classList.remove("act"));
        tb.classList.add("act");
        setPill(true);
        target += 5;
      });
    });

    /* §8 arrow buttons */
    al.addEventListener("click", () => {
      target -= 1;
    });
    ar.addEventListener("click", () => {
      target += 1;
    });

    /* §4.9 size chips */
    chips.forEach((ch) => {
      ch.addEventListener("click", () => {
        chips.forEach((c) => c.classList.remove("act"));
        ch.classList.add("act");
      });
    });

    /* §4.6 sheen sweep on card enter */
    cards.forEach((cd) => {
      const sh = cd.querySelector<HTMLDivElement>(".vf-sheen");
      cd.addEventListener("mouseenter", () => {
        if (RM || !sh) return;
        sh.animate(
          [{ transform: "translateX(-130%)" }, { transform: "translateX(130%)" }],
          { duration: 1000, easing: "linear" }
        );
      });
    });

    const onResize = () => setCW();
    const onRM = () => {
      RM = mqRM.matches;
      if (RM) intro = 1;
    };

    /* ---------- §5 the arc loop ---------- */
    const frame = () => {
      const t = performance.now() / 1000;

      /* pointer offsets smoothed by ×.06 */
      const tx = px / W - 0.5;
      const ty = py / H - 0.5;
      sx += (tx - sx) * 0.06;
      sy += (ty - sy) * 0.06;

      /* spring + intro */
      if (!dragging) {
        if (RM) pos = target;
        else pos += (target - pos) * 0.11;
      }
      if (intro < 1) intro = Math.min(1, intro + 0.012);
      const ie = 1 - Math.pow(1 - intro, 3);

      /* per-card maths */
      for (let i = 0; i < 10; i++) {
        const cd = cards[i];
        const u = mod(i - pos + 5, 10) - 5;
        const a = Math.abs(u);
        const sg = Math.sign(u);
        const x = sg * xAt(a) * ie;

        let s: number;
        let z: number;
        let ry: number;
        let blur = 0;
        let op: number;

        if (a < 1) {
          /* behind the model */
          s = 0.55 + 0.45 * a;
          z = -260 * (1 - a);
          op = a;
          ry = -sg * 16 * a;
        } else {
          const k = a - 1;
          s = 1 / (1 + 0.3 * Math.pow(k, 1.15));
          z = -110 * k;
          ry = -sg * (16 + 9 * Math.min(2, k));
          blur = Math.max(0, k - 1.6) * 2.4;
          op = a > 3.4 ? 1 - (a - 3.4) / 0.8 : 1;
        }

        const bob = RM ? 0 : Math.sin(t * 1.1 + (i % 5) * 1.7) * H * 0.006 * Math.min(1, a);
        const y = bob - (1 - s) * H * 0.04;
        ry += sx * 10; // pointer tilt
        const sc = s * (0.6 + 0.4 * ie);

        cd.style.transform =
          `translate(${x}px, ${y}px) perspective(1300px) translateZ(${z}px) ` +
          `rotateY(${ry}deg) rotateX(${-sy * 6}deg) scale(${sc})`;
        op *= ie;
        cd.style.opacity = String(op);
        cd.style.visibility = op < 0.01 ? "hidden" : "visible";
        cd.style.zIndex = String(a < 1 ? 1 : Math.round(100 - 10 * a));
        cd.style.filter = blur > 0.01 ? `blur(${blur.toFixed(2)}px)` : "";
      }

      /* parallax */
      room.style.transform = `translate3d(${-sx * 22}px, ${-sy * 14}px, 0) scale(${1.08 - 0.03 * ie})`;
      ghost.style.transform = `translate(calc(-50% - ${sx * 40}px), ${-sy * 16}px)`;
      for (let i = 0; i < letters.length; i++) {
        letters[i].style.transform = `translateY(${(1 - ie) * (60 + 30 * i)}px)`;
      }

      /* cursor follow */
      cx += (px - cx) * 0.22;
      cy += (py - cy) * 0.22;
      cur.style.transform = `translate3d(${cx - 29}px, ${cy - 29}px, 0)`;

      /* settle → try-on */
      if (!dragging && Math.abs(target - pos) < 0.02) {
        const idx = ((Math.round(target) % 5) + 5) % 5;
        if (idx !== shown) tryOn(idx);
      }

      raf = requestAnimationFrame(frame);
    };

    /* ---------- boot ---------- */
    setCW();
    raf = requestAnimationFrame(frame);

    /* ---------- listeners ---------- */
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    mqRM.addEventListener("change", onRM);

    /* ---------- §1 page chrome: lock scroll, hide native cursor ---------- */
    const de = document.documentElement;
    const bd = document.body;
    const prev = {
      deOv: de.style.overflow,
      bdOv: bd.style.overflow,
      deCur: de.style.cursor,
      bdCur: bd.style.cursor,
    };
    de.style.overflow = "hidden";
    bd.style.overflow = "hidden";
    if (window.matchMedia("(pointer: fine)").matches) {
      de.style.cursor = "none";
      bd.style.cursor = "none";
    }

    return () => {
      cancelAnimationFrame(raf);
      stopScan();
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      mqRM.removeEventListener("change", onRM);
      de.style.overflow = prev.deOv;
      bd.style.overflow = prev.bdOv;
      de.style.cursor = prev.deCur;
      bd.style.cursor = prev.bdCur;
    };
  }, []);

  const it0 = ITEMS[0];

  return (
    <div className="vf-app" ref={appRef}>
      {/* self-hosted Inter (local asset, no external request) */}
      {/* eslint-disable-next-line @next/next/no-css-tags */}
      <link rel="stylesheet" href="/assets/fonts/experience-fonts.css" />

      {/* §4.1 room */}
      <div className="vf-room" aria-hidden="true" />

      {/* §4.2 ghost FIT word */}
      <div className="vf-ghost" aria-hidden="true">
        <span>F</span>
        <span>I</span>
        <span>T</span>
      </div>

      {/* §4.6 stage + arc + §4.7 model */}
      <div className="vf-stage">
        <div className="vf-arc">
          {Array.from({ length: 10 }, (_, i) => {
            const it = ITEMS[i % 5];
            return (
              <div className="vf-card vf-glass" data-i={i} key={i}>
                <div className="vf-g" style={{ backgroundPosition: `${it.g[0]}% ${it.g[1]}%` }} />
                <div className="vf-nm">{it.n}</div>
                <div className="vf-pr">{"$" + it.p}</div>
                <div className="vf-sheen" />
              </div>
            );
          })}
        </div>
        <div className="vf-model" aria-hidden="true">
          <div id="mCur" className="vf-fig" style={{ visibility: "hidden" }} />
          <div id="mNext" className="vf-fig" />
          <div className="vf-grid" />
          <div className="vf-scan" />
        </div>
      </div>

      {/* §4.4 tabs */}
      <div className="vf-tabs vf-glass">
        <span className="vf-pill" aria-hidden="true" />
        {TABS.map((t, i) => (
          <button type="button" key={t} className={"vf-tab" + (i === 0 ? " act" : "")}>
            {t}
          </button>
        ))}
      </div>

      {/* §4.5 rail */}
      <div className="vf-rail vf-glass">
        <button type="button" className="act" aria-label="Tops">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M6.9 1.6 3.6 2.9 1.6 6.4l2.9 1.8.6-.9V16.9c0 .6.5 1.1 1.1 1.1h7.6c.6 0 1.1-.5 1.1-1.1V7.3l.6.9 2.9-1.8-2-3.5-3.3-1.3C12.2 2.8 11.1 3.4 10 3.4s-2.2-.6-3.1-1.8Z" />
          </svg>
        </button>
        <button type="button" aria-label="Cart">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1.8 2.2h2l2.1 9.6h9.3l2-6.9H5.1" />
            <circle cx="7" cy="16" r="1.5" />
            <circle cx="14.4" cy="16" r="1.5" />
          </svg>
        </button>
        <button type="button" aria-label="Book a visit">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <rect x="2.4" y="3.6" width="15.2" height="13.4" rx="2.4" />
            <path d="M2.4 8h15.2M6.6 1.8v3.2M13.4 1.8v3.2" />
          </svg>
        </button>
        <button type="button" aria-label="Profile">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="10" cy="6.6" r="3.1" />
            <path d="M3.6 17.2c.7-3.4 3.2-5.1 6.4-5.1s5.7 1.7 6.4 5.1" />
          </svg>
        </button>
      </div>

      {/* §4.8 arrows */}
      <button type="button" className="vf-arrow vf-al vf-glass" aria-label="Previous garment">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#222" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 3 5 8l5 5" />
        </svg>
      </button>
      <button type="button" className="vf-arrow vf-ar vf-glass" aria-label="Next garment">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#222" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 3 5 5-5 5" />
        </svg>
      </button>

      {/* §4.9 buy card */}
      <div className="vf-buy vf-glass">
        <div className="vf-thumb">
          <div className="vf-thumbg" style={{ backgroundPosition: `${it0.g[0]}% ${it0.g[1]}%` }} />
        </div>
        <div className="vf-info">
          <div className="vf-ln vf-ln-nm">
            <span className="vf-t">{it0.n}</span>
          </div>
          <div className="vf-ln vf-ln-pr">
            <span className="vf-t">{"$" + it0.p}</span>
          </div>
        </div>
        <div className="vf-size">
          <span className="vf-lab">Size</span>
          <div className="vf-chips">
            {SIZES.map((s) => (
              <button type="button" key={s} className={"vf-chip" + (s === "M" ? " act" : "")}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="vf-col">
          <div className="vf-ln vf-ln-cl">
            <span className="vf-t">{`Color · ${it0.c[0][0]}`}</span>
          </div>
          <div className="vf-dots">
            {it0.c.map(([nm, hex], di) => (
              <button
                type="button"
                key={nm}
                className={"vf-dot" + (di === 0 ? " act" : "")}
                style={{ background: hex }}
                aria-label={nm}
              />
            ))}
          </div>
        </div>
      </div>

      {/* §4.10 cursor */}
      <div className="vf-cur" aria-hidden="true">
        <div className="vf-ring" />
        <div className="vf-cur-dot" />
        <span className="vf-cur-l vf-l-try">TRY ON</span>
        <span className="vf-cur-l vf-l-drag">DRAG</span>
      </div>
    </div>
  );
}
