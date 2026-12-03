import { z } from "zod";

const n = z.number().refine(Number.isFinite, "must be finite").min(-1e9).max(1e9);
const nn = n.nullable();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** The only shape the AI route accepts: aggregated figures, no daily rows, no free text. */
export const metricsSchema = z
  .object({
    periodFrom: date,
    periodTo: date,
    recordCount: z.number().int().min(1).max(5000),
    totalFoodWasteKg: n,
    categoryTotalsKg: z.object({ vegetablePrepKg: n, fishPrepKg: n, riceKg: n, leftoverVegKg: n }).strict(),
    averageDailyWasteKg: n,
    baselineDailyKg: n,
    preventionVsBaselineKgPerDay: n,
    wasteDivertedKg: n,
    recoveryRatePct: nn,
    netCostSavingsRm: nn,
    emissionsAvoidedT: n,
    emissionsFactor: n,
    inmatesTrained: nn,
    firstWeekAvgDailyKg: n,
    lastWeekAvgDailyKg: n,
  })
  .strict();

export const insightRequestSchema = z
  .object({
    question: z.enum(["top-category", "vs-baseline", "priorities"]).nullable(),
    metrics: metricsSchema,
  })
  .strict();

export type InsightRequest = z.infer<typeof insightRequestSchema>;

export const PRESET_QUESTIONS = {
  "top-category": "Which category contributes the most food waste?",
  "vs-baseline": "How has waste changed compared with the baseline?",
  priorities: "What should management prioritise next?",
} as const;

/** JSON schema sent to the model for structured output. Mirrors insightSchema. */
export const INSIGHT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["findings", "recommendations", "limitations"],
  properties: {
    findings: { type: "array", items: { type: "string" } },
    recommendations: { type: "array", items: { type: "string" } },
    limitations: { type: "array", items: { type: "string" } },
  },
} as const;
