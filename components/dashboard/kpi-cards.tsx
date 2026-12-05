"use client";

import {
  emissionsAvoidedT,
  inmatesTrained,
  netCostSavings,
  recoveryRatePct,
  totalGeneratedKg,
  wasteDivertedKg,
} from "@/lib/calculations";
import { Cloud, Coins, Leaf, Recycle, Users, type LucideIcon } from "lucide-react";
import { KpiArt, type KpiArtKind } from "@/components/dashboard/kpi-art";
import { DIVERTED_NET_FACTOR_T_PER_T } from "@/lib/assumptions";
import { fmtNum, fmtRm } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { DailyRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

function Kpi({
  tone,
  icon: Icon,
  art,
  title,
  value,
  unit,
  note,
  tag,
  how,
}: {
  tone: string;
  icon: LucideIcon;
  art: KpiArtKind;
  title: string;
  value: string | null;
  unit?: string;
  note: string;
  tag?: string;
  how: string;
}) {
  const { t } = useI18n();
  return (
    // The bottom strip (pb-32) is reserved for the illustration, so text never sits on top of it.
    <div className={cn("relative isolate flex flex-col overflow-hidden rounded-2xl p-4 pb-32 text-white shadow-md", tone)}>
      <h2 className="flex items-start gap-2 text-[15px] font-semibold leading-snug">
        <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
        {title}
      </h2>
      <p className="mt-2 font-display text-[34px] font-bold leading-none whitespace-nowrap">
        {value ?? <span className="text-2xl">{t.kpi.na}</span>}
        {value && unit && <span className="ml-1 text-lg font-semibold">{unit}</span>}
      </p>
      <p className="mt-2 text-[13px]">{note}</p>
      {tag && <span className="mt-2 self-start rounded-xl bg-black/25 px-2.5 py-1 text-xs font-semibold">{tag}</span>}
      <details className="mt-2 text-[13px]">
        <summary className="cursor-pointer underline-offset-2 hover:underline focus-visible:outline-3 focus-visible:outline-white">
          {t.kpi.howCalculated}
        </summary>
        <p className="mt-1">{how}</p>
      </details>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-32">
        <KpiArt kind={art} />
      </div>
    </div>
  );
}

export function KpiCards({ records }: { records: DailyRecord[] }) {
  const empty = records.length === 0;
  const diverted = wasteDivertedKg(records);
  const total = totalGeneratedKg(records);
  const rate = recoveryRatePct(records);
  const net = netCostSavings(records);
  const em = emissionsAvoidedT(records, DIVERTED_NET_FACTOR_T_PER_T);
  const trained = inmatesTrained(records);
  const { t } = useI18n();
  const k = t.kpi;
  const noData = k.noData;

  return (
    <div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3">
      <Kpi
        tone="kpi-diverted"
        icon={Leaf}
        art="diverted"
        title={k.divertedTitle}
        value={diverted === null ? null : fmtNum(diverted)}
        unit="kg"
        note={empty ? noData : k.divertedNote}
        how={k.divertedHow}
      />
      <Kpi
        tone="kpi-recovery"
        icon={Recycle}
        art="recovery"
        title={k.rateTitle}
        value={rate === null ? null : fmtNum(rate, 1)}
        unit="%"
        note={rate === null ? (empty ? noData : k.rateNoWaste) : k.rateOf(fmtNum(total ?? 0))}
        how={k.rateHow}
      />
      <Kpi
        tone="kpi-savings"
        icon={Coins}
        art="savings"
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
        tone="kpi-emissions"
        icon={Cloud}
        art="emissions"
        title={k.emissionsTitle}
        value={em === null ? null : fmtNum(em, 1)}
        unit="tCO2e"
        note={empty ? noData : k.emissionsNote(DIVERTED_NET_FACTOR_T_PER_T)}
        tag={k.emissionsTag}
        how={k.emissionsHow}
      />
      <Kpi
        tone="kpi-trained"
        icon={Users}
        art="trained"
        title={k.trainedTitle}
        value={trained === null ? null : fmtNum(trained)}
        note={trained === null ? (empty ? noData : k.trainedNone) : k.trainedNote}
        how={k.trainedHow}
      />
    </div>
  );
}
