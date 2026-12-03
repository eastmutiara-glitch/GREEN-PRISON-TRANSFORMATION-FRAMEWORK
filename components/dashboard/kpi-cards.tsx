import {
  emissionsAvoidedT,
  inmatesTrained,
  netCostSavings,
  recoveryRatePct,
  totalGeneratedKg,
  wasteDivertedKg,
} from "@/lib/calculations";
import { DEFAULT_EMISSIONS_FACTOR_T_PER_T } from "@/lib/assumptions";
import { fmtNum, fmtRm } from "@/lib/format";
import type { DailyRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

function Kpi({
  tone,
  title,
  value,
  unit,
  note,
  tag,
  how,
}: {
  tone: string;
  title: string;
  value: string | null;
  unit?: string;
  note: string;
  tag?: string;
  how: string;
}) {
  return (
    <div className={cn("rounded-xl p-4 text-white", tone)}>
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <p className="mt-1 font-display text-[32px] font-bold leading-none whitespace-nowrap">
        {value ?? <span className="text-2xl">N/A</span>}
        {value && unit && <span className="ml-1 text-lg font-semibold">{unit}</span>}
      </p>
      <p className="mt-2 text-[13px] opacity-95">{note}</p>
      {tag && <span className="mt-2 inline-block rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold">{tag}</span>}
      <details className="mt-2 text-[13px]">
        <summary className="cursor-pointer opacity-90 underline-offset-2 hover:underline">How is this calculated?</summary>
        <p className="mt-1 opacity-95">{how}</p>
      </details>
    </div>
  );
}

export function KpiCards({ records }: { records: DailyRecord[] }) {
  const empty = records.length === 0;
  const diverted = wasteDivertedKg(records);
  const total = totalGeneratedKg(records);
  const rate = recoveryRatePct(records);
  const net = netCostSavings(records);
  const em = emissionsAvoidedT(records, DEFAULT_EMISSIONS_FACTOR_T_PER_T);
  const trained = inmatesTrained(records);
  const noData = "No records in this range";
  const demoCount = records.filter((r) => r.isDemo).length;

  return (
    <>
    {demoCount > 0 && (
      <p className="mb-2 text-sm text-gold-dark">
        <span className="rounded-full bg-gold-light px-2 py-0.5 font-semibold">Demo data</span>{" "}
        {demoCount === records.length
          ? "All figures below come from synthetic demonstration records."
          : `${demoCount} of ${records.length} records in this range are synthetic demonstration records.`}
      </p>
    )}
    <div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
      <Kpi
        tone="bg-emerald"
        title="Waste diverted"
        value={diverted === null ? null : fmtNum(diverted)}
        unit="kg"
        note={empty ? noData : "Composted + other verified food recovery"}
        how="Sum of food waste composted and other verified food waste recovery in the selected range."
      />
      <Kpi
        tone="bg-ocean"
        title="Resource recovery rate"
        value={rate === null ? null : fmtNum(rate, 1)}
        unit="%"
        note={rate === null ? (empty ? noData : "No food waste generated, so no rate") : `of ${fmtNum(total ?? 0)} kg food waste generated`}
        how="Food waste diverted ÷ total food waste generated × 100. Shown as N/A when nothing was generated."
      />
      <Kpi
        tone="bg-amber"
        title="Net cost savings"
        value={net.status === "ok" ? fmtRm(net.valueRm) : null}
        note={
          net.status === "no-data"
            ? noData
            : net.status === "incomplete"
              ? `Incomplete financial inputs on ${net.missingDays} day${net.missingDays === 1 ? "" : "s"}`
              : net.valueRm < 0
                ? "Net cost: intervention costs exceed avoided spend"
                : "Documented avoided spend − intervention costs"
        }
        how="Documented avoided expenditure minus incremental intervention costs. N/A if any day in range is missing either value. A negative result is a net cost."
      />
      <Kpi
        tone="bg-forest"
        title="Est. emissions avoided"
        value={em === null ? null : fmtNum(em, 1)}
        unit="tCO2e"
        note={empty ? noData : `Gross landfill estimate at ${DEFAULT_EMISSIONS_FACTOR_T_PER_T} tCO2e/t`}
        tag="Assumption, unvalidated"
        how="Food waste diverted in tonnes × an illustrative, unvalidated landfill emissions factor. Not verified net emissions avoided."
      />
      <Kpi
        tone="bg-navy-2"
        title="Inmates trained"
        value={trained === null ? null : fmtNum(trained)}
        note={trained === null ? (empty ? noData : "No training counts recorded") : "Newly trained, counted once (aggregate)"}
        how="Sum of newly trained inmates recorded in the range. Officers make sure each person is counted once in the pilot."
      />
    </div>
    </>
  );
}
