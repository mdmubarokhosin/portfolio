"use client";

/**
 * Tiny WebAudio UI sound engine (no audio files needed).
 * Sounds can be toggled by the visitor (persisted in localStorage).
 */

let ctx: AudioContext | null = null;
let enabled: boolean | null = null;

const KEY = "mh-sfx-v1";

export function sfxEnabled(): boolean {
  if (enabled === null) {
    try {
      enabled = localStorage.getItem(KEY) !== "off";
    } catch {
      enabled = true;
    }
  }
  return enabled;
}

export function setSfxEnabled(v: boolean) {
  enabled = v;
  try {
    localStorage.setItem(KEY, v ? "on" : "off");
  } catch {}
  window.dispatchEvent(new CustomEvent("sfx-change", { detail: v }));
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(
  freq: number,
  duration = 0.08,
  type: OscillatorType = "sine",
  volume = 0.16,
  delay = 0
) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.72), t0 + duration);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export type SfxName = "select" | "success" | "error" | "pop" | "swipe";

export function playSfx(name: SfxName) {
  if (!sfxEnabled()) return;
  switch (name) {
    case "select":
      blip(1150, 0.06, "sine", 0.12);
      break;
    case "success":
      blip(720, 0.09, "sine", 0.14);
      blip(1080, 0.1, "sine", 0.14, 0.08);
      blip(1440, 0.12, "sine", 0.12, 0.16);
      break;
    case "error":
      blip(300, 0.14, "square", 0.08);
      blip(220, 0.18, "square", 0.07, 0.1);
      break;
    case "pop":
      blip(950, 0.045, "triangle", 0.1);
      break;
    case "swipe":
      blip(500, 0.05, "sine", 0.08);
      blip(760, 0.06, "sine", 0.08, 0.04);
      break;
  }
}

/** Attach to any interactive element: onClick wrapper that plays "select". */
export function withSfx<T extends { onClick?: (e: React.MouseEvent) => void }>(
  handler?: (e: React.MouseEvent) => void,
  name: SfxName = "select"
) {
  return (e: React.MouseEvent) => {
    playSfx(name);
    handler?.(e);
  };
}
