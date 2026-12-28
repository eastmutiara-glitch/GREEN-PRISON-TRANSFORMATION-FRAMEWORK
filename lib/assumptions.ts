import type { FoodCategory } from "./types";

/**
 * Preliminary Kajang baseline from the capstone discussion (brief section 5).
 * Subject to validation. Not a validated counterfactual.
 */
export const BASELINE_BY_CATEGORY_KG_PER_DAY: Record<FoodCategory, number> = {
  vegetablePrepKg: 300,
  fishPrepKg: 240,
  riceKg: 160,
  leftoverVegKg: 60,
};

export const BASELINE_DAILY_KG = 760;

/** Approximate Kajang inmate count reported by officials. Preliminary, not an official census figure. */
export const BASELINE_INMATES = 8000;

/** Derived: 760 kg / about 8,000 inmates = 95 g. As preliminary as both inputs; not measured. */
export const WASTE_G_PER_INMATE_PER_DAY = (BASELINE_DAILY_KG * 1000) / BASELINE_INMATES;

export const BASELINE_LABEL =
  "Preliminary baseline from the capstone discussion, subject to validation";

/**
 * Emissions factors (owner-approved 5 Dec 2026), from Malaysia's first Biennial Transparency
 * Report (BTR1) to the UNFCCC: IPCC Tier 1 defaults, methane GWP 28 (composting N2O at GWP 265). Estimates only: the landfill
 * site type is not known, so the landfill factor could be anywhere from 0.56 to 1.40 tCO2e/t.
 *
 * - LANDFILL: methane avoided per tonne of food waste kept out of landfill (gross). Simulator
 *   default, because prevented waste never reaches landfill or a compost heap.
 * - DIVERTED_NET: landfill factor minus the emissions of composting it instead. Dashboard KPI and
 *   AI metrics. Applied to composted waste only; other recovery (for example fish waste sent to a
 *   collector, SOP-03) is not counted, because its emissions are not known.
 */
export const LANDFILL_FACTOR_T_PER_T = 0.84;
export const DIVERTED_NET_FACTOR_T_PER_T = 0.66;
export const LANDFILL_FACTOR_RANGE_T_PER_T = [0.56, 1.4] as const;

export const CATEGORY_LABELS: Record<FoodCategory, string> = {
  vegetablePrepKg: "Vegetable preparation",
  fishPrepKg: "Fish preparation",
  riceKg: "Rice",
  leftoverVegKg: "Leftover vegetables",
};

export const FOOD_CATEGORIES: FoodCategory[] = [
  "vegetablePrepKg",
  "fishPrepKg",
  "riceKg",
  "leftoverVegKg",
];

export const SIMULATOR_DEFAULTS = {
  targetPct: 30,
  baselineDailyKg: BASELINE_DAILY_KG,
  operatingDays: 365,
  avoidableCostPerKgRm: null as number | null,
  emissionsFactor: LANDFILL_FACTOR_T_PER_T,
};
