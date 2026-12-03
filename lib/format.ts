/** Display-only rounding. Calculations keep full precision. */
const nf = (digits: number) =>
  new Intl.NumberFormat("en-MY", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtKg = (v: number) => `${nf(0).format(v)} kg`;
export const fmtNum = (v: number, digits = 0) => nf(digits).format(v);
export const fmtPct = (v: number) => `${nf(1).format(v)}%`;
export const fmtRm = (v: number) => `${v < 0 ? "−" : ""}RM ${nf(0).format(Math.abs(v))}`;
export const fmtT = (v: number) => `${nf(1).format(v)} tCO2e`;

/** "2026-11-05" -> "5 Nov 2026" without timezone shifts. */
export function fmtDate(iso: string, withYear = true): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return withYear ? `${d} ${months[m - 1]} ${y}` : `${d} ${months[m - 1]}`;
}

/** Today's local date as YYYY-MM-DD (never toISOString, which is UTC). */
export function todayLocal(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-MY", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
