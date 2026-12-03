import type { DailyRecord } from "./types";

/** Stable short hash of the records an insight was generated from (FNV-1a). */
export function fingerprint(records: DailyRecord[]): string {
  const canonical = [...records]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) =>
      [r.date, r.vegetablePrepKg, r.fishPrepKg, r.riceKg, r.leftoverVegKg, r.compostedKg,
        r.otherFoodRecoveryKg, r.recyclablesKg, r.avoidedExpenditureRm, r.interventionCostRm,
        r.newlyTrainedInmates].join(","),
    )
    .join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
