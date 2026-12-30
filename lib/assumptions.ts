import type { FoodCategory } from "./types";

/**
 * The rate comes from one day at Kajang, 18 Sept 2026, with 6,000 inmates. PRELIMINARY ESTIMATE.
 * Only leftover rice and vegetables were weighed (201 kg, lunch and dinner).
 * The rest is food prepared that day x an assumed waste share; none of it was weighed.
 * The fruit figure is set so that the total matches the owner's 126.7 g per inmate. It is
 * not a sourced average.
 */
export const RATE_DAY_INMATES = 6000;

export type BaselineItem = "leftoverRice" | "leftoverVeg" | "vegetablePrep" | "chickenPrep" | "fishPrep" | "fruit";

/** kg on the rate day, for 6,000 inmates. Used only as shares of the total. */
export const RATE_DAY_ITEMS: { item: BaselineItem; kg: number; weighed: boolean }[] = [
  { item: "leftoverRice", kg: 149, weighed: true }, // 94 lunch + 55 dinner
  { item: "leftoverVeg", kg: 52, weighed: true }, // 25 lunch + 27 dinner
  { item: "vegetablePrep", kg: 300, weighed: false }, // 15% of 2,000 kg
  { item: "chickenPrep", kg: 78, weighed: false }, // 13% of 600 kg
  { item: "fishPrep", kg: 60, weighed: false }, // 10% of 600 kg
  { item: "fruit", kg: 121, weighed: false }, // about 6.7% of 1,800 kg
];

export const RATE_DAY_TOTAL_KG = 760;

/** 760 kg / 6,000 inmates, rounded to 0.1 g. */
export const WASTE_G_PER_INMATE_PER_DAY = 126.7;

/** The weighed part only: 201 kg / 6,000 inmates. */
export const WEIGHED_G_PER_INMATE_PER_DAY = 33.5;

/** Kajang muster on 28 Dec 2026. */
export const BASELINE_INMATES = 8312;

/** Baseline: 126.7 g x 8,312 inmates = 1,053 kg a day. A projection of the rate, not a new weighing. */
export const BASELINE_DAILY_KG = 1053;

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
