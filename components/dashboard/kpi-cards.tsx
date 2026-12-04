"use client";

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
import { useI18n } from "@/lib/i18n/client";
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
  const { t } = useI18n();
  return (
    <div className={cn("rounded-xl p-4 text-white", tone)}>
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <p className="mt-1 font-display text-[32px] font-bold leading-none whitespace-nowrap">
        {value ?? <span className="text-2xl">{t.kpi.na}</span>}
        {value && unit && <span className="ml-1 text-lg font-semibold">{unit}</span>}
      </p>
      <p className="mt-2 text-[13px] opacity-95">{note}</p>
      {tag && <span className="mt-2 inline-block rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold">{tag}</span>}
      <details className="mt-2 text-[13px]">
        <summary className="cursor-pointer opacity-90 underline-offset-2 hover:underline">{t.kpi.howCalculated}</summary>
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
  const { t } = useI18n();
  const k = t.kpi;
  const noData = k.noData;
  const demoCount = records.filter((r) => r.isDemo).length;

  return (
    <>
    {demoCount > 0 && (
      <p className="mb-2 text-sm text-gold-dark">
        <span className="rounded-full bg-gold-light px-2 py-0.5 font-semibold">{t.demo.dataTag}</span>{" "}
        {demoCount === records.length ? t.demo.allDemo : t.demo.someDemo(demoCount, records.length)}
      </p>
    )}
    <div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
      <Kpi
        tone="bg-emerald"
        title={k.divertedTitle}
        value={diverted === null ? null : fmtNum(diverted)}
        unit="kg"
        note={empty ? noData : k.divertedNote}
        how={k.divertedHow}
      />
      <Kpi
        tone="bg-ocean"
        title={k.rateTitle}
        value={rate === null ? null : fmtNum(rate, 1)}
        unit="%"
        note={rate === null ? (empty ? noData : k.rateNoWaste) : k.rateOf(fmtNum(total ?? 0))}
        how={k.rateHow}
      />
      <Kpi
        tone="bg-amber"
        title={k.savingsTitle}
        value={net.status === "ok" ? fmtRm(net.valueRm) : null}
        note={
          net.status === "no-data"
            ? noData
            : net.status === "incomplete"
              ? k.savingsIncomplete(net.missingDays)
              : net.valueRm < 0
                ? k.savingsNegative
                : k.savingsNote
        }
        how={k.savingsHow}
      />
      <Kpi
        tone="bg-forest"
        title={k.emissionsTitle}
        value={em === null ? null : fmtNum(em, 1)}
        unit="tCO2e"
        note={empty ? noData : k.emissionsNote(DEFAULT_EMISSIONS_FACTOR_T_PER_T)}
        tag={k.emissionsTag}
        how={k.emissionsHow}
      />
      <Kpi
        tone="bg-navy-2"
        title={k.trainedTitle}
        value={trained === null ? null : fmtNum(trained)}
        note={trained === null ? (empty ? noData : k.trainedNone) : k.trainedNote}
        how={k.trainedHow}
      />
    </div>
    </>
  );
}
