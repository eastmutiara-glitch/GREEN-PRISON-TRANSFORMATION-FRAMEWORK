import { FOOD_CATEGORIES } from "./assumptions";
import type { AggregatedMetrics } from "./calculations";
import { fmtNum } from "./format";
import type { Lang } from "./i18n/config";
import { messages } from "./i18n/messages";
import type { Insight, PresetQuestionId } from "./types";

/**
 * Offline example built from fixed rules, not by an AI model.
 * Always shown with the label "Rule-based example · not AI".
 * The wording comes from lib/i18n/messages.ts, in English or Bahasa Malaysia.
 */
export function ruleBasedInsights(m: AggregatedMetrics, question: PresetQuestionId | null, lang: Lang = "en"): Insight {
  const t = messages(lang);
  const w = t.insights;
  const top = FOOD_CATEGORIES.reduce((a, c) => (m.categoryTotalsKg[c] > m.categoryTotalsKg[a] ? c : a), FOOD_CATEGORIES[0]);
  const topShare = m.totalFoodWasteKg ? (m.categoryTotalsKg[top] / m.totalFoodWasteKg) * 100 : 0;
  const diff = m.preventionVsBaselineKgPerDay;
  const trend = m.lastWeekAvgDailyKg - m.firstWeekAvgDailyKg;

  const findings = [
    w.largest(t.categories[top], fmtNum(topShare)),
    w.average(fmtNum(m.averageDailyWasteKg), fmtNum(Math.abs(diff)), diff >= 0, fmtNum(m.baselineDailyKg)),
    m.recoveryRatePct === null ? w.noRate : w.rate(fmtNum(m.recoveryRatePct, 1)),
  ];
  if (m.recordCount >= 14) findings.push(w.trend(fmtNum(Math.abs(trend)), trend <= 0));

  const recommendations = [w.recs[top]];
  if ((m.recoveryRatePct ?? 0) < 50) recommendations.push(w.recCompost);
  if (m.netCostSavingsRm === null) recommendations.push(w.recFinance);
  if (question === "priorities" || recommendations.length < 3) recommendations.push(w.recKeepRecording);

  return {
    findings,
    recommendations,
    limitations: [w.limRules, w.limDemo, w.limBaseline, w.limFactor(m.emissionsFactor), w.limReview],
  };
}
