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

export const BASELINE_LABEL =
  "Preliminary baseline from the capstone discussion, subject to validation";

/**
 * ASSUMPTION: illustrative, unvalidated landfill emissions factor (brief section 5).
 * Replace with a cited factor before any real reporting.
 */
export const DEFAULT_EMISSIONS_FACTOR_T_PER_T = 1.2;

export const EMISSIONS_FACTOR_LABEL =
  "Illustrative, unvalidated assumption (1.2 tCO2e per tonne). Replace with a cited factor.";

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
  emissionsFactor: DEFAULT_EMISSIONS_FACTOR_T_PER_T,
};
