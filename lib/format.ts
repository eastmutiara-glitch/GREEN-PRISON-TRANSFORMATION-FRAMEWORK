import { HTML_LANG, type Lang } from "./i18n/config";
import { messages } from "./i18n/messages";

/** Display-only rounding. Calculations keep full precision. */
const nf = (digits: number) =>
  new Intl.NumberFormat("en-MY", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtKg = (v: number) => `${nf(0).format(v)} kg`;
export const fmtNum = (v: number, digits = 0) => nf(digits).format(v);
export const fmtPct = (v: number) => `${nf(1).format(v)}%`;
export const fmtRm = (v: number) => `${v < 0 ? "−" : ""}RM ${nf(0).format(Math.abs(v))}`;
export const fmtT = (v: number) => `${nf(1).format(v)} tCO2e`;

/** "2026-11-05" -> "5 Nov 2026" (or "5 Nov 2026" / "5 Ogo 2026" in Bahasa Malaysia) without timezone shifts. */
export function fmtDate(iso: string, withYear = true, lang: Lang = "en"): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = messages(lang).months;
  return withYear ? `${d} ${months[m - 1]} ${y}` : `${d} ${months[m - 1]}`;
}

/** Today's local date as YYYY-MM-DD (never toISOString, which is UTC). */
export function todayLocal(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

export function fmtDateTime(iso: string, lang: Lang = "en"): string {
  const d = new Date(iso);
  return d.toLocaleString(HTML_LANG[lang], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
