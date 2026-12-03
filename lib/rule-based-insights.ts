import { CATEGORY_LABELS, FOOD_CATEGORIES } from "./assumptions";
import type { AggregatedMetrics } from "./calculations";
import { fmtNum } from "./format";
import type { Insight, PresetQuestionId } from "./types";

/**
 * Offline example built from fixed rules, not by an AI model.
 * Always shown with the label "Rule-based example · not AI".
 */
export function ruleBasedInsights(m: AggregatedMetrics, question: PresetQuestionId | null): Insight {
  const top = FOOD_CATEGORIES.reduce((a, c) => (m.categoryTotalsKg[c] > m.categoryTotalsKg[a] ? c : a), FOOD_CATEGORIES[0]);
  const topShare = m.totalFoodWasteKg ? (m.categoryTotalsKg[top] / m.totalFoodWasteKg) * 100 : 0;
  const diff = m.preventionVsBaselineKgPerDay;
  const trend = m.lastWeekAvgDailyKg - m.firstWeekAvgDailyKg;

  const findings = [
    `${CATEGORY_LABELS[top]} is the largest category, about ${fmtNum(topShare)}% of recorded food waste.`,
    `Average daily food waste is ${fmtNum(m.averageDailyWasteKg)} kg, ${fmtNum(Math.abs(diff))} kg ${diff >= 0 ? "below" : "above"} the preliminary ${fmtNum(m.baselineDailyKg)} kg baseline.`,
    m.recoveryRatePct === null
      ? "A recovery rate cannot be calculated because no food waste was recorded."
      : `The recovery rate for the period is ${fmtNum(m.recoveryRatePct, 1)}%.`,
  ];
  if (m.recordCount >= 14)
    findings.push(
      `The last week averaged ${fmtNum(Math.abs(trend))} kg/day ${trend <= 0 ? "less" : "more"} than the first week.`,
    );

  const recs: Record<string, string> = {
    vegetablePrepKg: "Review vegetable trimming and preparation steps with kitchen staff.",
    fishPrepKg: "Check fish preparation yields and whether by-products can be recovered.",
    riceKg: "Compare rice cooking quantities with the daily headcount.",
    leftoverVegKg: "Check serving portions of vegetables against what is eaten, without cutting required nutrition.",
  };
  const recommendations = [recs[top]];
  if ((m.recoveryRatePct ?? 0) < 50) recommendations.push("Confirm the composting site can take more food waste before raising recovery targets.");
  if (m.netCostSavingsRm === null) recommendations.push("Record avoided expenditure and intervention costs for every day so net savings can be calculated.");
  if (question === "priorities" || recommendations.length < 3)
    recommendations.push("Keep recording daily data for at least another month before setting new targets.");

  return {
    findings,
    recommendations,
    limitations: [
      "This example is produced by fixed rules, not by an AI model.",
      "The data is synthetic demonstration data, not actual Kajang Prison results.",
      "The 760 kg/day baseline is preliminary and not validated.",
      `Emissions use an illustrative, unvalidated factor of ${m.emissionsFactor} tCO2e per tonne.`,
      "All recommendations need officer review for food safety and security.",
    ],
  };
}
