"use client";

/* eslint-disable @next/next/no-img-element */

/**
 * Maison Edit — Build Your Look.
 *
 * A virtual try-on experience. The model is a canvas compositor that blends
 * pixel-aligned photo variants through soft region masks, revealing each
 * change with a sweep line. Shop panel (left), stage (centre), look panels
 * (right). All imperative logic (canvas, rAF, Web Animations, drag) runs in
 * effects and handlers — the prerendered HTML contains the full static shell.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import "./styles.css";
import { MASK_T2, MASK_T3 } from "./masks-a";
import { MASK_K2, MASK_K3 } from "./masks-b";
import { MASK_S2, MASK_S3 } from "./masks-c";
import { MASK_G2, MASK_G3 } from "./masks-d";

/* ------------------------------ data ------------------------------ */

type Cat = "t" | "k" | "s" | "g";
type Look = Record<Cat, string>;
type Tab = "all" | "tops" | "bottoms" | "shoes" | "bags" | "accessories";

const ASSET = "/assets/experiences/maison";
const SHEET = `${ASSET}/m-sheet.webp`;
const CANVAS_W = 1000;
const CANVAS_H = 1506;

const VARIANT_IMGS: Record<string, string> = {
  t2: `${ASSET}/m-t2.webp`,
  t3: `${ASSET}/m-t3.webp`,
  k2: `${ASSET}/m-k2.webp`,
  k3: `${ASSET}/m-k3.webp`,
  s2: `${ASSET}/m-s2.webp`,
  s3: `${ASSET}/m-s3.webp`,
  g2: `${ASSET}/m-g2.webp`,
  g3: `${ASSET}/m-g3.webp`,
};

const MASKS: Record<string, string> = {
  t2: MASK_T2,
  t3: MASK_T3,
  k2: MASK_K2,
  k3: MASK_K3,
  s2: MASK_S2,
  s3: MASK_S3,
  g2: MASK_G2,
  g3: MASK_G3,
};

interface Product {
  key: string;
  cat: Cat;
  store: string;
  name: string;
  price: number;
  c: number;
  r: number;
  tags: string[];
}

const PRODUCTS: Product[] = [
  { key: "t1", cat: "t", store: "norra", name: "Off-shoulder top", price: 29.9, c: 0, r: 0, tags: ["minimal", "soft"] },
  { key: "t2", cat: "t", store: "meridian", name: "Ribbed turtleneck", price: 34.9, c: 1, r: 0, tags: ["minimal", "sharp"] },
  { key: "t3", cat: "t", store: "lune", name: "Cropped knit cardigan", price: 45.0, c: 2, r: 0, tags: ["romantic", "wine"] },
  { key: "k1", cat: "k", store: "meridian", name: "Pleated mini skirt", price: 49.99, c: 0, r: 1, tags: ["minimal", "sharp"] },
  { key: "k2", cat: "k", store: "norra", name: "Denim mini skirt", price: 39.9, c: 1, r: 1, tags: ["casual"] },
  { key: "k3", cat: "k", store: "ode", name: "Bouclé tweed skirt", price: 59.0, c: 2, r: 1, tags: ["romantic", "soft"] },
  { key: "s1", cat: "s", store: "norra", name: "Leather knee boots", price: 129.0, c: 0, r: 2, tags: ["minimal", "sharp"] },
  { key: "s2", cat: "s", store: "ode", name: "Leather sneakers", price: 89.0, c: 1, r: 2, tags: ["casual"] },
  { key: "s3", cat: "s", store: "lune", name: "Wine knee boots", price: 139.0, c: 2, r: 2, tags: ["romantic", "wine"] },
  { key: "g1", cat: "g", store: "ode", name: "Buckle shoulder bag", price: 189.0, c: 0, r: 3, tags: ["minimal", "sharp"] },
  { key: "g2", cat: "g", store: "lune", name: "Quilted mini bag", price: 159.0, c: 1, r: 3, tags: ["romantic", "soft"] },
  { key: "g3", cat: "g", store: "meridian", name: "Wine top-handle bag", price: 175.0, c: 2, r: 3, tags: ["romantic", "wine"] },
];

const PBYKEY = Object.fromEntries(PRODUCTS.map((p) => [p.key, p])) as Record<string, Product>;

const CATS: Cat[] = ["t", "k", "s", "g"];
const CAT_LABEL: Record<Cat, string> = { t: "Tops", k: "Bottoms", s: "Shoes", g: "Bags" };
const CAT_TO_TAB: Record<Cat, Tab> = { t: "tops", k: "bottoms", s: "shoes", g: "bags" };

const STORE_LABEL: Record<string, string> = {
  norra: "NORRA",
  lune: "Lune&Co",
  meridian: "MERIDIAN",
  ode: "ODE STUDIO",
};

/* Sweep region y-ranges, as fractions of the figure height */
const REGION: Record<Cat, [number, number]> = {
  t: [0.07, 0.53],
  k: [0.32, 0.57],
  s: [0.53, 1],
  g: [0.45, 0.75],
};

const INITIAL_LOOK: Look = { t: "t1", k: "k1", s: "s1", g: "g1" };

const LOOKS: Array<{ name: string; look: Look }> = [
  { name: "Monochrome minimal", look: { t: "t2", k: "k1", s: "s1", g: "g1" } },
  { name: "Wine romance", look: { t: "t3", k: "k3", s: "s3", g: "g3" } },
  { name: "Weekend denim", look: { t: "t1", k: "k2", s: "s2", g: "g2" } },
  { name: "Soft contrast", look: { t: "t2", k: "k3", s: "s3", g: "g2" } },
  { name: "Campus cool", look: { t: "t3", k: "k2", s: "s2", g: "g3" } },
];

/* Product-sheet sprite math (1744×2336 sheet, 523×537 tiles) */
const TX = [44, 610, 1177];
const TY = [42, 611, 1180, 1749];
const SIZE_BY_CH: Record<number, string> = {
  400: "333.46% 584%",
  450: "333.46% 519%",
  537: "333.46% 435.01%",
};

function cropPos(c: number, r: number, ch: number): string {
  const px = (TX[c] / (1744 - 523)) * 100;
  const py = ((TY[r] + (537 - ch) / 2) / (2336 - ch)) * 100;
  return `${px.toFixed(3)}% ${py.toFixed(3)}%`;
}

function cropFull(c: number, r: number, ch: number): CSSProperties {
  return {
    backgroundImage: `url(${SHEET})`,
    backgroundSize: SIZE_BY_CH[ch],
    backgroundPosition: cropPos(c, r, ch),
    backgroundRepeat: "no-repeat",
  };
}

/* ------------------------------ icons ------------------------------ */

function Ico({ size, sw, children }: { size: number; sw?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw ?? 1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const MenuIco = () => (
  <Ico size={22}>
    <path d="M4 7.2h16M4 12h16M4 16.8h16" />
  </Ico>
);

const SearchIco = () => (
  <Ico size={15}>
    <circle cx="11" cy="11" r="6.3" />
    <path d="M15.7 15.7 20 20" />
  </Ico>
);

const HeartIco = ({ on }: { on: boolean }) => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill={on ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 20.3C6.9 16.7 3.5 13.5 3.5 10a4.6 4.6 0 0 1 8.5-2.5A4.6 4.6 0 0 1 20.5 10c0 3.5-3.4 6.7-8.5 10.3z" />
  </svg>
);

const UndoIco = () => (
  <Ico size={17}>
    <path d="M4.5 9.5h9.7a4.9 4.9 0 1 1 0 9.8H9.5" />
    <path d="M8.2 5.6 4.4 9.5l3.8 3.9" />
  </Ico>
);

const BodyIco = () => (
  <Ico size={17}>
    <circle cx="12" cy="5.3" r="2.3" />
    <path d="M12 7.6v6.2" />
    <path d="M7.8 10.4h8.4" />
    <path d="m12 13.8-3.3 6" />
    <path d="m12 13.8 3.3 6" />
  </Ico>
);

const TopIco = ({ size = 17 }: { size?: number }) => (
  <Ico size={size}>
    <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
  </Ico>
);

const SkirtIco = () => (
  <Ico size={17}>
    <path d="M7.6 5.5h8.8" />
    <path d="M7.6 5.5 4.2 19.5h15.6L16.4 5.5" />
    <path d="M6.4 12.4h11.2" />
  </Ico>
);

const ShoeIco = () => (
  <Ico size={17}>
    <path d="M8.6 3.5h5.8v7.2c0 2.8 2.1 3.9 4.4 4.8 1.6.6 2.7 1.7 2.7 3.4v1.6H7.5c-1.9 0-3.5-1.6-3.5-3.5V3.5h4.6z" />
  </Ico>
);

const BagIco = () => (
  <Ico size={17}>
    <path d="M5.6 8.4h12.8L17.2 20H6.8L5.6 8.4z" />
    <path d="M9 8.4V6.2a3 3 0 0 1 6 0v2.2" />
  </Ico>
);

const SparkIco = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.6c.62 4.9 2.48 6.76 7.4 7.4-4.92.64-6.78 2.5-7.4 7.4-.62-4.9-2.48-6.76-7.4-7.4 4.92-.64 6.78-2.5 7.4-7.4z" />
  </svg>
);

const ChevIco = () => (
  <Ico size={14}>
    <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />
  </Ico>
);

const ExtIco = () => (
  <Ico size={14}>
    <path d="M13.8 5H19v5.2" />
    <path d="M19 5l-7.8 7.8" />
    <path d="M17 13.6V19H5V7h5.4" />
  </Ico>
);

const InfoIco = () => (
  <Ico size={13}>
    <circle cx="12" cy="12" r="8.4" />
    <path d="M12 11.2v4.6" />
    <path d="M12 8h.01" />
  </Ico>
);

const HomeIco = () => (
  <Ico size={19}>
    <path d="M5 10.7 12 4.6l7 6.1V20h-5.2v-5.4h-3.6V20H5v-9.3z" />
  </Ico>
);

const CompassIco = () => (
  <Ico size={19}>
    <circle cx="12" cy="12" r="8.4" />
    <path d="m15.3 8.7-1.7 4.9-4.9 1.7 1.7-4.9 4.9-1.7z" />
  </Ico>
);

const BookmarkIco = () => (
  <Ico size={19}>
    <path d="M7 3.6h10v16.8l-5-3.9-5 3.9V3.6z" />
  </Ico>
);

const UserIco = () => (
  <Ico size={19}>
    <circle cx="12" cy="8.4" r="3.4" />
    <path d="M5.4 19.6c1-3.4 3.6-5.3 6.6-5.3s5.6 1.9 6.6 5.3" />
  </Ico>
);

/* --------------------------- fit score row --------------------------- */

function FitRow({
  index,
  epoch,
  score,
  label,
  note,
}: {
  index: number;
  epoch: number;
  score: number;
  label: string;
  note: string;
}) {
  const [shown, setShown] = useState(score);
  const fromRef = useRef(score);
  const rafRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    const to = score;
    if (Math.abs(to - from) < 0.5) {
      fromRef.current = to;
      setShown(to);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 600);
      const e = 1 - Math.pow(1 - t, 3);
      const v = from + (to - from) * e;
      fromRef.current = v;
      setShown(Math.round(v));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
        setShown(to);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [score]);

  const filled = score >= 80;

  return (
    <div className="me-fit">
      <span
        key={epoch}
        className={`me-check${filled ? " on" : ""}`}
        style={{ "--d": `${index * 140}ms` } as CSSProperties}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path className="me-tickpath" pathLength={17} d="M5.5 12.6l4.1 4.1L18.5 8.3" />
        </svg>
      </span>
      <span className="me-fitlabel">{label}</span>
      <span className="me-fitinfo" aria-hidden="true">
        <InfoIco />
      </span>
      <span className="me-fitscore">{shown}%</span>
      <span className="me-fitbubble" role="tooltip">
        {note}
      </span>
    </div>
  );
}

/* ------------------------------ page ------------------------------ */

export default function MaisonPage() {
  /* ------- UI state ------- */
  const [look, setLook] = useState<Look>(INITIAL_LOOK);
  const [saved, setSaved] = useState<ReadonlySet<string>>(() => new Set(["k2"]));
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [store, setStore] = useState<string | null>(null);
  const [savedOnly, setSavedOnly] = useState(false);
  const [navTab, setNavTab] = useState("explore");
  const [ar, setAr] = useState(false);
  const [arEpoch, setArEpoch] = useState(0);
  const [toast, setToast] = useState<{ msg: string; id: number } | null>(null);
  const [hl, setHl] = useState<Cat | null>(null);
  const [fitEpoch, setFitEpoch] = useState(0);
  const [shopAdded, setShopAdded] = useState(false);
  const [histLen, setHistLen] = useState(0);

  /* ------- imperative refs ------- */
  const oldRef = useRef<HTMLCanvasElement | null>(null);
  const newRef = useRef<HTMLCanvasElement | null>(null);
  const glintRef = useRef<HTMLDivElement | null>(null);
  const spinRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<SVGEllipseElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const lineRef = useRef<HTMLSpanElement | null>(null);
  const shopBtnRef = useRef<HTMLButtonElement | null>(null);
  const stripRefs = useRef<Record<Cat, HTMLButtonElement | null>>({ t: null, k: null, s: null, g: null });

  const imgsRef = useRef<{
    ready: boolean;
    base: HTMLImageElement | null;
    vars: Record<string, HTMLImageElement>;
    masks: Record<string, HTMLImageElement>;
  }>({ ready: false, base: null, vars: {}, masks: {} });
  const offRef = useRef<HTMLCanvasElement | null>(null);
  const committedRef = useRef<Look>(INITIAL_LOOK);
  const lookRef = useRef<Look>(look);
  const historyRef = useRef<Look[]>([]);
  const sweepRef = useRef<{ raf: number } | null>(null);
  const ryRef = useRef(0);
  const velRef = useRef(0);
  const dragRef = useRef({ active: false, x0: 0, ry0: 0 });
  const toastTimer = useRef(0);
  const stylistTimers = useRef<number[]>([]);
  const addedTimer = useRef(0);
  const linePlaced = useRef(false);

  const total = useMemo(() => CATS.reduce((sum, c) => sum + PBYKEY[look[c]].price, 0), [look]);

  /* ------- toast (fixed ink pill, hidden after 1.8s) ------- */
  const toastMsg = useCallback((msg: string) => {
    setToast({ msg, id: Date.now() + Math.random() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(toastTimer.current);
  }, [toast]);

  /* ------- the outfit compositor ------- */

  const drawLook = useCallback((cv: HTMLCanvasElement, l: Look) => {
    const imgs = imgsRef.current;
    if (!imgs.ready || !imgs.base) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(imgs.base, 0, 0);
    for (const cat of ["s", "k", "t", "g"] as Cat[]) {
      const key = l[cat];
      if (key[1] === "1") continue;
      const mask = imgs.masks[key];
      const img = imgs.vars[key];
      if (!mask || !img) continue;
      /* punch the region out of what is already on the canvas */
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(mask, 0, 0, CANVAS_W, CANVAS_H);
      /* masked variant: mask, then source-in the photo */
      let off = offRef.current;
      if (!off) {
        off = document.createElement("canvas");
        off.width = CANVAS_W;
        off.height = CANVAS_H;
        offRef.current = off;
      }
      const octx = off.getContext("2d");
      if (!octx) continue;
      octx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      octx.globalCompositeOperation = "source-over";
      octx.drawImage(mask, 0, 0, CANVAS_W, CANVAS_H);
      octx.globalCompositeOperation = "source-in";
      octx.drawImage(img, 0, 0);
      /* exact soft replacement */
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(off, 0, 0);
    }
    ctx.globalCompositeOperation = "source-over";
  }, []);

  const renderSweep = useCallback(
    (cat: Cat, target: Look) => {
      const cOld = oldRef.current;
      const cNew = newRef.current;
      const glint = glintRef.current;
      if (!cOld || !cNew) return;

      if (sweepRef.current) cancelAnimationFrame(sweepRef.current.raf);
      /* a change started mid-sweep: redraw #cOld with the previous state first */
      drawLook(cOld, committedRef.current);
      drawLook(cNew, target);

      const [top, bot] = REGION[cat];
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 720);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const y = (top + (bot - top) * e) * 100;
        cNew.style.clipPath = `inset(0 0 ${100 - y}% 0)`;
        cOld.style.clipPath = `inset(${y}% 0 0 0)`;
        if (glint) {
          glint.style.top = `${y}%`;
          glint.style.opacity = "1";
        }
        if (t < 1 && sweepRef.current) {
          sweepRef.current.raf = requestAnimationFrame(step);
        } else {
          drawLook(cOld, target);
          cOld.style.clipPath = "";
          cNew.style.clipPath = "";
          if (glint) glint.style.opacity = "0";
          committedRef.current = target;
          sweepRef.current = null;
        }
      };
      sweepRef.current = { raf: requestAnimationFrame(step) };
    },
    [drawLook]
  );

  /* keep a mirror of the look for timers */
  useEffect(() => {
    lookRef.current = look;
  }, [look]);

  /* whenever the look changes, sweep the changed region */
  useEffect(() => {
    const changed = CATS.find((c) => look[c] !== committedRef.current[c]);
    if (!changed) return;
    setFitEpoch((e) => e + 1);
    if (!imgsRef.current.ready) {
      committedRef.current = look;
      return;
    }
    renderSweep(changed, look);
  }, [look, renderSweep]);

  /* ------- load all nine model photos (+ masks) before the first draw ------- */
  useEffect(() => {
    let alive = true;
    const load = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = src;
      });
    const acc: {
      base: HTMLImageElement | null;
      vars: Record<string, HTMLImageElement>;
      masks: Record<string, HTMLImageElement>;
    } = { base: null, vars: {}, masks: {} };
    const jobs: Array<Promise<void>> = [];
    jobs.push(
      load(`${ASSET}/m-base.webp`).then((im) => {
        acc.base = im;
      })
    );
    Object.entries(VARIANT_IMGS).forEach(([k, src]) =>
      jobs.push(
        load(src).then((im) => {
          acc.vars[k] = im;
        })
      )
    );
    Object.entries(MASKS).forEach(([k, uri]) =>
      jobs.push(
        load(uri).then((im) => {
          acc.masks[k] = im;
        })
      )
    );
    Promise.all(jobs)
      .then(() => {
        if (!alive || !acc.base) return;
        imgsRef.current = { ready: true, base: acc.base, vars: acc.vars, masks: acc.masks };
        committedRef.current = lookRef.current;
        const cv = oldRef.current;
        if (cv) drawLook(cv, committedRef.current);
      })
      .catch(() => {
        /* assets unavailable: leave canvases empty rather than crash */
      });
    return () => {
      alive = false;
    };
  }, [drawLook]);

  /* ------- rAF loop: turntable ring, rotation spring, shadow shift ------- */
  useEffect(() => {
    let raf = 0;
    let ringOff = 0;
    const loop = () => {
      if (!dragRef.current.active) {
        ryRef.current *= 0.92;
        if (Math.abs(ryRef.current) < 0.05) ryRef.current = 0;
      }
      if (spinRef.current) {
        spinRef.current.style.setProperty("--ry", `${ryRef.current.toFixed(3)}deg`);
      }
      if (shadowRef.current) {
        const sh = -Math.sin((ryRef.current * Math.PI) / 180) * 6;
        shadowRef.current.style.setProperty("--shx", `${sh.toFixed(2)}px`);
      }
      ringOff -= 0.25 + Math.min(3, Math.abs(velRef.current)) * 0.45;
      velRef.current *= 0.9;
      if (ringRef.current) {
        ringRef.current.style.strokeDashoffset = `${(ringOff % 8).toFixed(2)}`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ------- category tab underline (slides .4s) ------- */
  useEffect(() => {
    const place = () => {
      const wrap = tabsRef.current;
      const line = lineRef.current;
      if (!wrap || !line) return;
      const el = wrap.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`);
      if (!el) return;
      if (!linePlaced.current) {
        line.style.transition = "none";
        requestAnimationFrame(() => {
          line.style.transition = "";
        });
        linePlaced.current = true;
      }
      line.style.left = `${el.offsetLeft}px`;
      line.style.width = `${el.offsetWidth}px`;
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [tab]);

  /* ------- flying thumbnail ghosts ------- */
  const flyToStrip = useCallback((sourceEl: HTMLElement, p: Product) => {
    const slot = stripRefs.current[p.cat];
    if (!slot) return;
    const to = slot.getBoundingClientRect();
    const from = sourceEl.getBoundingClientRect();
    if (!to.width || !from.width) return;
    const g = document.createElement("div");
    g.className = "me-flyghost";
    const bg = cropFull(p.c, p.r, 537);
    g.style.left = `${to.left}px`;
    g.style.top = `${to.top}px`;
    g.style.width = `${to.width}px`;
    g.style.height = `${to.height}px`;
    g.style.backgroundImage = bg.backgroundImage as string;
    g.style.backgroundSize = bg.backgroundSize as string;
    g.style.backgroundPosition = bg.backgroundPosition as string;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const sc = (from.width / to.width).toFixed(3);
    const fromT = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sc})`;
    g.style.transform = fromT;
    document.body.appendChild(g);
    const anim = g.animate(
      [
        { transform: fromT, opacity: 0.85 },
        { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
      ],
      { duration: 480, easing: "cubic-bezier(.3,.7,.25,1)" }
    );
    const done = () => g.remove();
    anim.onfinish = done;
    anim.oncancel = done;
  }, []);

  /* ------- wearing pieces ------- */
  const wear = useCallback(
    (key: string, sourceEl?: HTMLElement | null) => {
      const p = PBYKEY[key];
      if (!p) return;
      historyRef.current.push({ ...lookRef.current });
      if (historyRef.current.length > 40) historyRef.current.shift();
      setHistLen(historyRef.current.length);
      setLook((prev) => ({ ...prev, [p.cat]: key }));
      toastMsg(`Trying on · ${p.name}`);
      if (sourceEl) flyToStrip(sourceEl, p);
    },
    [toastMsg, flyToStrip]
  );

  const cycle = useCallback(
    (cat: Cat, sourceEl?: HTMLElement | null) => {
      const n = Number(lookRef.current[cat].slice(1));
      wear(`${cat}${(n % 3) + 1}`, sourceEl);
    },
    [wear]
  );

  const undo = useCallback(() => {
    const h = historyRef.current;
    const prev = h.pop();
    setHistLen(h.length);
    if (!prev) return;
    setLook(prev);
  }, []);

  const toggleSaved = useCallback((key: string) => {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, []);

  /* ------- AI stylist: five curated looks, pieces 520ms apart ------- */
  const runStylist = useCallback(() => {
    stylistTimers.current.forEach((id) => window.clearTimeout(id));
    stylistTimers.current = [];
    let t = 0;
    LOOKS.forEach((L) => {
      CATS.forEach((cat) => {
        const delay = t;
        t += 520;
        stylistTimers.current.push(
          window.setTimeout(() => {
            if (cat === "t") toastMsg(`AI stylist · ${L.name}`);
            if (lookRef.current[cat] !== L.look[cat]) wear(L.look[cat]);
          }, delay)
        );
      });
    });
  }, [toastMsg, wear]);

  useEffect(
    () => () => {
      stylistTimers.current.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(addedTimer.current);
    },
    []
  );

  /* ------- total counts to its new value over 600ms (ease-out cubic) ------- */
  const [totalShown, setTotalShown] = useState(total);
  const totalFromRef = useRef(total);
  useEffect(() => {
    const from = totalFromRef.current;
    const to = total;
    if (Math.abs(to - from) < 0.005) {
      totalFromRef.current = to;
      setTotalShown(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 600);
      const e = 1 - Math.pow(1 - t, 3);
      const v = from + (to - from) * e;
      totalFromRef.current = v;
      setTotalShown(v);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        totalFromRef.current = to;
        setTotalShown(to);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [total]);

  /* ------- shop the look ------- */
  const shopLook = useCallback(() => {
    const btn = shopBtnRef.current;
    if (!btn) return;
    /* light sweep across the button */
    btn.classList.remove("sweep");
    requestAnimationFrame(() => btn.classList.add("sweep"));
    window.setTimeout(() => btn.classList.remove("sweep"), 800);
    /* the four look thumbnails fly into it */
    const br = btn.getBoundingClientRect();
    const thumbs = Array.from(document.querySelectorAll<HTMLElement>("[data-rowthumb]"));
    thumbs.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !br.width) return;
      const cs = getComputedStyle(el);
      const g = document.createElement("div");
      g.className = "me-flyghost";
      g.style.left = `${r.left}px`;
      g.style.top = `${r.top}px`;
      g.style.width = `${r.width}px`;
      g.style.height = `${r.height}px`;
      g.style.backgroundImage = cs.backgroundImage;
      g.style.backgroundSize = cs.backgroundSize;
      g.style.backgroundPosition = cs.backgroundPosition;
      const dx = br.left + br.width / 2 - (r.left + r.width / 2);
      const dy = br.top + br.height / 2 - (r.top + r.height / 2);
      g.style.transform = "translate(0px, 0px) scale(1)";
      document.body.appendChild(g);
      const anim = g.animate(
        [
          { transform: "translate(0px, 0px) scale(1)", opacity: 0.95 },
          { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.08)`, opacity: 0.1 },
        ],
        { duration: 520, delay: i * 60, easing: "cubic-bezier(.4,0,.7,.2)", fill: "forwards" }
      );
      anim.onfinish = () => g.remove();
      anim.oncancel = () => g.remove();
    });
    window.clearTimeout(addedTimer.current);
    setShopAdded(true);
    addedTimer.current = window.setTimeout(() => setShopAdded(false), 1800);
    toastMsg(`4 pieces added · $${total.toFixed(2)}`);
  }, [total, toastMsg]);

  /* ------- 3D / AR ------- */
  const toggleAr = useCallback(() => {
    const on = !ar;
    setAr(on);
    if (on) setArEpoch((e) => e + 1);
  }, [ar]);

  /* ------- drag to rotate ------- */
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragRef.current = { active: true, x0: e.clientX, ry0: ryRef.current };
    const el = bodyRef.current;
    if (el) {
      el.setPointerCapture(e.pointerId);
      el.classList.add("grabbing");
    }
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const nr = Math.max(-34, Math.min(34, d.ry0 + (e.clientX - d.x0) * 0.22));
    velRef.current = nr - ryRef.current;
    ryRef.current = nr;
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    const el = bodyRef.current;
    if (el) {
      el.classList.remove("grabbing");
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* pointer already released */
      }
    }
  };

  /* ------- filters ------- */
  const filterSig = `${tab}|${store ?? ""}|${savedOnly}|${query.trim().toLowerCase()}`;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRODUCTS.filter(
      (p) =>
        (tab === "all" || CAT_TO_TAB[p.cat] === tab) &&
        (!store || p.store === store) &&
        (!savedOnly || saved.has(p.key)) &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.store.toLowerCase().includes(q) ||
          STORE_LABEL[p.store].toLowerCase().includes(q) ||
          CAT_LABEL[p.cat].toLowerCase().includes(q))
    );
  }, [tab, store, savedOnly, saved, query]);

  const shopHeading = savedOnly ? "Saved pieces" : store ? `${STORE_LABEL[store]} picks` : "Popular in your style";

  const resetAll = useCallback(() => {
    setQuery("");
    setTab("all");
    setStore(null);
    setSavedOnly(false);
    setNavTab("explore");
  }, []);

  /* ------- style & fit scores ------- */
  const tagCounts: Record<string, number> = {};
  for (const c of CATS) {
    for (const tg of PBYKEY[look[c]].tags) {
      tagCounts[tg] = (tagCounts[tg] ?? 0) + 1;
    }
  }
  const styleScore = Math.min(99, 56 + 9 * Math.max(...Object.values(tagCounts)));
  const bodyScore = 78 + (look.k === "k1" ? 14 : look.k === "k3" ? 10 : 6) + (look.s === "s2" ? 0 : 4);

  /* ------- recommendations (prefer the mood of the current top) ------- */
  const recs = useMemo(() => {
    const worn = new Set(CATS.map((c) => look[c]));
    const mood = PBYKEY[look.t].tags[0];
    const pool = PRODUCTS.filter((p) => !worn.has(p.key));
    const hit = pool.filter((p) => p.tags.includes(mood));
    const rest = pool.filter((p) => !p.tags.includes(mood));
    return [...hit, ...rest].slice(0, 3);
  }, [look]);

  const TABS: Array<{ id: Tab; label: string }> = [
    { id: "all", label: "All" },
    { id: "tops", label: "Tops" },
    { id: "bottoms", label: "Bottoms" },
    { id: "shoes", label: "Shoes" },
    { id: "bags", label: "Bags" },
    { id: "accessories", label: "Accessories" },
  ];

  const STORES: Array<{ id: string; wm: ReactNode }> = [
    { id: "norra", wm: <span className="wm-norra">NORRA</span> },
    { id: "lune", wm: <span className="wm-lune">{"Lune&Co"}</span> },
    { id: "meridian", wm: <span className="wm-meridian">MERIDIAN</span> },
    {
      id: "ode",
      wm: (
        <span className="wm-ode">
          ODE
          <br />
          STUDIO
        </span>
      ),
    },
  ];

  /* ------------------------------ render ------------------------------ */

  return (
    <div className="me-app">
      <link rel="stylesheet" href="/assets/fonts/experience-fonts.css" />

      <div className="me-grid">
        {/* ============ left column: logo + shop panel ============ */}
        <div className="me-col-left">
          <header className="me-brandrow">
            <div className="me-logo">MAISON EDIT</div>
            <button className="me-burger" aria-label="Menu" type="button">
              <MenuIco />
            </button>
          </header>

          <section className="me-panel me-shop" aria-label="Shop">
            <label className="me-search">
              <SearchIco />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for products, brands or styles..."
                aria-label="Search for products, brands or styles"
              />
            </label>

            <nav className="me-tabs" ref={tabsRef} aria-label="Product categories">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-tab={t.id}
                  className={`me-tab${tab === t.id ? " on" : ""}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
              <span className="me-tabline" ref={lineRef} />
            </nav>

            <div className="me-scroll">
              <div className="me-sechead">
                <h3>Shop by Store</h3>
                <button type="button" className="me-seeall" onClick={() => setStore(null)}>
                  See all
                </button>
              </div>

              <div className="me-stores">
                {STORES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`me-storetile${store === s.id ? " on" : ""}`}
                    aria-pressed={store === s.id}
                    onClick={() => setStore((cur) => (cur === s.id ? null : s.id))}
                  >
                    {s.wm}
                  </button>
                ))}
              </div>

              <div className="me-sechead">
                <h3>{shopHeading}</h3>
                <span className="me-count">{filtered.length}</span>
              </div>

              <div className="me-gridcards">
                {filtered.map((p, i) => (
                  <article
                    key={filterSig + "|" + p.key}
                    className={`me-card${look[p.cat] === p.key ? " worn" : ""}`}
                    style={{ animationDelay: `${i * 35}ms` }}
                  >
                    <button
                      type="button"
                      className="me-thumbbtn mespt mespt-400"
                      style={{ backgroundPosition: cropPos(p.c, p.r, 400) }}
                      onClick={(e) => wear(p.key, e.currentTarget)}
                      aria-label={`Try on ${p.name}, $${p.price.toFixed(2)} from ${STORE_LABEL[p.store]}`}
                    >
                      <span className="me-weartag">WEARING</span>
                      <span className="me-try">Try on</span>
                    </button>
                    <button
                      type="button"
                      className={`me-heart${saved.has(p.key) ? " on" : ""}`}
                      aria-pressed={saved.has(p.key)}
                      aria-label={saved.has(p.key) ? `Remove ${p.name} from saved` : `Save ${p.name}`}
                      onClick={() => toggleSaved(p.key)}
                    >
                      <HeartIco on={saved.has(p.key)} />
                    </button>
                    <div className="me-meta">
                      <span className="me-mstore">{STORE_LABEL[p.store]}</span>
                      <span className="me-mname">{p.name}</span>
                      <span className="me-mprice">${p.price.toFixed(2)}</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <nav className="me-tabbar" aria-label="Shop navigation">
              <button
                type="button"
                className={navTab === "home" ? "on" : ""}
                onClick={resetAll}
                aria-label="Home — reset all filters"
              >
                <HomeIco />
                <span>Home</span>
              </button>
              <button type="button" className={navTab === "explore" ? "on" : ""} onClick={() => setNavTab("explore")}>
                <CompassIco />
                <span>Explore</span>
              </button>
              <button
                type="button"
                className={navTab === "outfits" ? "on" : ""}
                onClick={() => {
                  setNavTab("outfits");
                  runStylist();
                }}
              >
                <TopIco size={19} />
                <span>Outfits</span>
              </button>
              <button
                type="button"
                className={navTab === "saved" ? "on" : ""}
                onClick={() => {
                  setNavTab("saved");
                  setSavedOnly(true);
                }}
              >
                <BookmarkIco />
                <span>Saved</span>
              </button>
              <button type="button" className={navTab === "profile" ? "on" : ""} onClick={() => setNavTab("profile")}>
                <UserIco />
                <span>Profile</span>
              </button>
            </nav>
          </section>
        </div>

        {/* ============ centre column: the stage ============ */}
        <section className="me-stage" aria-label="Virtual try-on stage">
          <div className={`me-roomwrap${ar ? " on" : ""}`} aria-hidden={!ar}>
            <img
              className="me-roomimg"
              src={`${ASSET}/m-room.webp`}
              alt="Bright fitting room with an oak floor, an arched mirror and a clothing rail, used as the AR background"
            />
            <span className="me-br tl" />
            <span className="me-br tr" />
            <span className="me-br bl" />
            <span className="me-br br" />
            {ar && <div className="me-scan" key={arEpoch} />}
            <div className="me-arlabel">
              <span className="me-ardot" />
              AR preview · your room
            </div>
          </div>

          <div className="me-figure" aria-label="Model on a 360-degree turntable">
            <div
              className="me-body"
              ref={bodyRef}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <div className="me-spin" ref={spinRef}>
                <div className="me-tt">
                  <div className="me-tt-side" />
                  <div className="me-tt-top" />
                  <svg className="me-ring" viewBox="0 0 220 110" preserveAspectRatio="none" aria-hidden="true">
                    <ellipse
                      ref={ringRef}
                      cx="110"
                      cy="55"
                      rx="105"
                      ry="49"
                      pathLength={300}
                      fill="none"
                      stroke="rgba(0,0,0,.13)"
                      strokeWidth="1.3"
                      strokeDasharray="3 5"
                    />
                  </svg>
                  <div className="me-tt-label">
                    <span className="arr l">⟲</span> 360° <span className="arr r">⟳</span>
                  </div>
                </div>
                <div className="me-shadow" ref={shadowRef} />
                <canvas id="cOld" ref={oldRef} className="me-cv" width={CANVAS_W} height={CANVAS_H} />
                <canvas id="cNew" ref={newRef} className="me-cv" width={CANVAS_W} height={CANVAS_H} />
                <div className="me-glint" ref={glintRef} />
              </div>
            </div>
          </div>

          {/* round icon rail */}
          <div className="me-rail" aria-label="Try-on tools">
            <button type="button" className="me-railbtn" onClick={undo} disabled={histLen === 0} aria-label="Undo last change">
              <UndoIco />
              <span className="me-tip">Undo</span>
            </button>
            <button
              type="button"
              className="me-railbtn"
              onClick={() => toastMsg("Size M · 165 cm · fit profile saved")}
              aria-label="Body and size"
            >
              <BodyIco />
              <span className="me-tip">Body · size &amp; fit</span>
            </button>
            {CATS.map((cat) => (
              <button
                key={cat}
                type="button"
                className="me-railbtn"
                onClick={() => {
                  cycle(cat);
                  setTab(CAT_TO_TAB[cat]);
                }}
                aria-label={`Cycle ${CAT_LABEL[cat]}, now wearing ${PBYKEY[look[cat]].name}`}
              >
                {cat === "t" ? <TopIco /> : cat === "k" ? <SkirtIco /> : cat === "s" ? <ShoeIco /> : <BagIco />}
                <span className="me-tip">
                  {CAT_LABEL[cat]} · {PBYKEY[look[cat]].name}
                </span>
              </button>
            ))}
            <button type="button" className="me-railbtn" onClick={runStylist} aria-label="AI stylist · surprise me">
              <SparkIco />
              <span className="me-tip">AI stylist · surprise me</span>
            </button>
          </div>

          {/* worn strip */}
          <div className="me-strip" aria-label="Pieces currently worn">
            {CATS.map((cat) => (
              <button
                key={cat}
                type="button"
                ref={(el) => {
                  stripRefs.current[cat] = el;
                }}
                className={`me-stripbtn${hl === cat ? " hl" : ""}`}
                onMouseEnter={() => setHl(cat)}
                onMouseLeave={() => setHl(null)}
                onClick={() => cycle(cat)}
                aria-label={`Cycle ${CAT_LABEL[cat]}, now ${PBYKEY[look[cat]].name}`}
              >
                <span
                  key={look[cat]}
                  className="me-stripthumb mespt mespt-537"
                  style={{ backgroundPosition: cropPos(PBYKEY[look[cat]].c, PBYKEY[look[cat]].r, 537) }}
                />
              </button>
            ))}
          </div>

          {/* 3D / AR pill */}
          <div className={`me-toggle${ar ? " ar" : ""}`} role="group" aria-label="View mode: 3D or AR">
            <span className="me-tind" />
            <button type="button" className={`me-tbtn${!ar ? " on" : ""}`} onClick={() => ar && toggleAr()}>
              3D
            </button>
            <button type="button" className={`me-tbtn${ar ? " on" : ""}`} onClick={() => !ar && toggleAr()}>
              AR
            </button>
          </div>
        </section>

        {/* ============ right column: look panels ============ */}
        <aside className="me-col-right">
          <section className="me-panel me-look" aria-label="Your look">
            <header className="me-lookhead">
              <h2>YOUR LOOK</h2>
              <span className="me-total">${totalShown.toFixed(2)}</span>
            </header>

            <div className="me-rows">
              {CATS.map((cat) => {
                const p = PBYKEY[look[cat]];
                return (
                  <div
                    key={cat}
                    className={`me-row${hl === cat ? " hl" : ""}`}
                    onMouseEnter={() => setHl(cat)}
                    onMouseLeave={() => setHl(null)}
                  >
                    <button
                      type="button"
                      className="me-rowbtn"
                      onClick={(e) => {
                        const th = e.currentTarget.querySelector<HTMLElement>(".me-rowthumb");
                        cycle(cat, th);
                        setTab(CAT_TO_TAB[cat]);
                      }}
                      aria-label={`Cycle ${CAT_LABEL[cat]}, now ${p.name}, $${p.price.toFixed(2)}`}
                    >
                      <span
                        key={p.key}
                        data-rowthumb
                        className="me-rowthumb mespt mespt-450"
                        style={{ backgroundPosition: cropPos(p.c, p.r, 450) }}
                      />
                      <span className="me-rowmeta">
                        <span className="me-mstore">{STORE_LABEL[p.store]}</span>
                        <span className="me-mname">{p.name}</span>
                        <span className="me-mprice">${p.price.toFixed(2)}</span>
                      </span>
                      <span className="me-chev">
                        <ChevIco />
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            <h3 className="me-fithead">STYLE &amp; FIT</h3>
            <div className="me-fits">
              <FitRow index={0} epoch={fitEpoch} score={100} label="Fits your size" note="Size M fits your saved measurements" />
              <FitRow
                index={1}
                epoch={fitEpoch}
                score={styleScore}
                label="Matches your style"
                note="Based on 4 pieces and your saved styles"
              />
              <FitRow
                index={2}
                epoch={fitEpoch}
                score={bodyScore}
                label="Complements your body shape"
                note="Mini length + knee height balance your frame"
              />
            </div>

            <button
              type="button"
              ref={shopBtnRef}
              className={`me-shoplook${shopAdded ? " added" : ""}`}
              onClick={shopLook}
              aria-label="Shop the Look — add all four pieces to the bag"
            >
              <span className="me-sweepwrap" />
              <ExtIco />
              <span>{shopAdded ? "Added · view bag" : "Shop the Look"}</span>
              {shopAdded && <span className="me-badge">4</span>}
            </button>
          </section>

          <section className="me-panel me-recpanel" aria-label="Recommended for you">
            <header className="me-rechead">
              <SparkIco size={13} />
              <h3>Recommended for you</h3>
            </header>
            <div className="me-recs">
              {recs.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className="me-rec"
                  onClick={(e) => {
                    const th = e.currentTarget.querySelector<HTMLElement>(".me-recthumb");
                    wear(p.key, th);
                  }}
                  aria-label={`Try on ${p.name}, $${p.price.toFixed(2)} from ${STORE_LABEL[p.store]}`}
                >
                  <span className="me-recthumb mespt mespt-450" style={{ backgroundPosition: cropPos(p.c, p.r, 450) }} />
                  <span className="me-rowmeta">
                    <span className="me-mstore">{STORE_LABEL[p.store]}</span>
                    <span className="me-mname">{p.name}</span>
                    <span className="me-mprice">${p.price.toFixed(2)}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {toast && (
        <div className="me-toast" key={toast.id} role="status">
          {toast.msg}
        </div>
      )}
    </div>
  );
}
