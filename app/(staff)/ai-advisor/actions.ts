"use server";
// Insights shared by every signed-in staff member (ticket 17). The rule-based example is built on
// the server from the shared records and saved as the latest insight. Live AI goes through
// POST /api/insights, which also saves its answer.
import { z } from "zod";
import { getDb } from "@/db/client";
import { checkAccess } from "@/lib/auth/staff";
import { getLang } from "@/lib/i18n/server";
import { insightSource } from "@/lib/insight-source";
import { latestInsight, sameAsLatest, saveInsight } from "@/lib/insights-db";
import { ruleBasedInsights } from "@/lib/rule-based-insights";
import type { SavedInsight } from "@/lib/types";

export type InsightResult =
  | { ok: true; insight: SavedInsight | null }
  | { ok: false; error: "signed-out" | "forbidden" | "invalid" | "no-records" | "server" };

const question = z.enum(["top-category", "vs-baseline", "priorities"]).nullable();

function failed(where: string, e: unknown): InsightResult {
  const o = (e ?? {}) as { name?: string; code?: string; cause?: { code?: string } };
  console.error(`[insights ${where}]`, { name: o.name, code: o.cause?.code ?? o.code });
  return { ok: false, error: "server" };
}

/** The newest shared insight. Anyone who may use the AI Advisor may read it. */
export async function latestInsightAction(): Promise<InsightResult> {
  const access = await checkAccess("generateInsights");
  if (!access.ok) return { ok: false, error: access.reason === "signed-out" ? "signed-out" : "forbidden" };
  try {
    return { ok: true, insight: await latestInsight(getDb()) };
  } catch (e) {
    return failed("latest", e);
  }
}

/** Builds the rule-based example from the shared records and saves it as the latest insight. */
export async function exampleInsightAction(rawQuestion: unknown): Promise<InsightResult> {
  const access = await checkAccess("generateInsights");
  if (!access.ok) return { ok: false, error: access.reason === "signed-out" ? "signed-out" : "forbidden" };
  const q = question.safeParse(rawQuestion);
  if (!q.success) return { ok: false, error: "invalid" };
  try {
    const db = getDb();
    const source = await insightSource(db);
    if (!source) return { ok: false, error: "no-records" };
    const lang = await getLang();
    // Asking again with nothing changed returns the saved one instead of adding another row.
    const same = await sameAsLatest(db, { source: "rule-based-example", question: q.data, dataFingerprint: source.dataFingerprint, lang });
    if (same) return { ok: true, insight: same };
    const insight = await saveInsight(
      db,
      {
        ...ruleBasedInsights(source.metrics, q.data, lang),
        source: "rule-based-example",
        question: q.data,
        dataFingerprint: source.dataFingerprint,
        periodFrom: source.metrics.periodFrom,
        periodTo: source.metrics.periodTo,
        lang,
      },
      access.staff.userId,
    );
    return { ok: true, insight };
  } catch (e) {
    return failed("example", e);
  }
}
