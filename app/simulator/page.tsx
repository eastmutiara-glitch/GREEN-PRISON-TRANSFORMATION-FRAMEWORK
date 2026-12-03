"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { SIMULATOR_DEFAULTS } from "@/lib/assumptions";
import { simulate } from "@/lib/calculations";
import { fmtNum, fmtRm } from "@/lib/format";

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
  const set = (k: Key) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = simulate({
    targetPct: parse(v.targetPct),
    baselineDailyKg: parse(v.baselineDailyKg),
    operatingDays: parse(v.operatingDays),
    avoidableCostPerKgRm: parse(v.avoidableCostPerKgRm),
    emissionsFactor: parse(v.emissionsFactor),
  });
  const baseline = parse(v.baselineDailyKg) ?? 0;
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
            ? "Enter a whole number of 0 or more."
            : `Enter a number from 0${opts.max !== undefined ? ` to ${opts.max}` : ""}.`
          : hint}
      </p>
    </div>
  );

  return (
    <>
      <PageHeader title="Waste reduction and impact simulator" description="Scenario only. These are estimates, not recorded performance." />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <Card>
          <CardTitle>Scenario inputs</CardTitle>
          <CardDescription>Change any value. Results update immediately. No AI is used on this page.</CardDescription>
          <Label htmlFor="targetRange">
            Waste prevention target: <span className="text-ink">{v.targetPct || "—"}%</span>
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
            {field("targetPct", "Target (%)", "0 to 100.", { max: 100 })}
            {field("baselineDailyKg", "Baseline daily waste (kg)", "Preliminary 760 kg/day, subject to validation.")}
            {field("operatingDays", "Operating days", "Whole days, for example 365 for a year.", { step: "1", whole: true })}
            {field("avoidableCostPerKgRm", "Avoidable cost per kg (RM)", "Assumption. Leave blank until you have a figure.", { placeholder: "Not set" })}
            {field("emissionsFactor", "Landfill emissions factor (tCO2e/t)", "Illustrative, unvalidated assumption.")}
          </div>
          <div className="mt-3 rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
            <strong>Assumptions in use.</strong> Baseline {v.baselineDailyKg || "—"} kg/day (preliminary). Emissions factor {v.emissionsFactor || "not set"} tCO2e/t
            (illustrative). Avoidable cost {v.avoidableCostPerKgRm ? `RM ${v.avoidableCostPerKgRm}/kg (your assumption)` : "not set"}.
          </div>
          <Button variant="outline" className="mt-3" onClick={() => setV(DEFAULTS)}>
            Reset to defaults
          </Button>
        </Card>

        <Card aria-live="polite">
          <CardTitle>Scenario result</CardTitle>
          {!r ? (
            <p className="mt-3 text-danger">Enter a target from 0 to 100, a baseline, and a whole number of operating days to see results.</p>
          ) : (
            <>
              <CardDescription>Daily waste prevented</CardDescription>
              <p className="font-display text-6xl font-bold leading-none text-emerald whitespace-nowrap">{fmtNum(r.dailyPreventedKg)} kg</p>
              <div className="mt-3 flex h-8 overflow-hidden rounded-md text-[13px] font-semibold" aria-hidden>
                <span className="flex items-center bg-emerald px-2 text-white whitespace-nowrap" style={{ width: `${pct}%` }}>
                  {pct >= 15 ? `${fmtNum(r.dailyPreventedKg)} kg` : ""}
                </span>
                <span className="flex flex-1 items-center bg-slate-200 px-2 whitespace-nowrap">{fmtNum(r.remainingDailyKg)} kg</span>
              </div>
              <p className="mt-1 text-[13px] text-muted">Green: prevented. Grey: remaining daily waste.</p>
              <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
                {[
                  ["Remaining daily waste", `${fmtNum(r.remainingDailyKg)} kg`, null],
                  ["Waste prevented over period", `${fmtNum(r.periodPreventedKg)} kg`, `${fmtNum(r.periodPreventedKg / 1000, 1)} tonnes`],
                  ["Potential gross savings", r.grossSavingsRm === null ? "Not set" : fmtRm(r.grossSavingsRm), r.grossSavingsRm === null ? "Enter an avoidable cost per kg" : "Uses your cost assumption"],
                  ["Landfill emissions avoided", r.emissionsAvoidedT === null ? "Not set" : `${fmtNum(r.emissionsAvoidedT, 1)} tCO2e`, "Illustrative estimate"],
                ].map(([k, val, note]) => (
                  <div key={k} className="rounded-lg bg-canvas p-3">
                    <dt className="text-sm text-muted">{k}</dt>
                    <dd className={`font-display text-2xl font-bold whitespace-nowrap ${val === "Not set" ? "text-muted" : ""}`}>{val}</dd>
                    {note && <dd className="text-[13px] text-muted">{note}</dd>}
                  </div>
                ))}
              </dl>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
                <li>Diversion and composting do not automatically reduce food purchasing costs. Savings assume the cost per kg you enter is truly avoidable.</li>
                <li>Prevention and diversion are counted separately, so the same kilogram is not counted twice.</li>
              </ul>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
