import { BASELINE_BY_CATEGORY_KG_PER_DAY, BASELINE_DAILY_KG, FOOD_CATEGORIES } from "./assumptions";
import type { DailyRecord, DateRange, FoodCategory } from "./types";

/**
 * All KPI and simulator maths. Pure functions, full precision.
 * Round only for display (lib/format.ts). A null result means "not available".
 */

export function totalFoodWasteKg(r: DailyRecord): number {
  return r.vegetablePrepKg + r.fishPrepKg + r.riceKg + r.leftoverVegKg;
}

export function divertedKg(r: DailyRecord): number {
  return r.compostedKg + r.otherFoodRecoveryKg;
}

export function filterByRange(records: DailyRecord[], range: DateRange): DailyRecord[] {
  return records
    .filter((r) => (!range.from || r.date >= range.from) && (!range.to || r.date <= range.to))
    .sort((a, b) => a.date.localeCompare(b.date));
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Sum of food waste composted + other verified recovery. null if no records. */
export function wasteDivertedKg(rs: DailyRecord[]): number | null {
  return rs.length ? sum(rs.map(divertedKg)) : null;
}

export function totalGeneratedKg(rs: DailyRecord[]): number | null {
  return rs.length ? sum(rs.map(totalFoodWasteKg)) : null;
}

/** Diverted / generated x 100. null (N/A) if the denominator is zero. */
export function recoveryRatePct(rs: DailyRecord[]): number | null {
  const total = totalGeneratedKg(rs);
  const diverted = wasteDivertedKg(rs);
  if (total === null || diverted === null || total === 0) return null;
  return (diverted / total) * 100;
}

export type NetSavings =
  | { status: "ok"; valueRm: number }
  | { status: "no-data" }
  | { status: "incomplete"; missingDays: number };

/**
 * Documented avoided expenditure minus incremental intervention costs.
 * Incomplete if any record in range lacks either value. Negative = net cost.
 */
export function netCostSavings(rs: DailyRecord[]): NetSavings {
  if (!rs.length) return { status: "no-data" };
  const missing = rs.filter((r) => r.avoidedExpenditureRm === null || r.interventionCostRm === null);
  if (missing.length) return { status: "incomplete", missingDays: missing.length };
  return {
    status: "ok",
    valueRm: sum(rs.map((r) => (r.avoidedExpenditureRm as number) - (r.interventionCostRm as number))),
  };
}

/** Sum of food waste composted. null if no records. */
export function compostedKg(rs: DailyRecord[]): number | null {
  return rs.length ? sum(rs.map((r) => r.compostedKg)) : null;
}

/**
 * Estimate: composted tonnes x the factor passed in (the dashboard uses the 0.66 net factor,
 * which is for composting only). Other verified recovery, such as fish waste sent to a collector,
 * is not counted: its process and transport emissions are not known (SOP-03).
 */
export function emissionsAvoidedT(rs: DailyRecord[], factorTPerT: number): number | null {
  const c = compostedKg(rs);
  return c === null ? null : (c / 1000) * factorTPerT;
}

/** Sum of newly trained inmates. null if no record in range has a value. */
export function inmatesTrained(rs: DailyRecord[]): number | null {
  const vals = rs.map((r) => r.newlyTrainedInmates).filter((v): v is number => v !== null);
  return vals.length ? sum(vals) : null;
}

export function recyclablesKg(rs: DailyRecord[]): number | null {
  const vals = rs.map((r) => r.recyclablesKg).filter((v): v is number => v !== null);
  return vals.length ? sum(vals) : null;
}

export function averageDailyWasteKg(rs: DailyRecord[]): number | null {
  const total = totalGeneratedKg(rs);
  return total === null ? null : total / rs.length;
}

/** Prevention vs the preliminary baseline. Tracked separately from diversion. */
export function preventionVsBaselineKgPerDay(
  rs: DailyRecord[],
  baselineKg: number = BASELINE_DAILY_KG,
): number | null {
  const avg = averageDailyWasteKg(rs);
  return avg === null ? null : baselineKg - avg;
}

export function categoryTotalsKg(rs: DailyRecord[]): Record<FoodCategory, number> {
  const out = {} as Record<FoodCategory, number>;
  for (const c of FOOD_CATEGORIES) out[c] = sum(rs.map((r) => r[c]));
  return out;
}

export interface SimulatorInputs {
  targetPct: number | null;
  baselineDailyKg: number | null;
  operatingDays: number | null;
  avoidableCostPerKgRm: number | null;
  emissionsFactor: number | null;
}

export interface SimulatorResult {
  dailyPreventedKg: number;
  remainingDailyKg: number;
  periodPreventedKg: number;
  /** null until an avoidable cost per kg is entered. */
  grossSavingsRm: number | null;
  /** null until an emissions factor is entered. */
  emissionsAvoidedT: number | null;
}

const valid = (v: number | null): v is number => v !== null && Number.isFinite(v) && v >= 0;

/** Simulator formulas from brief section 4. null if a required input is missing or invalid. */
export function simulate(i: SimulatorInputs): SimulatorResult | null {
  if (
    !valid(i.targetPct) ||
    i.targetPct > 100 ||
    !valid(i.baselineDailyKg) ||
    !valid(i.operatingDays) ||
    !Number.isInteger(i.operatingDays)
  )
    return null;
  const dailyPreventedKg = (i.baselineDailyKg * i.targetPct) / 100;
  const periodPreventedKg = dailyPreventedKg * i.operatingDays;
  return {
    dailyPreventedKg,
    remainingDailyKg: i.baselineDailyKg - dailyPreventedKg,
    periodPreventedKg,
    grossSavingsRm: valid(i.avoidableCostPerKgRm) ? periodPreventedKg * i.avoidableCostPerKgRm : null,
    emissionsAvoidedT: valid(i.emissionsFactor) ? (periodPreventedKg / 1000) * i.emissionsFactor : null,
  };
}

export interface InmateWasteEstimate {
  dailyKg: number;
  /** 30 days. */
  monthlyKg: number;
  /** 365 days. */
  yearlyKg: number;
  /** Daily kg split by the preliminary baseline shares (300 / 240 / 160 / 60 of 760). */
  byCategoryKg: Record<FoodCategory, number>;
}

/**
 * Potential food waste = inmates x grams per inmate per day. A straight-line estimate, not a
 * forecast learned from records. null if an input is missing or invalid.
 */
export function estimateWasteFromInmates(
  inmates: number | null,
  gramsPerInmatePerDay: number | null,
): InmateWasteEstimate | null {
  if (!valid(inmates) || !Number.isInteger(inmates) || !valid(gramsPerInmatePerDay)) return null;
  const dailyKg = (inmates * gramsPerInmatePerDay) / 1000;
  const byCategoryKg = {} as Record<FoodCategory, number>;
  for (const c of FOOD_CATEGORIES) byCategoryKg[c] = (dailyKg * BASELINE_BY_CATEGORY_KG_PER_DAY[c]) / BASELINE_DAILY_KG;
  return { dailyKg, monthlyKg: dailyKg * 30, yearlyKg: dailyKg * 365, byCategoryKg };
}

/** Aggregated, non-identifying figures sent to the AI route. No daily rows. */
export interface AggregatedMetrics {
  periodFrom: string;
  periodTo: string;
  recordCount: number;
  totalFoodWasteKg: number;
  categoryTotalsKg: Record<FoodCategory, number>;
  averageDailyWasteKg: number;
  baselineDailyKg: number;
  preventionVsBaselineKgPerDay: number;
  wasteDivertedKg: number;
  recoveryRatePct: number | null;
  netCostSavingsRm: number | null;
  emissionsAvoidedT: number;
  emissionsFactor: number;
  inmatesTrained: number | null;
  firstWeekAvgDailyKg: number;
  lastWeekAvgDailyKg: number;
}

export function aggregateForAI(rs: DailyRecord[], emissionsFactor: number): AggregatedMetrics | null {
  if (!rs.length) return null;
  const sorted = [...rs].sort((a, b) => a.date.localeCompare(b.date));
  const avg = (xs: DailyRecord[]) => sum(xs.map(totalFoodWasteKg)) / xs.length;
  const net = netCostSavings(sorted);
  return {
    periodFrom: sorted[0].date,
    periodTo: sorted[sorted.length - 1].date,
    recordCount: sorted.length,
    totalFoodWasteKg: totalGeneratedKg(sorted) as number,
    categoryTotalsKg: categoryTotalsKg(sorted),
    averageDailyWasteKg: averageDailyWasteKg(sorted) as number,
    baselineDailyKg: BASELINE_DAILY_KG,
    preventionVsBaselineKgPerDay: preventionVsBaselineKgPerDay(sorted) as number,
    wasteDivertedKg: wasteDivertedKg(sorted) as number,
    recoveryRatePct: recoveryRatePct(sorted),
    netCostSavingsRm: net.status === "ok" ? net.valueRm : null,
    emissionsAvoidedT: emissionsAvoidedT(sorted, emissionsFactor) as number,
    emissionsFactor,
    inmatesTrained: inmatesTrained(sorted),
    firstWeekAvgDailyKg: avg(sorted.slice(0, 7)),
    lastWeekAvgDailyKg: avg(sorted.slice(-7)),
  };
}
