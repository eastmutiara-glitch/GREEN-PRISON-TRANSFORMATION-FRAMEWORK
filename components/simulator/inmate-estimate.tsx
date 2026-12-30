"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { BASELINE_INMATES, RATE_DAY_ITEMS, WASTE_G_PER_INMATE_PER_DAY } from "@/lib/assumptions";
import { estimateWasteFromInmates } from "@/lib/calculations";
import { fmtNum } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

const parse = (s: string): number | null => (s.trim() === "" ? null : Number(s));

/** Number of inmates in, potential food waste out. An estimate from a preliminary rate, not a forecast. */
export function InmateEstimate({ onUseBaseline }: { onUseBaseline: (dailyKg: string) => void }) {
  const { t } = useI18n();
  const m = t.inmateEstimate;
  const [inmates, setInmates] = useState(String(BASELINE_INMATES));
  const [rate, setRate] = useState(String(WASTE_G_PER_INMATE_PER_DAY));
  const [used, setUsed] = useState<string | null>(null);
  const n = parse(inmates);
  const g = parse(rate);
  const r = estimateWasteFromInmates(n, g);
  const badInmates = n !== null && (!Number.isInteger(n) || n < 0);
  const badRate = g !== null && (!Number.isFinite(g) || g < 0);

  const field = (id: string, label: string, hint: string, error: string | null, value: string, set: (v: string) => void, step: string) => (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode={step === "1" ? "numeric" : "decimal"}
        min={0}
        step={step}
        value={value}
        onChange={(e) => {
          set(e.target.value);
          setUsed(null);
        }}
        aria-invalid={error !== null || undefined}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className={`mt-1 text-[13px] ${error ? "text-danger" : "text-muted"}`}>
        {error ?? hint}
      </p>
    </div>
  );

  return (
    <Card className="mb-3">
      <CardTitle>{m.title}</CardTitle>
      <CardDescription>{m.description}</CardDescription>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="grid gap-3">
          {field("inmates", m.inmates, m.inmatesHint, badInmates ? t.simulator.errWhole : null, inmates, setInmates, "1")}
          {field("wastePerInmate", m.rate, m.rateHint, badRate ? t.simulator.errRange() : null, rate, setRate, "any")}
        </div>
        <div>
          <div aria-live="polite">
            {!r ? (
              <p className="text-danger">{m.invalid}</p>
            ) : (
              <>
                <p className="text-sm text-muted">
                  {m.daily} · {t.simulator.illustrative}
                </p>
                <p className="font-display text-5xl font-bold leading-tight text-emerald whitespace-nowrap">{fmtNum(r.dailyKg)} kg</p>
                <dl className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
                  {[
                    [m.monthly, r.monthlyKg],
                    [m.yearly, r.yearlyKg],
                  ].map(([label, kg]) => (
                    <div key={label} className="rounded-lg bg-canvas p-3">
                      <dt className="text-sm text-muted">{label}</dt>
                      <dd className="font-display text-2xl font-bold whitespace-nowrap">
                        {fmtNum((kg as number) / 1000, 1)} {t.common.tonnes}
                      </dd>
                    </div>
                  ))}
                </dl>
                <h3 className="mt-3 text-sm font-semibold">{m.byCategory}</h3>
                <dl className="mt-1 grid gap-x-6 text-sm sm:grid-cols-2">
                  {RATE_DAY_ITEMS.map(({ item, weighed }) => (
                    <div key={item} className="flex justify-between gap-3 border-b border-line py-1">
                      <dt className="text-muted">
                        {m.items[item]} <span className={weighed ? "font-semibold text-emerald" : ""}>({weighed ? m.weighed : m.assumed})</span>
                      </dt>
                      <dd className="font-semibold whitespace-nowrap">{fmtNum(r.byItemKg[item])} kg</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </div>
          <p className="mt-3 rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">{m.note}</p>
          <Button
            variant="outline"
            className="mt-3 h-auto whitespace-normal py-2"
            disabled={!r}
            onClick={() => {
              if (!r) return;
              // Whole kg: the rate is a rounded estimate, so 8,312 inmates should give 1,053, not 1,053.1.
              onUseBaseline(String(Number(r.dailyKg.toFixed(r.dailyKg >= 100 ? 0 : 1))));
              setUsed(fmtNum(r.dailyKg));
            }}
          >
            {m.use}
          </Button>
          <p role="status" className="mt-1 text-sm text-emerald">
            {used !== null && m.used(used)}
          </p>
        </div>
      </div>
    </Card>
  );
}
