import { z } from "zod";
import type { DailyRecord } from "./types";

/** Upper sanity limit for any single kg or RM value. */
export const MAX_VALUE = 100_000;

const messages = {
  nonNegative: "Enter a number of 0 or more.",
  tooLarge: "This looks too large. Please check the value.",
  whole: "Enter a whole number of inmates.",
};

const quantity = z
  .number({ error: messages.nonNegative })
  .refine(Number.isFinite, messages.nonNegative)
  .min(0, messages.nonNegative)
  .max(MAX_VALUE, messages.tooLarge);

/** At most `places` decimal places (the database stores kg to 0.1 and money in whole sen). */
const places = (n: number, places: number) => Math.abs(Math.round(n * 10 ** places) - n * 10 ** places) < 1e-6;

const kg = quantity.refine((n) => places(n, 1), "Use at most one decimal place for kilograms.");
const optionalKg = kg.nullable();
const optionalRm = quantity.refine((n) => places(n, 2), "Use at most two decimal places for ringgit.").nullable();

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.")
  .refine((s) => {
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, "Choose a valid date.");

/** Fields an officer fills in. Shared by the form and storage checks. */
export const recordInputSchema = z
  .object({
    date: isoDate,
    vegetablePrepKg: kg,
    fishPrepKg: kg,
    riceKg: kg,
    leftoverVegKg: kg,
    compostedKg: kg,
    otherFoodRecoveryKg: kg,
    recyclablesKg: optionalKg,
    avoidedExpenditureRm: optionalRm,
    interventionCostRm: optionalRm,
    newlyTrainedInmates: z
      .number({ error: messages.whole })
      .int(messages.whole)
      .min(0, messages.whole)
      .max(MAX_VALUE, messages.tooLarge)
      .nullable(),
  })
  .superRefine((r, ctx) => {
    const total = r.vegetablePrepKg + r.fishPrepKg + r.riceKg + r.leftoverVegKg;
    if (r.compostedKg + r.otherFoodRecoveryKg > total) {
      ctx.addIssue({
        code: "custom",
        path: ["compostedKg"],
        message: "Food recovered cannot be more than food waste generated that day.",
      });
    }
  });

export type RecordInput = z.infer<typeof recordInputSchema>;

export const dailyRecordSchema = z.intersection(
  recordInputSchema,
  z.object({ id: z.string().min(1), isDemo: z.boolean(), updatedAt: z.string() }),
);

export const insightSchema = z.object({
  findings: z.array(z.string().max(600)).min(1).max(6),
  recommendations: z.array(z.string().max(600)).min(1).max(6),
  limitations: z.array(z.string().max(600)).min(1).max(6),
});

export const savedInsightSchema = insightSchema.extend({
  source: z.enum(["live-ai", "rule-based-example"]),
  createdAt: z.string(),
  dataFingerprint: z.string(),
  question: z.enum(["top-category", "vs-baseline", "priorities"]).nullable(),
  periodFrom: z.string().nullable().optional(),
  periodTo: z.string().nullable().optional(),
  lang: z.enum(["en", "ms"]).optional(),
});

export type FieldErrors = Partial<Record<keyof RecordInput, string>>;

/**
 * Validate a record against the schema and against existing records
 * (one record per date; dates not in the future).
 */
export function validateRecord(
  input: unknown,
  existing: DailyRecord[],
  opts: { editingId?: string; today: string },
): { ok: true; value: RecordInput } | { ok: false; errors: FieldErrors } {
  const parsed = recordInputSchema.safeParse(input);
  const errors: FieldErrors = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof RecordInput | undefined;
      if (key && !errors[key]) errors[key] = issue.message;
    }
  }
  const date = (input as { date?: unknown })?.date;
  if (typeof date === "string" && !errors.date) {
    if (date > opts.today) errors.date = "Choose a date that is not in the future.";
    else if (existing.some((r) => r.date === date && r.id !== opts.editingId))
      errors.date = "A record for this date already exists. Edit that record instead.";
  }
  if (!parsed.success || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: parsed.data };
}
