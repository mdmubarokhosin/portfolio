"use client";

/**
 * useCountdown — shared live countdown hook (days/hours/minutes/seconds
 * until an ISO date). Returns null when no target, invalid date, or expired.
 *
 * Implementation notes: the remaining time is derived during render from the
 * target date while a 1-second ticker forces re-renders — no state syncing
 * inside effects, friendly to the React Compiler.
 */

import { useEffect, useState } from "react";

export interface CountdownLeft {
  d: number;
  h: number;
  m: number;
  s: number;
}

function calcLeft(target?: string): CountdownLeft | null {
  if (!target) return null;
  const end = new Date(target).getTime();
  if (isNaN(end)) return null;
  const diff = end - Date.now();
  if (diff <= 0) return null;
  return {
    d: Math.floor(diff / 86400000),
    h: Math.floor((diff % 86400000) / 3600000),
    m: Math.floor((diff % 60000) / 60000),
    s: Math.floor((diff % 60000) / 1000),
  };
}

export function useCountdown(target?: string): CountdownLeft | null {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!target) return;
    const t = setInterval(() => tick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [target]);
  return calcLeft(target);
}
