// Turns the bundled demo records into database rows. Pure and tested; no database access here.
import demo from "@/data/demo.json";
import { recordInputSchema } from "@/lib/validation";
import type { NewDailyRecordRow } from "./schema";

/** RM to whole sen. Rejects values with fractions of a sen instead of silently rounding money. */
export function rmToSen(rm: number | null): number | null {
  if (rm === null) return null;
  const sen = Math.round(rm * 100);
  if (Math.abs(sen - rm * 100) > 1e-6) throw new Error(`RM ${rm} has fractions of a sen.`);
  return sen;
}

/** Kilograms must fit numeric(10,1); Postgres would otherwise round them silently. */
function oneDecimal(kg: number, field: string, date: string): number {
  if (Math.abs(Math.round(kg * 10) - kg * 10) > 1e-6) {
    throw new Error(`${date} ${field}: ${kg} kg has more than one decimal place.`);
  }
  return kg;
}

/**
 * Validates each demo record with the same Zod rules as the Data Entry form and maps it to a row.
 * Every row is marked demo. Throws on any invalid record rather than seeding partial data.
 */
export function buildDemoSeedRows(source: unknown = demo): NewDailyRecordRow[] {
  const records = (source as { records?: unknown }).records;
  if (!Array.isArray(records) || records.length === 0) throw new Error("Demo data has no records.");
  const seen = new Set<string>();
  return records.map((raw, i) => {
    if ((raw as { isDemo?: unknown }).isDemo !== true) {
      throw new Error(`Demo record ${i + 1} is not marked isDemo: true.`);
    }
    const parsed = recordInputSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`Demo record ${i + 1} is invalid: ${parsed.error.issues[0]?.message}`);
    }
    const r = parsed.data;
    if (seen.has(r.date)) throw new Error(`Demo data has two records for ${r.date}.`);
    seen.add(r.date);
    const kg = (v: number, f: string) => oneDecimal(v, f, r.date);
    return {
      recordDate: r.date,
      vegetablePrepKg: kg(r.vegetablePrepKg, "vegetablePrepKg"),
      fishPrepKg: kg(r.fishPrepKg, "fishPrepKg"),
      riceKg: kg(r.riceKg, "riceKg"),
      leftoverVegKg: kg(r.leftoverVegKg, "leftoverVegKg"),
      compostedKg: kg(r.compostedKg, "compostedKg"),
      otherFoodRecoveryKg: kg(r.otherFoodRecoveryKg, "otherFoodRecoveryKg"),
      recyclablesKg: r.recyclablesKg === null ? null : kg(r.recyclablesKg, "recyclablesKg"),
      avoidedExpenditureSen: rmToSen(r.avoidedExpenditureRm),
      interventionCostSen: rmToSen(r.interventionCostRm),
      newlyTrainedInmates: r.newlyTrainedInmates,
      isDemo: true,
    };
  });
}
