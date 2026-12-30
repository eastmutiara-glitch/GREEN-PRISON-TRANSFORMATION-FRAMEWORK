"use client";

import { useState } from "react";
import { InmateEstimate } from "@/components/simulator/inmate-estimate";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { SIMULATOR_DEFAULTS } from "@/lib/assumptions";
import { simulate } from "@/lib/calculations";
import { fmtNum, fmtRm } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

type Key = "targetPct" | "baselineDailyKg" | "operatingDays" | "avoidableCostPerKgRm" | "emissionsFactor";
const DEFAULTS: Record<Key, string> = {
  targetPct: String(SIMULATOR_DEFAULTS.targetPct),
  baselineDailyKg: String(SIMULATOR_DEFAULTS.baselineDailyKg),
  operatingDays: String(SIMULATOR_DEFAULTS.operatingDays),
  avoidableCostPerKgRm: "",
  emissionsFactor: String(SIMULATOR_DEFAULTS.emissionsFactor),
};

const parse = (s: string): number | null => (s.trim() === "" ? null : Number(s));
const bad = (s: string, max?: number, whole = false) => {
  const n = parse(s);
  return n !== null && (!Number.isFinite(n) || n < 0 || (max !== undefined && n > max) || (whole && !Number.isInteger(n)));
};

export default function SimulatorPage() {
  const [v, setV] = useState(DEFAULTS);
  const { t } = useI18n();
  const m = t.simulator;
  const set = (k: Key) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = simulate({
    targetPct: parse(v.targetPct),
    baselineDailyKg: parse(v.baselineDailyKg),
    operatingDays: parse(v.operatingDays),
    avoidableCostPerKgRm: parse(v.avoidableCostPerKgRm),
    emissionsFactor: parse(v.emissionsFactor),
  });
  const baseline = parse(v.baselineDailyKg) ?? 0;
  // "1053" is shown as "1,053"; decimals the person typed are kept.
  const baselineText = v.baselineDailyKg && Number.isFinite(baseline) ? baseline.toLocaleString("en-MY") : "—";
  const pct = r && baseline > 0 ? (r.dailyPreventedKg / baseline) * 100 : 0;

  const field = (
    k: Key,
    label: string,
    hint: string,
    opts: { max?: number; step?: string; placeholder?: string; whole?: boolean } = {},
  ) => (
    <div>
      <Label htmlFor={k}>{label}</Label>
      <Input
        id={k}
        type="number"
        inputMode="decimal"
        min={0}
        max={opts.max}
        step={opts.step ?? "any"}
        placeholder={opts.placeholder}
        value={v[k]}
        onChange={set(k)}
        aria-invalid={bad(v[k], opts.max, opts.whole) || undefined}
        aria-describedby={`${k}-hint`}
      />
      <p id={`${k}-hint`} className={`mt-1 text-[13px] ${bad(v[k], opts.max, opts.whole) ? "text-danger" : "text-muted"}`}>
        {bad(v[k], opts.max, opts.whole)
          ? opts.whole
            ? m.errWhole
            : m.errRange(opts.max)
          : hint}
      </p>
    </div>
  );

  return (
    <>
      <PageHeader title={m.title} description={m.description} />
      <InmateEstimate onUseBaseline={(kg) => setV((s) => ({ ...s, baselineDailyKg: kg }))} />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <Card>
          <CardTitle>{m.inputsTitle}</CardTitle>
          <CardDescription>{m.inputsDescription}</CardDescription>
          <Label htmlFor="targetRange">
            {m.targetSlider} <span className="text-ink">{v.targetPct || "—"}%</span>
          </Label>
          <input
            id="targetRange"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Number(v.targetPct) || 0}
            onChange={set("targetPct")}
            className="mb-3 h-8 w-full accent-emerald"
            aria-describedby="targetPct-hint"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {field("targetPct", m.target, m.targetHint, { max: 100 })}
            {field("baselineDailyKg", m.baseline, m.baselineHint)}
            {field("operatingDays", m.days, m.daysHint, { step: "1", whole: true })}
            {field("avoidableCostPerKgRm", m.cost, m.costHint, { placeholder: t.common.notSet })}
            {field("emissionsFactor", m.factor, m.factorHint)}
          </div>
          <div className="mt-3 rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
            <strong>{m.assumptionsTitle}</strong>
            {m.assumptions(baselineText, v.emissionsFactor || m.factorNotSet, v.avoidableCostPerKgRm || null)}
          </div>
          <Button variant="outline" className="mt-3" onClick={() => setV(DEFAULTS)}>
            {m.resetDefaults}
          </Button>
        </Card>

        <Card aria-live="polite">
          <CardTitle>{m.resultTitle}</CardTitle>
          {!r ? (
            <p className="mt-3 text-danger">{m.resultInvalid}</p>
          ) : (
            <>
              <CardDescription>{m.dailyPrevented}</CardDescription>
              <p className="font-display text-6xl font-bold leading-none text-emerald whitespace-nowrap">{fmtNum(r.dailyPreventedKg)} kg</p>
              <div className="mt-3 flex h-8 overflow-hidden rounded-md text-[13px] font-semibold" aria-hidden>
                <span className="flex items-center bg-emerald px-2 text-white whitespace-nowrap" style={{ width: `${pct}%` }}>
                  {pct >= 15 ? `${fmtNum(r.dailyPreventedKg)} kg` : ""}
                </span>
                <span className="flex flex-1 items-center bg-slate-200 px-2 whitespace-nowrap">{fmtNum(r.remainingDailyKg)} kg</span>
              </div>
              <p className="mt-1 text-[13px] text-muted">{m.barLegend}</p>
              <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
                {[
                  [m.remaining, `${fmtNum(r.remainingDailyKg)} kg`, null],
                  [m.periodPrevented, `${fmtNum(r.periodPreventedKg)} kg`, `${fmtNum(r.periodPreventedKg / 1000, 1)} ${t.common.tonnes}`],
                  [m.grossSavings, r.grossSavingsRm === null ? null : fmtRm(r.grossSavingsRm), r.grossSavingsRm === null ? m.enterCost : m.usesCost],
                  [m.emissions, r.emissionsAvoidedT === null ? null : `${fmtNum(r.emissionsAvoidedT, 1)} tCO2e`, m.illustrative],
                ].map(([k, val, note]) => (
                  <div key={k} className="rounded-lg bg-canvas p-3">
                    <dt className="text-sm text-muted">{k}</dt>
                    <dd className={`font-display text-2xl font-bold whitespace-nowrap ${val === null ? "text-muted" : ""}`}>{val ?? t.common.notSet}</dd>
                    {note && <dd className="text-[13px] text-muted">{note}</dd>}
                  </div>
                ))}
              </dl>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
                <li>{m.note1}</li>
                <li>{m.note2}</li>
              </ul>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
