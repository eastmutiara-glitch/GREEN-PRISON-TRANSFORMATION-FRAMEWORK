import { z } from "zod";

/**
 * The only shape the AI route accepts: one preset question (or none). Since ticket 17 the figures
 * are aggregated on the server from the shared records, so the browser sends no numbers at all.
 */
export const insightRequestSchema = z
  .object({ question: z.enum(["top-category", "vs-baseline", "priorities"]).nullable() })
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
