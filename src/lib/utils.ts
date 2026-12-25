import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Feature item parser — supports "bi-icon|Label" (admin picks a bootstrap
 * icon per feature) and plain labels. Returns icon + label with safe defaults.
 */
export function parseFeature(f: unknown): { icon: string; label: string } {
  if (typeof f === "object" && f !== null) {
    const o = f as { icon?: string; label?: string };
    return { icon: o.icon || "bi-check-circle-fill", label: o.label || "" };
  }
  const raw = String(f || "");
  const sep = raw.indexOf("|");
  if (sep > 0 && raw.slice(0, sep).trim().startsWith("bi-")) {
    return { icon: raw.slice(0, sep).trim(), label: raw.slice(sep + 1).trim() };
  }
  return { icon: "bi-check-circle-fill", label: raw.trim() };
}

export function formatDate(date: string | Date) {
  // Use UTC to ensure consistent formatting between server and client
  const dateObj = typeof date === "string" ? new Date(date) : date;
  return dateObj.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
