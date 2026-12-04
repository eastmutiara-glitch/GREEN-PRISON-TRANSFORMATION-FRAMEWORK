/** A calendar date as "YYYY-MM-DD". One record per date. */
export type ISODate = string;

export interface DailyRecord {
  id: string;
  date: ISODate;
  /** Food waste generated, kg (required, >= 0). */
  vegetablePrepKg: number;
  fishPrepKg: number;
  riceKg: number;
  leftoverVegKg: number;
  /** Food waste composted, kg. */
  compostedKg: number;
  /** Other verified food waste recovery, kg. */
  otherFoodRecoveryKg: number;
  /** Non-food recyclables, kg. Reported separately; not part of food recovery. */
  recyclablesKg: number | null;
  /** Documented avoided expenditure, RM. null = not documented. */
  avoidedExpenditureRm: number | null;
  /** Incremental intervention costs, RM. null = not recorded. */
  interventionCostRm: number | null;
  /** Newly trained inmates (aggregate count, whole number). null = not recorded. */
  newlyTrainedInmates: number | null;
  /** true for synthetic demonstration data. */
  isDemo: boolean;
  updatedAt: string;
}

export type PresetQuestionId = "top-category" | "vs-baseline" | "priorities";

export interface Insight {
  findings: string[];
  recommendations: string[];
  limitations: string[];
}

export interface SavedInsight extends Insight {
  source: "live-ai" | "rule-based-example";
  createdAt: string;
  dataFingerprint: string;
  question: PresetQuestionId | null;
  /** Period of the records the insight was based on. */
  periodFrom?: string | null;
  periodTo?: string | null;
  /** Interface language the insight was written in. Missing on older saved insights (English). */
  lang?: "en" | "ms";
}

export interface StoredState {
  schemaVersion: 1;
  records: DailyRecord[];
  lastInsight: SavedInsight | null;
}

export type FoodCategory = "vegetablePrepKg" | "fishPrepKg" | "riceKg" | "leftoverVegKg";

export interface DateRange {
  from: ISODate | null;
  to: ISODate | null;
}
