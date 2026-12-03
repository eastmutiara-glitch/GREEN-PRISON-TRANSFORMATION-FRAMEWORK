import { describe, expect, it } from "vitest";
import {
  aggregateForAI,
  emissionsAvoidedT,
  filterByRange,
  inmatesTrained,
  netCostSavings,
  preventionVsBaselineKgPerDay,
  recoveryRatePct,
  simulate,
  wasteDivertedKg,
} from "@/lib/calculations";
import type { DailyRecord } from "@/lib/types";

const rec = (over: Partial<DailyRecord> = {}): DailyRecord => ({
  id: "x",
  date: "2026-11-01",
  vegetablePrepKg: 300,
  fishPrepKg: 240,
  riceKg: 160,
  leftoverVegKg: 60,
  compostedKg: 200,
  otherFoodRecoveryKg: 28,
  recyclablesKg: 50,
  avoidedExpenditureRm: 200,
  interventionCostRm: 100,
  newlyTrainedInmates: 5,
  isDemo: true,
  updatedAt: "",
  ...over,
});

describe("simulator", () => {
  it("meets the acceptance check: 30% of 760 kg/day", () => {
    const r = simulate({ targetPct: 30, baselineDailyKg: 760, operatingDays: 365, avoidableCostPerKgRm: null, emissionsFactor: 1.2 })!;
    expect(r.dailyPreventedKg).toBe(228);
    expect(r.remainingDailyKg).toBe(532);
    expect(r.periodPreventedKg).toBe(83220);
    expect(r.emissionsAvoidedT).toBeCloseTo(99.864, 6);
  });
  it("leaves savings unset until a cost per kg is entered", () => {
    const base = { targetPct: 30, baselineDailyKg: 760, operatingDays: 365, emissionsFactor: 1.2 };
    expect(simulate({ ...base, avoidableCostPerKgRm: null })!.grossSavingsRm).toBeNull();
    expect(simulate({ ...base, avoidableCostPerKgRm: 2 })!.grossSavingsRm).toBe(166440);
  });
  it("rejects missing or invalid required inputs", () => {
    expect(simulate({ targetPct: null, baselineDailyKg: 760, operatingDays: 365, avoidableCostPerKgRm: null, emissionsFactor: 1.2 })).toBeNull();
    expect(simulate({ targetPct: 120, baselineDailyKg: 760, operatingDays: 365, avoidableCostPerKgRm: null, emissionsFactor: 1.2 })).toBeNull();
    expect(simulate({ targetPct: 30, baselineDailyKg: 760, operatingDays: 365.5, avoidableCostPerKgRm: null, emissionsFactor: 1.2 })).toBeNull();
    expect(simulate({ targetPct: 30, baselineDailyKg: -1, operatingDays: 365, avoidableCostPerKgRm: null, emissionsFactor: 1.2 })).toBeNull();
  });
});

describe("KPIs", () => {
  const rs = [rec(), rec({ id: "y", date: "2026-11-02", compostedKg: 100, otherFoodRecoveryKg: 0 })];

  it("sums waste diverted and computes the recovery rate", () => {
    expect(wasteDivertedKg(rs)).toBe(328);
    expect(recoveryRatePct(rs)).toBeCloseTo((328 / 1520) * 100, 10);
  });
  it("returns N/A for the recovery rate when nothing was generated", () => {
    const zero = rec({ vegetablePrepKg: 0, fishPrepKg: 0, riceKg: 0, leftoverVegKg: 0, compostedKg: 0, otherFoodRecoveryKg: 0 });
    expect(recoveryRatePct([zero])).toBeNull();
    expect(recoveryRatePct([])).toBeNull();
  });
  it("reports incomplete finance instead of treating gaps as zero", () => {
    expect(netCostSavings(rs)).toEqual({ status: "ok", valueRm: 200 });
    expect(netCostSavings([rec(), rec({ avoidedExpenditureRm: null })])).toEqual({ status: "incomplete", missingDays: 1 });
    expect(netCostSavings([])).toEqual({ status: "no-data" });
  });
  it("shows net cost as a negative value", () => {
    expect(netCostSavings([rec({ avoidedExpenditureRm: 50, interventionCostRm: 120 })])).toEqual({ status: "ok", valueRm: -70 });
  });
  it("estimates emissions from diverted tonnes x factor", () => {
    expect(emissionsAvoidedT(rs, 1.2)).toBeCloseTo(0.3936, 10);
  });
  it("sums training and keeps all-null as no data", () => {
    expect(inmatesTrained(rs)).toBe(10);
    expect(inmatesTrained([rec({ newlyTrainedInmates: null })])).toBeNull();
  });
  it("computes prevention against the 760 kg baseline separately", () => {
    expect(preventionVsBaselineKgPerDay([rec({ vegetablePrepKg: 240 })])).toBe(60);
  });
  it("filters by inclusive date range", () => {
    expect(filterByRange(rs, { from: "2026-11-02", to: null }).map((r) => r.id)).toEqual(["y"]);
    expect(filterByRange(rs, { from: null, to: "2026-11-01" }).map((r) => r.id)).toEqual(["x"]);
  });
  it("aggregates for AI without daily rows", () => {
    const a = aggregateForAI(rs, 1.2)!;
    expect(a.recordCount).toBe(2);
    expect(a).not.toHaveProperty("records");
    expect(aggregateForAI([], 1.2)).toBeNull();
  });
});
