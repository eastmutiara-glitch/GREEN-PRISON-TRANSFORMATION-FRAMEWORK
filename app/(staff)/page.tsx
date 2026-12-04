"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { CategoryChart, topCategory } from "@/components/dashboard/category-chart";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { InsightPanel } from "@/components/dashboard/insight-panel";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { WasteTrendChart } from "@/components/dashboard/waste-trend-chart";
import { LoadingBlock } from "@/components/loading";
import { BASELINE_DAILY_KG, BASELINE_LABEL } from "@/lib/assumptions";
import { averageDailyWasteKg, filterByRange, preventionVsBaselineKgPerDay } from "@/lib/calculations";
import { rangeForPreset, type RangePreset } from "@/lib/date-range";
import { fmtDate, fmtNum } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { DateRange } from "@/lib/types";

export default function DashboardPage() {
  const { ready, records } = useStore();
  const [preset, setPreset] = useState<RangePreset>("28");
  const [custom, setCustom] = useState<DateRange>({ from: null, to: null });
  const range = useMemo(() => rangeForPreset(preset, records, custom), [preset, records, custom]);
  const inRange = useMemo(() => filterByRange(records, range), [records, range]);

  const header = (
    <PageHeader title="Sustainability performance" description="Jabatan Penjara Malaysia · Food waste recovery and green skills">
      <DateRangeFilter preset={preset} custom={custom} onPreset={setPreset} onCustom={setCustom} />
    </PageHeader>
  );
  if (!ready) return (<>{header}<LoadingBlock /></>);

  const avg = averageDailyWasteKg(inRange);
  const prev = preventionVsBaselineKgPerDay(inRange);
  const periodText = inRange.length
    ? `${fmtDate(inRange[0].date)} to ${fmtDate(inRange[inRange.length - 1].date)} · ${inRange.length} recorded day${inRange.length === 1 ? "" : "s"}`
    : "No records";

  return (
    <>
      {header}
      <p className="-mt-2 mb-3 text-sm text-muted">Showing {periodText}</p>
      <KpiCards records={inRange} />
      {inRange.length === 0 ? (
        <Card className="py-10 text-center">
          <CardTitle>No records in this date range</CardTitle>
          <CardDescription>Choose another range, or add a record for these dates.</CardDescription>
          <Link href="/data-entry" className="font-semibold text-emerald underline">
            Go to Data Entry
          </Link>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card>
              <CardTitle>
                {prev !== null && prev >= 0
                  ? `Daily food waste averaged ${fmtNum(prev)} kg below the ${BASELINE_DAILY_KG} kg baseline`
                  : `Daily food waste averaged ${fmtNum(Math.abs(prev ?? 0))} kg above the ${BASELINE_DAILY_KG} kg baseline`}
              </CardTitle>
              <CardDescription>Total food waste per day (kg). Dashed line: {BASELINE_LABEL.toLowerCase()}.</CardDescription>
              <WasteTrendChart records={inRange} />
            </Card>
            <Card>
              <CardTitle>{topCategory(inRange).label} is the largest source</CardTitle>
              <CardDescription>Food waste by category, kg over the selected range</CardDescription>
              <CategoryChart records={inRange} />
            </Card>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <Card>
              <CardTitle>Prevention vs baseline</CardTitle>
              <CardDescription>Tracked separately from diversion, so no kilogram is counted twice.</CardDescription>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-canvas p-3">
                  <p className="text-sm text-muted">Observed average</p>
                  <p className="font-display text-2xl font-bold whitespace-nowrap">{fmtNum(avg ?? 0)} kg/day</p>
                </div>
                <div className="rounded-lg bg-canvas p-3">
                  <p className="text-sm text-muted">{(prev ?? 0) >= 0 ? "Below baseline" : "Above baseline"}</p>
                  <p className="font-display text-2xl font-bold whitespace-nowrap">{fmtNum(Math.abs(prev ?? 0))} kg/day</p>
                </div>
              </div>
              <p className="mt-2 text-[13px] text-muted">
                The baseline is preliminary and is not a validated counterfactual. Compare similar operating conditions where possible.
              </p>
            </Card>
            <InsightPanel />
          </div>
        </>
      )}
    </>
  );
}
