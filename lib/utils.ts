import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMinorCurrency(amountMinor: number, currency = "INR"): string {
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

export function formatDistanceBand(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return "Distance unavailable";
  if (distanceKm < 1) return "Within 1 km";
  if (distanceKm <= 3) return "1–3 km away";
  if (distanceKm <= 5) return "3–5 km away";
  return "Over 5 km away";
}

/**
 * Escapes CSV cells against RFC 4180 quoting and spreadsheet formula injection.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const REDACTED_KEYS = new Set([
  "lat",
  "lng",
  "latitude",
  "longitude",
  "password",
  "token",
  "secret",
  "service_role_key",
  "authorization",
  "cookie",
]);

export function structuredLog(
  level: "info" | "warn" | "error",
  eventName: string,
  meta: Record<string, unknown> = {}
) {
  const safeMeta: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (!REDACTED_KEYS.has(k.toLowerCase())) {
      safeMeta[k] = v;
    }
  }
  const entry = {
    ts: new Date().toISOString(),
    level,
    eventName,
    ...safeMeta,
  };
  if (level === "error") {
    console.error(JSON.stringify(entry));
  } else if (level === "warn") {
    console.warn(JSON.stringify(entry));
  } else {
    console.info(JSON.stringify(entry));
  }
}
