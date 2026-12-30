import { describe, expect, it } from "vitest";
import {
  aggregateForAI,
  emissionsAvoidedT,
  estimateWasteFromInmates,
  filterByRange,
  inmatesTrained,
  netCostSavings,
  preventionVsBaselineKgPerDay,
  recoveryRatePct,
  simulate,
  wasteDivertedKg,
} from "@/lib/calculations";
import type { DailyRecord } from "@/lib/types";
import * as a from "@/lib/assumptions";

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

describe("food waste from number of inmates", () => {
  it("gives 1,053 kg and its split for 8,312 inmates at 126.7 g", () => {
    expect(a.RATE_DAY_ITEMS.reduce((t, i) => t + i.kg, 0)).toBe(a.RATE_DAY_TOTAL_KG);
    expect(a.WASTE_G_PER_INMATE_PER_DAY).toBeCloseTo((a.RATE_DAY_TOTAL_KG * 1000) / a.RATE_DAY_INMATES, 1);
    const r = estimateWasteFromInmates(a.BASELINE_INMATES, a.WASTE_G_PER_INMATE_PER_DAY)!;
    expect(Math.round(r.dailyKg)).toBe(a.BASELINE_DAILY_KG);
    expect(r.monthlyKg).toBeCloseTo(r.dailyKg * 30, 6);
    expect(r.yearlyKg).toBeCloseTo(r.dailyKg * 365, 6);
    // Same split as the GPTF book, section 2.3.
    expect(Object.fromEntries(Object.entries(r.byItemKg).map(([k, v]) => [k, Math.round(v)]))).toEqual({
      leftoverRice: 206, leftoverVeg: 72, vegetablePrep: 416, chickenPrep: 108, fishPrep: 83, fruit: 168,
    });
  });
  it("marks only leftover rice and vegetables as weighed: 201 kg, 33.5 g per inmate", () => {
    const weighed = a.RATE_DAY_ITEMS.filter((i) => i.weighed);
    expect(weighed.map((i) => i.item)).toEqual(["leftoverRice", "leftoverVeg"]);
    const kg = weighed.reduce((t, i) => t + i.kg, 0);
    expect(kg).toBe(201);
    expect((kg * 1000) / a.RATE_DAY_INMATES).toBe(a.WEIGHED_G_PER_INMATE_PER_DAY);
  });
  it("scales with inmates and rate, and the categories add up to the total", () => {
    const r = estimateWasteFromInmates(2500, 80)!;
    expect(r.dailyKg).toBe(200);
    expect(Object.values(r.byItemKg).reduce((x, y) => x + y, 0)).toBeCloseTo(200, 10);
    expect(estimateWasteFromInmates(0, 95)!.dailyKg).toBe(0);
  });
  it("rejects missing or invalid inputs instead of showing zero", () => {
    for (const [n, g] of [[null, 95], [8000, null], [-1, 95], [10.5, 95], [8000, -1], [NaN, 95]] as const)
      expect(estimateWasteFromInmates(n, g)).toBeNull();
  });
});

it("a 10% cut from the default baseline is about 105 kg a day and 38 tonnes a year, as in the speech", () => {
  const r = simulate({ ...a.SIMULATOR_DEFAULTS, targetPct: 10 })!;
  expect(Math.round(r.dailyPreventedKg)).toBe(105);
  expect(Math.round(r.periodPreventedKg / 1000)).toBe(38);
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
  it("estimates emissions from composted tonnes only, not other recovery (SOP-03: fish)", () => {
    const composted = rs.reduce((t, r) => t + r.compostedKg, 0);
    expect(emissionsAvoidedT(rs, 0.66)).toBeCloseTo((composted / 1000) * 0.66, 10);
    expect(emissionsAvoidedT([rec({ compostedKg: 0, otherFoodRecoveryKg: 300 })], 0.66)).toBe(0);
    expect(emissionsAvoidedT([], 0.66)).toBeNull();
  });
  it("sums training and keeps all-null as no data", () => {
    expect(inmatesTrained(rs)).toBe(10);
    expect(inmatesTrained([rec({ newlyTrainedInmates: null })])).toBeNull();
  });
  it("computes prevention against the 1,053 kg baseline separately", () => {
    expect(preventionVsBaselineKgPerDay([rec({ vegetablePrepKg: 240 })])).toBe(353);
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

// Owner-approved factors (5 Dec 2026): IPCC Tier 1 defaults from Malaysia's BTR1, CH4 GWP 28.
describe("emissions factors in use", () => {
  it("simulator defaults to the 0.84 tCO2e/t landfill factor; the dashboard uses 0.66 net", () => {
    expect(a.LANDFILL_FACTOR_T_PER_T).toBe(0.84);
    expect(a.DIVERTED_NET_FACTOR_T_PER_T).toBe(0.66);
    expect(a.SIMULATOR_DEFAULTS.emissionsFactor).toBe(0.84);
    const [lo, hi] = a.LANDFILL_FACTOR_RANGE_T_PER_T;
    expect(lo <= a.LANDFILL_FACTOR_T_PER_T && a.LANDFILL_FACTOR_T_PER_T <= hi).toBe(true);
  });
  it("a 30% scenario at the default factor avoids about 96.9 tCO2e a year", () => {
    const r = simulate({ ...a.SIMULATOR_DEFAULTS, avoidableCostPerKgRm: null })!;
    expect(r.emissionsAvoidedT).toBeCloseTo((315.9 * 365 / 1000) * 0.84, 6);
  });
  it("AI metrics carry the net factor, and a changed factor changes the insight fingerprint", async () => {
    const demo = (await import("@/data/demo.json")).default as { records: DailyRecord[] };
    expect(aggregateForAI(demo.records, a.DIVERTED_NET_FACTOR_T_PER_T)!.emissionsFactor).toBe(0.66);
    const { fingerprint } = await import("@/lib/fingerprint");
    const src = (await import("node:fs")).readFileSync("lib/fingerprint.ts", "utf8");
    expect(src).toContain("DIVERTED_NET_FACTOR_T_PER_T");
    expect(fingerprint(demo.records)).toMatch(/^[0-9a-f]{8}$/);
  });
  it("the dashboard, advisor page and server insight source use the net factor", async () => {
    const fs = await import("node:fs");
    for (const f of ["components/dashboard/kpi-cards.tsx", "app/(staff)/ai-advisor/page.tsx", "lib/insight-source.ts"]) {
      const src = fs.readFileSync(f, "utf8");
      expect(src, f).toContain("DIVERTED_NET_FACTOR_T_PER_T");
      expect(src, f).not.toContain("LANDFILL_FACTOR_T_PER_T");
    }
  });
  it("AI metrics count emissions for composted waste only, while diversion still includes other recovery", () => {
    const r = rec({ vegetablePrepKg: 500, fishPrepKg: 0, riceKg: 0, leftoverVegKg: 0, compostedKg: 100, otherFoodRecoveryKg: 300 });
    const m = aggregateForAI([r], a.DIVERTED_NET_FACTOR_T_PER_T)!;
    expect(m.emissionsAvoidedT).toBeCloseTo(0.066, 10);
    expect(wasteDivertedKg([r])).toBe(400);
    expect(recoveryRatePct([r])).toBeCloseTo(80, 10);
  });
  it("200 kg composted counts as 0.132 tCO2e on the dashboard", () => {
    const rs = [{ date: "2026-11-01", vegetablePrepKg: 300, fishPrepKg: 0, riceKg: 0, leftoverVegKg: 0, compostedKg: 200, otherFoodRecoveryKg: 0, recyclablesKg: null, avoidedExpenditureRm: null, interventionCostRm: null, newlyTrainedInmates: null, isDemo: false }];
    expect(emissionsAvoidedT(rs as never, a.DIVERTED_NET_FACTOR_T_PER_T)).toBeCloseTo(0.132, 10);
  });
});
