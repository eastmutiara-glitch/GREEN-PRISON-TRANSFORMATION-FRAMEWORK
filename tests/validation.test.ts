import { describe, expect, it } from "vitest";
import { validateRecord } from "@/lib/validation";
import demo from "@/data/demo.json";
import { storedStateSchema } from "@/lib/validation";

const good = {
  date: "2026-11-29",
  vegetablePrepKg: 262, fishPrepKg: 208, riceKg: 139, leftoverVegKg: 51,
  compostedKg: 251, otherFoodRecoveryKg: 19, recyclablesKg: 48,
  avoidedExpenditureRm: 230, interventionCostRm: 104, newlyTrainedInmates: 0,
};
const opts = { today: "2026-12-03" };

describe("record validation", () => {
  it("accepts a valid record", () => {
    expect(validateRecord(good, [], opts).ok).toBe(true);
  });
  it("rejects negative and non-finite quantities", () => {
    const r = validateRecord({ ...good, riceKg: -5, fishPrepKg: Infinity }, [], opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.riceKg).toMatch(/0 or more/);
      expect(r.errors.fishPrepKg).toBeDefined();
    }
  });
  it("rejects recovery above food waste generated", () => {
    const r = validateRecord({ ...good, compostedKg: 700 }, [], opts);
    expect(!r.ok && r.errors.compostedKg).toMatch(/cannot be more/);
  });
  it("rejects duplicate dates but allows editing the same record", () => {
    const existing = [{ ...good, id: "a", isDemo: false, updatedAt: "" }];
    const dup = validateRecord(good, existing, opts);
    expect(!dup.ok && dup.errors.date).toMatch(/already exists/);
    expect(validateRecord(good, existing, { ...opts, editingId: "a" }).ok).toBe(true);
  });
  it("rejects future dates and impossible dates", () => {
    expect(validateRecord({ ...good, date: "2026-12-04" }, [], opts).ok).toBe(false);
    expect(validateRecord({ ...good, date: "2026-02-30" }, [], opts).ok).toBe(false);
  });
  it("requires whole numbers for training", () => {
    const r = validateRecord({ ...good, newlyTrainedInmates: 2.5 }, [], opts);
    expect(!r.ok && r.errors.newlyTrainedInmates).toMatch(/whole number/);
  });
  it("allows optional values to be missing (null), not zero", () => {
    expect(validateRecord({ ...good, avoidedExpenditureRm: null, newlyTrainedInmates: null }, [], opts).ok).toBe(true);
  });
});

describe("demo dataset", () => {
  it("is valid, 28 days, all marked demo", () => {
    const parsed = storedStateSchema.safeParse({ schemaVersion: 1, records: demo.records, lastInsight: null });
    expect(parsed.success).toBe(true);
    expect(demo.records).toHaveLength(28);
    expect(demo.records.every((r) => r.isDemo)).toBe(true);
    expect(new Set(demo.records.map((r) => r.date)).size).toBe(28);
  });
});
