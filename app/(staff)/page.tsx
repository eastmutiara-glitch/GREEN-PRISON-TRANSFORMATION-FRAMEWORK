"use client";

import Link from "next/link";
import { BarChart3, Leaf } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { CategoryChart, topCategory } from "@/components/dashboard/category-chart";
import { DashboardHero } from "@/components/dashboard/dashboard-hero";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { InsightPanel } from "@/components/dashboard/insight-panel";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { WasteTrendChart } from "@/components/dashboard/waste-trend-chart";
import { LoadingBlock } from "@/components/loading";
import { BASELINE_DAILY_KG } from "@/lib/assumptions";
import { averageDailyWasteKg, filterByRange, preventionVsBaselineKgPerDay } from "@/lib/calculations";
import { rangeForPreset, type RangePreset } from "@/lib/date-range";
import { fmtDate, fmtNum } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { useStore } from "@/lib/store";
import type { DateRange } from "@/lib/types";

export default function DashboardPage() {
  const { ready, records } = useStore();
  const { t, lang } = useI18n();
  const d = t.dashboard;
  const [preset, setPreset] = useState<RangePreset>("28");
  const [custom, setCustom] = useState<DateRange>({ from: null, to: null });
  const range = useMemo(() => rangeForPreset(preset, records, custom), [preset, records, custom]);
  const inRange = useMemo(() => filterByRange(records, range), [records, range]);

  const periodText = !ready
    ? ""
    : inRange.length
      ? d.period(fmtDate(inRange[0].date, true, lang), fmtDate(inRange[inRange.length - 1].date, true, lang), inRange.length)
      : d.noRecords;
  const header = (
    <DashboardHero title={d.title} description={d.description} showing={ready ? d.showing(periodText) : ""} records={ready ? inRange : []}>
      <DateRangeFilter preset={preset} custom={custom} onPreset={setPreset} onCustom={setCustom} />
    </DashboardHero>
  );
  if (!ready) return (<>{header}<LoadingBlock /></>);

  const avg = averageDailyWasteKg(inRange);
  const prev = preventionVsBaselineKgPerDay(inRange);

  return (
    <>
      {header}
      <KpiCards records={inRange} />
      {inRange.length === 0 ? (
        <Card className="py-10 text-center">
          <CardTitle>{d.emptyTitle}</CardTitle>
          <CardDescription>{d.emptyBody}</CardDescription>
          <Link href="/data-entry" className="font-semibold text-emerald underline">
            {d.goToDataEntry}
          </Link>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card className="rounded-2xl shadow-sm">
              <CardTitle className="flex items-start gap-2 text-xl">
                <BarChart3 aria-hidden className="mt-0.5 size-6 shrink-0 text-emerald" />
                {prev !== null && prev >= 0
                  ? d.belowBaseline(fmtNum(prev), fmtNum(BASELINE_DAILY_KG))
                  : d.aboveBaseline(fmtNum(Math.abs(prev ?? 0)), fmtNum(BASELINE_DAILY_KG))}
              </CardTitle>
              <CardDescription>{d.trendDescription}</CardDescription>
              <WasteTrendChart records={inRange} />
            </Card>
            <Card className="rounded-2xl shadow-sm">
              <CardTitle className="flex items-start gap-2 text-xl">
                <Leaf aria-hidden className="mt-0.5 size-6 shrink-0 text-emerald" />
                {d.largestSource(t.categories[topCategory(inRange).category])}
              </CardTitle>
              <CardDescription>{d.categoryDescription}</CardDescription>
              <CategoryChart records={inRange} />
            </Card>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <Card>
              <CardTitle>{d.preventionTitle}</CardTitle>
              <CardDescription>{d.preventionDescription}</CardDescription>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-canvas p-3">
                  <p className="text-sm text-muted">{d.observedAverage}</p>
                  <p className="font-display text-2xl font-bold whitespace-nowrap">{fmtNum(avg ?? 0)} {t.common.kgPerDay}</p>
                </div>
                <div className="rounded-lg bg-canvas p-3">
                  <p className="text-sm text-muted">{(prev ?? 0) >= 0 ? d.belowBaselineShort : d.aboveBaselineShort}</p>
                  <p className="font-display text-2xl font-bold whitespace-nowrap">{fmtNum(Math.abs(prev ?? 0))} {t.common.kgPerDay}</p>
                </div>
              </div>
              <p className="mt-2 text-[13px] text-muted">
                {d.baselineNote}
              </p>
            </Card>
            <InsightPanel />
          </div>
        </>
      )}
    </>
  );
}
