import type { DailyRecord, DateRange } from "./types";

export type RangePreset = "7" | "14" | "28" | "all" | "custom";

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10); // safe: built from a UTC date
}

/** Presets count back from the latest recorded date, so demo data stays in view. */
export function rangeForPreset(preset: RangePreset, records: DailyRecord[], custom: DateRange): DateRange {
  if (preset === "custom") return custom;
  if (preset === "all" || records.length === 0) return { from: null, to: null };
  const latest = records.reduce((a, r) => (r.date > a ? r.date : a), records[0].date);
  return { from: addDays(latest, -(Number(preset) - 1)), to: latest };
}
