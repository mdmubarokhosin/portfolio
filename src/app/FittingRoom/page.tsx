'use client';

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from 'react';
import './styles.css';

const ASSET = '/assets/experiences/fittingroom/';

type Fabric = { name: string; mul: [number, number, number]; hex: string };

// Linear multipliers: colour x (0.46 + 1.06 v) + v^3 x 0.36, green clamped to
// 0.54 x (red + blue). Hex values are the swatch fills.
const FABRICS: Fabric[] = [
  { name: 'Black', mul: [0.04, 0.04, 0.05], hex: '#111114' },
  { name: 'Cream', mul: [0.95, 0.89, 0.78], hex: '#EFE5D2' },
  { name: 'Sky', mul: [0.46, 0.68, 0.9], hex: '#8FC0EA' },
  { name: 'Rust', mul: [0.62, 0.25, 0.14], hex: '#A3482B' },
  { name: 'Olive', mul: [0.44, 0.46, 0.21], hex: '#7B7D3A' },
  { name: 'Violet', mul: [0.56, 0.36, 0.75], hex: '#9A62C4' },
];

type Piece = { name: string; price: string; fabric: number };

// The eighteen pieces: name, price, starting colour.
const PIECES: Piece[] = [
  { name: 'Satin Slip Dress', price: '$563', fabric: 0 },
  { name: 'Wrap Midi Dress', price: '$612', fabric: 3 },
  { name: 'Blazer Dress', price: '$740', fabric: 1 },
  { name: 'Halter Column Gown', price: '$980', fabric: 5 },
  { name: 'Puff-Sleeve Mini', price: '$448', fabric: 2 },
  { name: 'Wide-Leg Jumpsuit', price: '$690', fabric: 4 },
  { name: 'Belted Shirt Dress', price: '$520', fabric: 2 },
  { name: 'Belted Trench', price: '$618', fabric: 1 },
  { name: 'Off-Shoulder Midi', price: '$498', fabric: 0 },
  { name: 'Tailored Suit', price: '$860', fabric: 2 },
  { name: 'Ribbed Knit Dress', price: '$380', fabric: 3 },
  { name: 'Tiered Maxi Dress', price: '$590', fabric: 4 },
  { name: 'One-Shoulder Gown', price: '$1,240', fabric: 1 },
  { name: 'Corset Tea Dress', price: '$890', fabric: 3 },
  { name: 'Cowl Satin Maxi', price: '$760', fabric: 0 },
  { name: 'Bubble Mini', price: '$640', fabric: 5 },
  { name: 'Ruched Midi', price: '$540', fabric: 4 },
  { name: 'Cape Evening Gown', price: '$1,480', fabric: 2 },
];

const SIZES = ['XS', 'S', 'M', 'L', 'XL'];

// Rail geometry per viewport mode: distance-1 offset, per-step spacing, and
// the distance beyond which cards fade out.
const RAIL_MODES = {
  wide: { first: 21, step: 16.6, fade: 3.4 },
  square: { first: 17, step: 15, fade: 2.15 },
  phone: { first: 17, step: 15, fade: 1.15 },
} as const;

type Mode = keyof typeof RAIL_MODES;
type Glide = { from: number; delta: number; t0: number; dur: number };
type Sweep = { t0: number; dur: number };
type Locs = {
  room: WebGLUniformLocation | null;
  new: WebGLUniformLocation | null;
  old: WebGLUniformLocation | null;
  rect: WebGLUniformLocation | null;
  hasOld: WebGLUniformLocation | null;
  sweep: WebGLUniformLocation | null;
  fabNew: WebGLUniformLocation | null;
  fabOld: WebGLUniformLocation | null;
};
type EngineApi = {
  step: (dir: number) => void;
  chooseFabric: (fi: number) => void;
  addToBag: () => void;
};

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uRoom;
uniform sampler2D uNew;
uniform sampler2D uOld;
uniform vec4 uRoomRect;
uniform float uHasOld;
uniform float uSweep;
uniform vec3 uFabNew;
uniform vec3 uFabOld;

float gkey(vec3 c) {
  return (c.g - max(c.r, c.b)) / max(c.g, 0.003);
}

vec3 recolour(vec3 c, vec3 fab) {
  float m = smoothstep(0.03, 0.16, gkey(c));
  float v = c.g;
  vec3 rc = fab * (0.46 + 1.06 * v) + vec3(v * v * v * 0.36);
  return mix(c, rc, m);
}

void main() {
  vec2 ruv = (vUv - uRoomRect.xy) / uRoomRect.zw;
  vec3 room = texture2D(uRoom, vec2(clamp(ruv.x, 0.0, 1.0), clamp(ruv.y, 0.0, 1.0))).rgb;
  vec3 col = room;
  float band = 0.0208;
  float colA = smoothstep(0.37, 0.37 + band, ruv.x) * (1.0 - smoothstep(0.63 - band, 0.63, ruv.x));
  if (colA > 0.0005) {
    vec2 puv = vec2((ruv.x - 0.37) / 0.26, ruv.y);
    vec3 pn = recolour(texture2D(uNew, clamp(puv, 0.0, 1.0)).rgb, uFabNew);
    vec3 layered = mix(room, pn, colA);
    if (uHasOld > 0.5 && uSweep >= 0.0) {
      vec3 po = recolour(texture2D(uOld, clamp(puv, 0.0, 1.0)).rgb, uFabOld);
      float below = smoothstep(uSweep - 0.006, uSweep + 0.006, ruv.y);
      vec3 under = mix(room, po, colA);
      layered = mix(layered, under, below);
    }
    float gLim = min(layered.g, 0.54 * (layered.r + layered.b));
    layered.g = mix(layered.g, gLim, colA);
    col = layered;
  }
  if (uSweep >= 0.0) {
    float dd = ruv.y - uSweep;
    float glow = exp(-dd * dd * 5200.0) * 0.85 + exp(-abs(dd) * 46.0) * 0.3;
    col += vec3(1.0, 0.94, 0.8) * glow;
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

function sstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function easeInOut(p: number): number {
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

function whenLoaded(im: HTMLImageElement, fn: () => void) {
  if (im.complete && im.naturalWidth > 0) fn();
  else im.addEventListener('load', fn, { once: true });
}

export default function FittingRoomPage() {
  const appRef = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const cvRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const cartRef = useRef<HTMLButtonElement | null>(null);
  const bagRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<EngineApi | null>(null);

  const [worn, setWorn] = useState(0);
  const [selFabric, setSelFabric] = useState(PIECES[0].fabric);
  const [bag, setBag] = useState(0);
  const [size, setSize] = useState('M');

  useEffect(() => {
    const app = appRef.current;
    const room = roomRef.current;
    const canvas = canvasRef.current;
    if (!app || !room || !canvas) return;
    // Non-null aliases for use inside hoisted function declarations,
    // where TypeScript cannot keep the guard's narrowing.
    const appEl: HTMLDivElement = app;
    const canvasEl: HTMLCanvasElement = canvas;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = reducedMq.matches;

    // ------------------------------------------------------------------
    // Assets (all local)
    // ------------------------------------------------------------------
    const pieceImgs: HTMLImageElement[] = PIECES.map((_, i) => {
      const im = new Image();
      im.src = `${ASSET}fr-${String(i + 1).padStart(2, '0')}.webp`;
      return im;
    });
    const sheetImgs: HTMLImageElement[] = [1, 2, 3].map((n) => {
      const im = new Image();
      im.src = `${ASSET}fr-sheet${n}.webp`;
      return im;
    });

    // ------------------------------------------------------------------
    // Engine state
    // ------------------------------------------------------------------
    let remPx = 10;
    let mode: Mode = 'wide';
    let rail = 0; // counts pieces, wraps around all eighteen
    let vel = 0; // pieces per frame
    let swing = 0;
    let swingVel = 0;
    let wornIdx = 0;
    const pieceFab = PIECES.map((p) => p.fabric);
    let fabCur: [number, number, number] = [...FABRICS[pieceFab[0]].mul];
    let fabOld: [number, number, number] = [...fabCur];
    let fabTarget: [number, number, number] = [...fabCur];
    let fabAnimating = false;
    let glide: Glide | null = null;
    let sweep: Sweep | null = null;
    let sweepVal = -1;
    let hasOld = 0;
    let needsRedraw = true;
    let roomRect: [number, number, number, number] = [0, 0, 1, 1];
    let cursorX = 0;
    let cursorY = 0;
    let cursorTX = 0;
    let cursorTY = 0;
    let dragging = false;
    let dragId = -1;
    let dragX0 = 0;
    let dragRail0 = 0;
    let dragVel = 0;
    let lastX = 0;
    let lastT = 0;
    let moved = false;

    const pxPerPiece = () => RAIL_MODES[mode].step * remPx;

    // ------------------------------------------------------------------
    // WebGL
    // ------------------------------------------------------------------
    let gl: WebGLRenderingContext | null = null;
    let glOk = false;
    let glInited = false;
    let prog: WebGLProgram | null = null;
    let locs: Locs | null = null;
    let roomTex: WebGLTexture | null = null;
    let dummyTex: WebGLTexture | null = null;
    let texNew: WebGLTexture | null = null;
    let texOld: WebGLTexture | null = null;
    const texCache = new Map<number, WebGLTexture>();
    const colCache = new Map<number, HTMLCanvasElement>();

    function makeShader(type: number, src: string): WebGLShader | null {
      if (!gl) return null;
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    function initGL(): boolean {
      const ctx = canvasEl.getContext('webgl', { alpha: true, antialias: true }) as WebGLRenderingContext | null;
      if (!ctx) return false;
      gl = ctx;
      /* NOTE: UNPACK_FLIP_Y_WEBGL must stay at its default (false). The vertex
         shader maps vUv.y = 0 to the TOP of the screen, and WebGL puts the
         image's top row at v = 0 when the flip is off — so the room and the
         model render upright. Enabling the flip here turns the whole scene
         upside down. */
      const vs = makeShader(gl.VERTEX_SHADER, VERT);
      const fs = makeShader(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return false;
      const p = gl.createProgram();
      if (!p) return false;
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
      prog = p;
      const buf = gl.createBuffer();
      if (!buf) return false;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      locs = {
        room: gl.getUniformLocation(prog, 'uRoom'),
        new: gl.getUniformLocation(prog, 'uNew'),
        old: gl.getUniformLocation(prog, 'uOld'),
        rect: gl.getUniformLocation(prog, 'uRoomRect'),
        hasOld: gl.getUniformLocation(prog, 'uHasOld'),
        sweep: gl.getUniformLocation(prog, 'uSweep'),
        fabNew: gl.getUniformLocation(prog, 'uFabNew'),
        fabOld: gl.getUniformLocation(prog, 'uFabOld'),
      };
      dummyTex = gl.createTexture();
      if (dummyTex) {
        gl.bindTexture(gl.TEXTURE_2D, dummyTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      return true;
    }

    function makeTex(src: HTMLImageElement | HTMLCanvasElement): WebGLTexture | null {
      if (!gl) return null;
      if (src instanceof HTMLImageElement && !src.naturalWidth) return null;
      const imgW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
      const imgH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      let source: HTMLImageElement | HTMLCanvasElement = src;
      if (imgW > max) {
        const c = document.createElement('canvas');
        c.width = Math.round((imgW * max) / imgW);
        c.height = Math.round(imgH * (max / imgW));
        const cx2 = c.getContext('2d');
        if (!cx2) return null;
        cx2.drawImage(src, 0, 0, c.width, c.height);
        source = c;
      }
      const t = gl.createTexture();
      if (!t) return null;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      return t;
    }

    // The model's column only: 37% to 63% across, full height.
    function getColumnCanvas(i: number): HTMLCanvasElement | null {
      const hit = colCache.get(i);
      if (hit) {
        colCache.delete(i);
        colCache.set(i, hit);
        return hit;
      }
      const img = pieceImgs[i];
      if (!img.complete || !img.naturalWidth) return null;
      const c = document.createElement('canvas');
      c.width = 699;
      c.height = 1520;
      const cx2 = c.getContext('2d');
      if (!cx2) return null;
      cx2.drawImage(img, img.naturalWidth * 0.37, 0, img.naturalWidth * 0.26, img.naturalHeight, 0, 0, 699, 1520);
      colCache.set(i, c);
      while (colCache.size > 10) {
        const oldest = colCache.keys().next().value;
        if (oldest === undefined) break;
        colCache.delete(oldest);
      }
      return c;
    }

    function getPieceTex(i: number): WebGLTexture | null {
      if (!gl) return null;
      const hit = texCache.get(i);
      if (hit) {
        texCache.delete(i);
        texCache.set(i, hit);
        return hit;
      }
      const col = getColumnCanvas(i);
      if (!col) return null;
      const t = makeTex(col);
      if (!t) return null;
      texCache.set(i, t);
      while (texCache.size > 6) {
        const oldestKey = texCache.keys().next().value;
        if (oldestKey === undefined) break;
        const oldTex = texCache.get(oldestKey);
        if (oldTex && oldTex !== texNew && oldTex !== texOld) gl.deleteTexture(oldTex);
        texCache.delete(oldestKey);
      }
      return t;
    }

    function draw() {
      if (!glOk || !gl || !prog || !locs || !roomTex || !texNew) return;
      gl.viewport(0, 0, canvasEl.width, canvasEl.height);
      gl.useProgram(prog);
      gl.uniform4f(locs.rect, roomRect[0], roomRect[1], roomRect[2], roomRect[3]);
      gl.uniform1f(locs.hasOld, hasOld);
      gl.uniform1f(locs.sweep, sweepVal);
      gl.uniform3f(locs.fabNew, fabCur[0], fabCur[1], fabCur[2]);
      gl.uniform3f(locs.fabOld, fabOld[0], fabOld[1], fabOld[2]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, roomTex);
      gl.uniform1i(locs.room, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texNew);
      gl.uniform1i(locs.new, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, texOld !== null ? texOld : dummyTex);
      gl.uniform1i(locs.old, 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function onRoomReady() {
      if (!glInited) {
        glInited = true;
        glOk = initGL();
        if (!glOk) return;
      }
      if (!glOk || !gl) return;
      if (!roomTex) roomTex = makeTex(pieceImgs[0]);
      if (!texNew) texNew = getPieceTex(0);
      draw();
      if (roomTex && texNew) appEl.classList.add('fr-glReady');
    }
    whenLoaded(pieceImgs[0], onRoomReady);

    const onLost = (e: Event) => {
      e.preventDefault();
      glOk = false;
      app.classList.remove('fr-glReady');
    };
    canvas.addEventListener('webglcontextlost', onLost);

    // ------------------------------------------------------------------
    // Rail card painting (2D): green -> piece colour, white paper ->
    // transparent, wooden hanger stays; same rule as the shader.
    // ------------------------------------------------------------------
    let sheetsDone = 0;
    sheetImgs.forEach((im) => {
      whenLoaded(im, () => {
        sheetsDone += 1;
        if (sheetsDone === sheetImgs.length) paintAllCards();
      });
    });

    function sheetFor(i: number) {
      if (i < 7) return { sheet: sheetImgs[0], idx: i, cell: 2400 / 7 };
      if (i < 12) return { sheet: sheetImgs[1], idx: i - 7, cell: 2400 / 5 };
      return { sheet: sheetImgs[2], idx: i - 12, cell: 2400 / 6 };
    }

    function paintCard(i: number) {
      const cv = cvRefs.current[i];
      if (!cv) return;
      const info = sheetFor(i);
      const im = info.sheet;
      if (!im.complete || !im.naturalWidth) return;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      const cw = cv.width;
      const ch = cv.height;
      ctx.clearRect(0, 0, cw, ch);
      const inset = info.cell * 0.02;
      const sx = info.idx * info.cell + inset;
      const sw = info.cell - inset * 2;
      const s = Math.min(cw / sw, ch / 1029);
      const dw = Math.round(sw * s);
      const dh = Math.round(1029 * s);
      const dx = Math.round((cw - dw) / 2);
      const dy = Math.round((ch - dh) / 2);
      ctx.drawImage(im, sx, 0, sw, 1029, dx, dy, dw, dh);
      const data = ctx.getImageData(dx, dy, dw, dh);
      const px = data.data;
      const fab = FABRICS[pieceFab[i]].mul;
      for (let p = 0; p < px.length; p += 4) {
        const r = px[p] / 255;
        const g = px[p + 1] / 255;
        const b = px[p + 2] / 255;
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const key = (g - Math.max(r, b)) / Math.max(g, 0.003);
        const m = sstep(0.03, 0.16, key);
        const white = sstep(0.8, 0.93, mn) * (1 - sstep(0.05, 0.14, mx - mn));
        const alpha = Math.max(m, 1 - white);
        if (alpha <= 0.02) {
          px[p + 3] = 0;
          continue;
        }
        let nr = r;
        let ng = g;
        let nb = b;
        if (m > 0) {
          const v = g;
          const sheen = v * v * v * 0.36;
          nr = r + (fab[0] * (0.46 + 1.06 * v) + sheen - r) * m;
          ng = g + (fab[1] * (0.46 + 1.06 * v) + sheen - g) * m;
          nb = b + (fab[2] * (0.46 + 1.06 * v) + sheen - b) * m;
        }
        ng = Math.min(ng, 0.54 * (nr + nb));
        px[p] = Math.round(Math.min(1, nr) * 255);
        px[p + 1] = Math.round(Math.min(1, ng) * 255);
        px[p + 2] = Math.round(Math.min(1, nb) * 255);
        px[p + 3] = Math.round(alpha * 255);
      }
      ctx.putImageData(data, dx, dy);
    }

    function paintAllCards() {
      for (let i = 0; i < PIECES.length; i++) paintCard(i);
    }

    // ------------------------------------------------------------------
    // Layout / root scale dependent maths
    // ------------------------------------------------------------------
    function layout() {
      remPx = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 10;
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      const aspect = w / h;
      mode = aspect < 0.8 ? 'phone' : aspect < 1.3 ? 'square' : 'wide';
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvasEl.width = Math.max(2, Math.round(w * dpr));
      canvasEl.height = Math.max(2, Math.round(h * dpr));
      const cover = Math.max(w / 2688, h / 1520);
      const s = mode === 'phone' ? h / 0.74 / 1520 : cover * 1.03;
      const pw = 2688 * s;
      const ph = 1520 * s;
      roomRect = [(w - pw) / 2 / w, (h - ph) / 2 / h, pw / w, ph / h];
      needsRedraw = true;
    }
    layout();

    const onResize = () => layout();
    window.addEventListener('resize', onResize);

    const onReducedChange = () => {
      reduced = reducedMq.matches;
      if (reduced) {
        swing = 0;
        swingVel = 0;
      }
      needsRedraw = true;
    };
    reducedMq.addEventListener('change', onReducedChange);

    // ------------------------------------------------------------------
    // Rail motion
    // ------------------------------------------------------------------
    function glideTo(target: number) {
      let d = (((target - rail) % 18) + 18) % 18;
      if (d > 9) d -= 18;
      glide = { from: rail, delta: d, t0: performance.now(), dur: (0.5 + 0.16 * Math.abs(d)) * 1000 };
      vel = 0;
    }

    function stepRail(dir: number) {
      glideTo(Math.round(rail) + dir);
    }

    function tryOn(i: number): boolean {
      const tex = getPieceTex(i);
      if (!tex) return false; // picture not ready; frame loop retries
      if (texNew) {
        texOld = texNew;
        fabOld = [...fabCur];
        hasOld = 1;
      } else {
        texOld = null;
        hasOld = 0;
      }
      texNew = tex;
      fabCur = [...FABRICS[pieceFab[i]].mul];
      fabTarget = [...fabCur];
      fabAnimating = false;
      wornIdx = i;
      setWorn(i);
      setSelFabric(pieceFab[i]);
      if (reduced || hasOld === 0) {
        sweep = null;
        sweepVal = -1;
        needsRedraw = true;
      } else {
        sweep = { t0: performance.now(), dur: 600 };
        needsRedraw = true;
      }
      return true;
    }

    // ------------------------------------------------------------------
    // Input: pointer drag / click, wheel, keys
    // ------------------------------------------------------------------
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest('button, a, input, .fr-nav, .fr-shop, .fr-arrow')) return;
      dragging = true;
      dragId = e.pointerId;
      dragX0 = e.clientX;
      lastX = e.clientX;
      lastT = performance.now();
      dragRail0 = rail;
      dragVel = 0;
      moved = false;
      vel = 0;
      glide = null;
      app.classList.add('fr-grabbing');
    };

    const onPointerMove = (e: PointerEvent) => {
      cursorTX = e.clientX / window.innerWidth - 0.5;
      cursorTY = e.clientY / window.innerHeight - 0.5;
      if (!dragging || e.pointerId !== dragId) return;
      const now = performance.now();
      const dt = Math.max(8, now - lastT);
      const inst = (-(e.clientX - lastX) / pxPerPiece()) * (16.7 / dt);
      dragVel = dragVel * 0.5 + inst * 0.5;
      lastX = e.clientX;
      lastT = now;
      const dx = e.clientX - dragX0;
      if (Math.abs(dx) > 6) moved = true;
      rail = dragRail0 - dx / pxPerPiece();
    };

    const endDrag = (e: PointerEvent, allowClick: boolean) => {
      if (!dragging || e.pointerId !== dragId) return;
      dragging = false;
      app.classList.remove('fr-grabbing');
      if (moved) {
        vel = Math.max(-1.3, Math.min(1.3, dragVel));
      } else {
        vel = 0;
        if (allowClick) {
          const t = e.target as HTMLElement | null;
          const slot = t ? (t.closest('.fr-slot') as HTMLElement | null) : null;
          const di = slot ? slot.getAttribute('data-i') : null;
          if (di !== null) glideTo(Number(di));
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => endDrag(e, true);
    const onPointerCancel = (e: PointerEvent) => endDrag(e, false);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    app.addEventListener('pointerdown', onPointerDown);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      glide = null;
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= 120;
      if (Math.abs(e.deltaX) > Math.abs(d)) d = e.deltaX;
      vel += (Math.max(-120, Math.min(120, d)) * 0.0009);
      vel = Math.max(-1.3, Math.min(1.3, vel));
    };
    app.addEventListener('wheel', onWheel, { passive: false });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepRail(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepRail(1);
      }
    };
    window.addEventListener('keydown', onKey);

    // ------------------------------------------------------------------
    // Frame loop: physics always, canvas only during sweeps/colour changes
    // ------------------------------------------------------------------
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);

      // sweep progress
      if (sweep) {
        const p = Math.min(1, (now - sweep.t0) / sweep.dur);
        sweepVal = 0.08 + 0.84 * easeInOut(p);
        needsRedraw = true;
        if (p >= 1) {
          sweep = null;
          hasOld = 0;
          sweepVal = -1;
        }
      }

      // fabric colour easing
      if (fabAnimating) {
        let done = true;
        for (let c = 0; c < 3; c++) {
          const df = fabTarget[c] - fabCur[c];
          if (Math.abs(df) > 0.0025) {
            fabCur[c] += df * 0.14;
            done = false;
          } else {
            fabCur[c] = fabTarget[c];
          }
        }
        needsRedraw = true;
        if (done) fabAnimating = false;
      }

      // rail physics
      const prevRail = rail;
      if (glide) {
        const p = Math.min(1, (now - glide.t0) / glide.dur);
        rail = glide.from + glide.delta * easeInOut(p);
        if (p >= 1) glide = null;
      } else if (!dragging) {
        rail += vel;
        vel *= 0.94; // momentum friction per frame
        if (Math.abs(vel) < 0.0008) vel = 0;
        if (vel === 0) {
          const near = Math.round(rail);
          rail += (near - rail) * 0.14;
          if (Math.abs(near - rail) < 0.0005) rail = near;
        }
      }
      const railDelta = rail - prevRail;

      // swing spring (stiffness 0.08, damping 0.86, up to +/-16 degrees)
      if (!reduced) {
        const target = Math.max(-16, Math.min(16, -railDelta * 60));
        swingVel += (target - swing) * 0.08;
        swingVel *= 0.86;
        swing += swingVel;
        swing = Math.max(-16, Math.min(16, swing));
      } else {
        swing = 0;
        swingVel = 0;
      }

      // cursor drift smoothing
      cursorX += (cursorTX - cursorX) * 0.08;
      cursorY += (cursorTY - cursorY) * 0.08;
      const nX = reduced ? 0 : cursorX;
      const nY = reduced ? 0 : cursorY;
      room.style.transform = `translate3d(${(-nX * 1.6).toFixed(3)}rem, ${(-nY * 1.1).toFixed(3)}rem, 0)`;

      // card slots (transforms only)
      const M = RAIL_MODES[mode];
      for (let i = 0; i < PIECES.length; i++) {
        const el = slotRefs.current[i];
        if (!el) continue;
        let d = i - rail;
        d = (((d % 18) + 18) % 18);
        if (d > 9) d -= 18;
        const ad = Math.abs(d);
        const sg = d < 0 ? -1 : 1;
        let x: number;
        let sc: number;
        let al: number;
        if (ad <= 1) {
          // slide in toward her, shrink to 62%, fade out
          x = sg * M.first * ad;
          sc = 0.62 + 0.38 * ad;
          al = sstep(0.02, 1, ad);
        } else {
          x = sg * (M.first + (ad - 1) * M.step);
          sc = Math.max(0.78, 1 - 0.055 * (ad - 1));
          al = 1 - sstep(M.fade, M.fade + 0.9, ad);
        }
        if (!reduced) x += -nX * (0.25 + 0.3 * ad); // farther cards drift more
        el.style.opacity = al.toFixed(3);
        el.style.visibility = al > 0.02 ? 'visible' : 'hidden';
        el.style.pointerEvents = al > 0.4 ? 'auto' : 'none';
        el.style.transform = `translateX(${x.toFixed(3)}rem) rotate(${swing.toFixed(3)}deg) scale(${sc.toFixed(4)})`;
      }

      // try-on: rail settled within a third of a piece of a new position
      const near = Math.round(rail);
      const idx = ((near % 18) + 18) % 18;
      if (idx !== wornIdx && Math.abs(rail - near) < 1 / 3 && Math.abs(railDelta) < 0.02) {
        tryOn(idx);
      }

      // canvas redraw only while a sweep or a colour change is running
      if (needsRedraw) {
        draw();
        needsRedraw = false;
      }
    };
    raf = requestAnimationFrame(loop);

    // ------------------------------------------------------------------
    // Engine API for React handlers
    // ------------------------------------------------------------------
    function chooseFabric(fi: number) {
      pieceFab[wornIdx] = fi;
      fabTarget = [...FABRICS[fi].mul];
      fabAnimating = true;
      needsRedraw = true;
      if (sheetsDone === sheetImgs.length) paintCard(wornIdx);
    }

    function addToBag() {
      const cart = cartRef.current;
      const bagBtn = bagRef.current;
      if (!cart || !bagBtn) return;
      cart.classList.add('fr-flash');
      window.setTimeout(() => cart.classList.remove('fr-flash'), 480);
      const give = () => setBag((b) => b + 1);
      if (reduced) {
        give();
        return;
      }
      const a = cart.getBoundingClientRect();
      const b = bagBtn.getBoundingClientRect();
      const dot = document.createElement('div');
      dot.className = 'fr-dot';
      appEl.appendChild(dot);
      const x0 = a.left + a.width / 2;
      const y0 = a.top + a.height / 2;
      const x1 = b.left + b.width / 2;
      const y1 = b.top + b.height / 2;
      const bulge = Math.min(240, window.innerWidth * 0.18);
      const cx = x0 + bulge;
      const cy = (y0 + y1) / 2;
      const t0 = performance.now();
      const dur = 720;
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / dur);
        const x = (1 - p) * (1 - p) * x0 + 2 * (1 - p) * p * cx + p * p * x1;
        const y = (1 - p) * (1 - p) * y0 + 2 * (1 - p) * p * cy + p * p * y1;
        dot.style.transform = `translate(${x}px, ${y}px)`;
        if (p < 1) requestAnimationFrame(step);
        else {
          dot.remove();
          give();
        }
      };
      requestAnimationFrame(step);
    }

    engineRef.current = {
      step: (dir) => stepRail(dir),
      chooseFabric,
      addToBag,
    };

    // ------------------------------------------------------------------
    // Cleanup
    // ------------------------------------------------------------------
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKey);
      app.removeEventListener('pointerdown', onPointerDown);
      app.removeEventListener('wheel', onWheel);
      reducedMq.removeEventListener('change', onReducedChange);
      canvas.removeEventListener('webglcontextlost', onLost);
      document.body.style.overflow = prevOverflow;
      engineRef.current = null;
      if (gl) {
        texCache.forEach((t) => gl && gl.deleteTexture(t));
        texCache.clear();
        colCache.clear();
        if (roomTex) gl.deleteTexture(roomTex);
        if (dummyTex) gl.deleteTexture(dummyTex);
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
      }
      gl = null;
      glOk = false;
    };
  }, []);

  return (
    <div className="fr-app" ref={appRef}>
      {/* Local self-hosted experience fonts (required by spec; not a CDN tag). */}
      {/* eslint-disable-next-line @next/next/no-css-tags */}
      <link rel="stylesheet" href="/assets/fonts/experience-fonts.css" />

      <div className="fr-room" ref={roomRef}>
        <img
          className="fr-fallback"
          src={`${ASSET}fr-fallback.webp`}
          alt="Model standing full height in a bright daylight loft, wearing a dark satin slip dress"
        />
        <canvas className="fr-canvas" ref={canvasRef} aria-hidden="true" />
      </div>

      <span className="fr-bar fr-glass" aria-hidden="true" />
      <span className="fr-bar fr-barR fr-glass" aria-hidden="true" />

      <section aria-label="Garment rail">
        {PIECES.map((p, i) => (
          <div
            key={p.name}
            className="fr-slot"
            data-i={i}
            ref={(el) => {
              slotRefs.current[i] = el;
            }}
          >
            <svg className="fr-hanger" viewBox="0 0 70 52" aria-hidden="true">
              <path d="M35 20 L35 12 C35 5.5 29 4 26.8 7.6 C25.4 10 26.6 12.8 29.4 13.4" />
              <path d="M35 20 L63 33 L63 36.5 L7 36.5 L7 33 Z" />
            </svg>
            <div className="fr-card fr-glass">
              <canvas
                className="fr-cardCv"
                width={360}
                height={780}
                aria-hidden="true"
                ref={(el) => {
                  cvRefs.current[i] = el;
                }}
              />
            </div>
          </div>
        ))}
      </section>

      <header>
        <div className="fr-brand">ORREL</div>
        <nav className="fr-nav fr-glass" aria-label="ORREL navigation">
          <button type="button" className="fr-navLink fr-active">
            Shop
          </button>
          <button type="button" className="fr-navLink">
            Collections
          </button>
          <button type="button" className="fr-navLink">
            About
          </button>
          <span className="fr-navSep" aria-hidden="true" />
          <button type="button" className="fr-iconBtn" aria-label="Search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6" />
              <path d="M16.2 16.2 21 21" />
            </svg>
          </button>
          <button type="button" className="fr-iconBtn" aria-label="Account">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8.2" r="3.6" />
              <path d="M5.4 20c.9-3.9 3.5-6 6.6-6s5.7 2.1 6.6 6" />
            </svg>
          </button>
          <button type="button" className="fr-iconBtn" aria-label="Shopping bag" ref={bagRef}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6.4 8.6h11.2l-.9 10.8a2 2 0 0 1-2 1.9H9.3a2 2 0 0 1-2-1.9z" />
              <path d="M9.3 8.6V7.1a2.7 2.7 0 0 1 5.4 0v1.5" />
            </svg>
            {bag > 0 ? (
              <span key={bag} className="fr-count">
                {bag}
              </span>
            ) : null}
          </button>
        </nav>
        <div className="fr-ticks" aria-hidden="true">
          {PIECES.map((p, i) => (
            <span key={p.name} className={i === worn ? 'fr-tick fr-on' : 'fr-tick'} />
          ))}
        </div>
      </header>

      <button
        type="button"
        className="fr-arrow fr-arrowL fr-glass"
        aria-label="Previous piece"
        onClick={() => engineRef.current?.step(-1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M14.5 5.5 8 12l6.5 6.5" />
        </svg>
      </button>
      <button
        type="button"
        className="fr-arrow fr-arrowR fr-glass"
        aria-label="Next piece"
        onClick={() => engineRef.current?.step(1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9.5 5.5 16 12l-6.5 6.5" />
        </svg>
      </button>

      <section className="fr-shop fr-glass" aria-label="Worn piece">
        <div className="fr-infoWin">
          <div className="fr-info" key={worn}>
            <div className="fr-name">{PIECES[worn].name}</div>
            <div className="fr-price">{PIECES[worn].price}</div>
          </div>
        </div>
        <span className="fr-div" aria-hidden="true" />
        <div className="fr-swatches" role="group" aria-label="Fabric colour">
          {FABRICS.map((f, fi) => (
            <button
              key={f.name}
              type="button"
              className={fi === selFabric ? 'fr-swatch fr-sel' : 'fr-swatch'}
              style={{ background: f.hex }}
              aria-label={`Colour ${f.name}`}
              aria-pressed={fi === selFabric}
              onClick={() => {
                setSelFabric(fi);
                engineRef.current?.chooseFabric(fi);
              }}
            />
          ))}
        </div>
        <span className="fr-div" aria-hidden="true" />
        <div className="fr-sizes" role="group" aria-label="Size">
          <span className="fr-sizeLabel">Size:</span>
          {SIZES.map((s) => (
            <button
              key={s}
              type="button"
              className={s === size ? 'fr-size fr-sizeSel' : 'fr-size'}
              aria-pressed={s === size}
              onClick={() => setSize(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="fr-cart fr-glass"
          aria-label="Add to bag"
          ref={cartRef}
          onClick={() => engineRef.current?.addToBag()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3.5 4.5h2.2l2.3 10.6a1.6 1.6 0 0 0 1.6 1.3h7.6a1.6 1.6 0 0 0 1.6-1.2l1.7-7.2H6.3" />
            <circle cx="10.4" cy="19.6" r="1.4" />
            <circle cx="16.6" cy="19.6" r="1.4" />
          </svg>
        </button>
      </section>
    </div>
  );
}
